// ========================================
// BioFresco ERP - Inventory Management
// ========================================

class InventoryManager {
    constructor() {
        this.movements = [];
        this.products = [];
        this.stockAlerts = [];
        this.editingMovementId = null;
    }

    async init() {
        if (!authManager.isAuthenticated()) {
            window.location.href = '/';
            return;
        }

        if (!authManager.canAccessInventory()) {
            showAlert('No tienes permisos para acceder a esta sección', 'danger');
            setTimeout(() => window.location.href = '/dashboard.html', 2000);
            return;
        }

        this.renderSidebar();
        await this.loadData();
        this.setupEventListeners();
    }

    renderSidebar() {
        renderCommonSidebar('inventory');
    }

    async loadData() {
        showLoading();
        try {
            // Load movements, products and stock alerts first, then compute stats so counts are accurate
            await Promise.all([
                this.loadMovements(),
                this.loadProducts(),
                this.loadStockAlerts()
            ]);
            await this.loadStats();
        } catch (error) {
            console.error('Error loading data:', error);
            showAlert('Error al cargar los datos', 'danger');
        } finally {
            hideLoading();
        }
    }

    async loadMovements() {
        try {
            const response = await apiClient.getInventoryMovements();
            this.movements = response.results || response || [];
            this.renderMovementsTable();
        } catch (error) {
            console.error('Error loading movements:', error);
            document.getElementById('movements-table-body').innerHTML = `
                <tr><td colspan="7" class="text-center">Error al cargar movimientos</td></tr>
            `;
        }
    }

    async loadProducts() {
        try {
            const response = await apiClient.getProducts();
            this.products = response.results || response || [];
            this.renderProductOptions();
        } catch (error) {
            console.error('Error loading products:', error);
        }
    }

    async loadStockAlerts() {
        try {
            const response = await apiClient.getStockAlerts();
            this.stockAlerts = response.results || response || [];
            this.renderStockAlerts();
        } catch (error) {
            console.error('Error loading stock alerts:', error);
        }
    }

    async loadStats() {
        try {
            // Compute basic stats client-side using movements and stockAlerts
            const lowStock = this.stockAlerts ? this.stockAlerts.length : 0;
            const today = new Date().toISOString().split('T')[0];
            const movementsToday = (this.movements || []).filter(m => {
                const d = (m.created_at || m.movement_date || '').split && (m.created_at || m.movement_date).split('T')[0];
                return d === today;
            }).length;

            const stats = {
                low_stock: lowStock,
                expiring_soon: 0,
                movements_today: movementsToday
            };

            this.renderStats(stats);
        } catch (error) {
            console.error('Error computing stats:', error);
        }
    }

    renderStats(stats) {
        const lowEl = document.getElementById('low-stock-count');
        const expEl = document.getElementById('expiring-count');
        const movEl = document.getElementById('movements-today');

        if (lowEl) lowEl.textContent = stats.low_stock || 0;
        if (expEl) expEl.textContent = stats.expiring_soon || 0;
        if (movEl) movEl.textContent = stats.movements_today || 0;
    }

    renderStockAlerts() {
        // Duplicate alerts block removed — counts are shown in the stat card (`#low-stock-count`).
        const container = document.getElementById('stock-alerts-list');
        if (container) container.style.display = 'none';
    }

    renderProductOptions() {
        const select = document.getElementById('product');
        if (!select) return;
        // Permitir productos normales y ultra-rápidos
        const allowedProducts = (this.products || []).filter(p => {
            const t = (p.expiry_type || '').toLowerCase();
            return t === 'normal' || t === 'ultra_rapida' || t === 'ultra_fast' || t === '' || t === null;
        });

        if (!allowedProducts || allowedProducts.length === 0) {
            select.innerHTML = `<option value="">No hay productos disponibles</option>`;
            return;
        }

        // Mostrar todos los productos permitidos. Para 'salida' se permiten todos (ventas),
        // pero se marca en el texto si el producto ya está bajo stock mínimo para advertencia.
        const type = document.getElementById('movement_type') ? document.getElementById('movement_type').value : null;
        let productsToShow = allowedProducts;

        const options = productsToShow.map(product => {
            const current = parseFloat(product.current_stock || 0);
            const min = parseFloat(product.min_stock || 0);
            const low = (current <= min);
            const indicator = low ? ' ⚠️ BAJO' : '';
            return `<option value="${product.id}">${product.name}${indicator} - Stock: ${formatStock(current)}</option>`;
        }).join('');

        select.innerHTML = `<option value="">Seleccione un producto</option>${options}`;
    }

    renderMovementsTable() {
        const tbody = document.getElementById('movements-table-body');

        if (!this.movements || this.movements.length === 0) {
            tbody.innerHTML = `
                <tr><td colspan="7" class="text-center">No hay movimientos registrados</td></tr>
            `;
            return;
        }

        tbody.innerHTML = this.movements.map(movement => {
            const date = movement.movement_date || movement.created_at || '';
            const qty = parseFloat(movement.quantity) || 0;
            const resulting = (typeof movement.resulting_stock !== 'undefined') ? parseFloat(movement.resulting_stock) : ((typeof movement.stock_after !== 'undefined') ? parseFloat(movement.stock_after) : null);
            let prev = null;
            if (resulting !== null) {
                if (movement.movement_type === 'entrada') prev = resulting - qty;
                else prev = resulting + qty;
            }

            const qtySign = (movement.movement_type === 'salida') ? '-' : '+';

            return `
            <tr>
                <td>${formatDate(date)}</td>
                <td><strong>${movement.product_name || '-'}</strong></td>
                <td>
                    <span class="badge badge-${this.getMovementTypeClass(movement.movement_type)}">
                        ${this.getMovementTypeName(movement.movement_type)}
                    </span>
                </td>
                <td class="${movement.movement_type === 'salida' ? 'text-danger' : 'text-success'}">
                    ${qtySign}${qty}
                </td>
                <td>${(prev !== null) ? formatStock(prev) : '-'}</td>
                <td>${(resulting !== null) ? formatStock(resulting) : '-'}</td>
                <td><small class="text-muted">${movement.user_name || '-'}</small></td>
                <td>${movement.comments || movement.reason || '-'}</td>
                <td>
                    <div class="action-buttons">
                        ${(authManager.canEdit() || authManager.canDelete() || authManager.hasRole('manager')) ? `
                            <button class="btn-action btn-danger" onclick="inventoryManager.deleteMovement(${movement.id})" title="Eliminar">🗑️</button>
                        ` : ''}
                    </div>
                </td>
            </tr>
        `;
        }).join('');
    }

    async deleteMovement(movementId) {
        if (!movementId) return;

        const doDelete = async () => {
            const btn = null;
            try {
                showLoading(btn);
                await apiClient.delete(`/inventory/${movementId}/`);
                showAlert('Movimiento eliminado', 'success');
                await this.loadData();
            } catch (error) {
                console.error('Error deleting movement:', error);
                showAlert(error.message || 'Error al eliminar el movimiento', 'danger');
            } finally {
                hideLoading(btn);
            }
        };

        confirmAction('¿Confirma que desea eliminar este movimiento? Esta acción no se puede deshacer.', doDelete);
    }

    getMovementTypeClass(type) {
        const classes = {
            'entrada': 'success',
            'salida': 'warning',
            'ajuste': 'info',
            'merma': 'danger'
        };
        return classes[type] || 'secondary';
    }

    getMovementTypeName(type) {
        const names = {
            'entrada': 'Entrada',
            'salida': 'Salida',
            'ajuste': 'Ajuste',
            'merma': 'Merma'
        };
        return names[type] || type;
    }

    setupEventListeners() {
        document.getElementById('add-movement-btn').addEventListener('click', () => {
            this.openMovementModal();
        });

        document.getElementById('close-modal').addEventListener('click', () => {
            this.closeMovementModal();
        });

        document.getElementById('cancel-btn').addEventListener('click', () => {
            this.closeMovementModal();
        });

        document.getElementById('movement-modal').addEventListener('click', (e) => {
            if (e.target.id === 'movement-modal') {
                this.closeMovementModal();
            }
        });

        document.getElementById('movement-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveMovement();
        });

        const searchInput = document.getElementById('search-movements');
        searchInput.addEventListener('input', debounce((e) => {
            this.filterMovements(e.target.value);
        }, 300));

        document.getElementById('filter-type').addEventListener('change', () => {
            this.applyFilters();
        });

        document.getElementById('export-btn').addEventListener('click', () => {
            this.exportMovements();
        });

        // Update stock displays when product, quantity or type change
        const productSelect = document.getElementById('product');
        if (productSelect) productSelect.addEventListener('change', () => this.computeAndDisplayStock());

        const qtyInput = document.getElementById('quantity');
        if (qtyInput) qtyInput.addEventListener('input', debounce(() => this.computeAndDisplayStock(), 150));

        const typeSelect = document.getElementById('movement_type');
        if (typeSelect) typeSelect.addEventListener('change', () => {
            this.computeAndDisplayStock();
            this.renderProductOptions();
            // Mostrar/ocultar campo de motivo para ajustes
            const adjRow = document.getElementById('adjustment-row');
            const adjSelect = document.getElementById('adjustment_reason');
            if (adjRow && adjSelect) {
                if (typeSelect.value === 'ajuste') {
                    adjRow.style.display = 'flex';
                    adjSelect.required = true;
                } else {
                    adjRow.style.display = 'none';
                    adjSelect.required = false;
                }
            }
        });

        document.getElementById('logout-btn').addEventListener('click', () => {
            if (confirm('¿Está seguro que desea cerrar sesión?')) {
                authManager.logout();
            }
        });

        const menuToggle = document.getElementById('menu-toggle');
        if (menuToggle) menuToggle.addEventListener('click', toggleSidebar);

        const notificationBtn = document.getElementById('notification-btn');
        if (notificationBtn) notificationBtn.addEventListener('click', () => { window.location.href = '/alerts.html'; });
    }

    openMovementModal() {
        const modal = document.getElementById('movement-modal');
        const form = document.getElementById('movement-form');

        form.reset();
        form.querySelectorAll('.form-input').forEach(input => {
            input.classList.remove('error');
        });

        // Set current date and clear stock displays
        const dateEl = document.getElementById('movement-date');
        if (dateEl) dateEl.textContent = new Date().toISOString().split('T')[0];
        const beforeEl = document.getElementById('stock-before');
        const afterEl = document.getElementById('stock-after');
        if (beforeEl) beforeEl.textContent = '--';
        if (afterEl) afterEl.textContent = '--';

        showModal('movement-modal');
    }

    computeAndDisplayStock() {
        const productId = document.getElementById('product') ? document.getElementById('product').value : null;
        const qty = parseFloat(document.getElementById('quantity') ? document.getElementById('quantity').value : 0) || 0;
        const type = document.getElementById('movement_type') ? document.getElementById('movement_type').value : null;

        const beforeEl = document.getElementById('stock-before');
        const afterEl = document.getElementById('stock-after');

        if (!productId) {
            if (beforeEl) beforeEl.textContent = '--';
            if (afterEl) afterEl.textContent = '--';
            return;
        }

        const product = this.products.find(p => String(p.id) === String(productId));
        const currentStock = product ? parseFloat(product.current_stock || 0) : 0;

        if (beforeEl) beforeEl.textContent = currentStock;

        let resulting = currentStock;
        if (type === 'entrada') resulting = currentStock + qty;
        else if (type === 'salida') resulting = currentStock - qty;
        else resulting = currentStock - qty;

        if (afterEl) afterEl.textContent = resulting;
    }

    closeMovementModal() {
        hideModal('movement-modal');
    }

    async saveMovement() {
        const form = document.getElementById('movement-form');
        
        if (!validateForm(form)) {
            showAlert('Por favor complete todos los campos requeridos', 'warning');
            return;
        }

        const movementData = {
            product: document.getElementById('product') ? document.getElementById('product').value : null,
            movement_type: document.getElementById('movement_type') ? document.getElementById('movement_type').value : null,
            quantity: parseFloat(document.getElementById('quantity') ? document.getElementById('quantity').value : 0),
            comments: document.getElementById('observations') ? document.getElementById('observations').value.trim() : ''
        };

        // Incluir motivo y descripción si es ajuste
        const adjReasonEl = document.getElementById('adjustment_reason');
        const adjDescEl = document.getElementById('adjustment_description');
        if (adjReasonEl && adjReasonEl.value) movementData.adjustment_reason = adjReasonEl.value;
        if (adjDescEl && adjDescEl.value) movementData.adjustment_description = adjDescEl.value;

        const saveBtn = document.getElementById('save-movement-btn');
        showLoading(saveBtn);

        try {
            console.log('Saving movement:', movementData);
            await apiClient.createInventoryMovement(movementData);
            showAlert('Movimiento registrado exitosamente', 'success');
            this.closeMovementModal();
            await this.loadData();
        } catch (error) {
            console.error('Error saving movement:', error);
            if (error && error.data) {
                console.error('Server response data:', error.data);
                // Mostrar primer error del servidor si existe
                if (typeof error.data === 'object') {
                    const firstKey = Object.keys(error.data)[0];
                    const msg = Array.isArray(error.data[firstKey]) ? error.data[firstKey].join(' ') : error.data[firstKey];
                    showAlert(msg || error.message || 'Error al registrar el movimiento', 'danger');
                } else {
                    showAlert(error.message || 'Error al registrar el movimiento', 'danger');
                }
            } else {
                showAlert(error.message || 'Error al registrar el movimiento', 'danger');
            }
        } finally {
            hideLoading(saveBtn);
        }
    }

    filterMovements(searchTerm) {
        const term = searchTerm.toLowerCase();
        const rows = document.querySelectorAll('#movements-table-body tr');

        rows.forEach(row => {
            const text = row.textContent.toLowerCase();
            row.style.display = text.includes(term) ? '' : 'none';
        });
    }

    applyFilters() {
        const type = document.getElementById('filter-type').value;
        const rows = document.querySelectorAll('#movements-table-body tr');

        rows.forEach(row => {
            const cells = row.querySelectorAll('td');
            if (cells.length === 1) return;

            let showRow = true;

            if (type) {
                const typeCell = cells[2].textContent.toLowerCase();
                showRow = showRow && typeCell.includes(type.toLowerCase());
            }

            row.style.display = showRow ? '' : 'none';
        });
    }

    exportMovements() {
        if (!this.movements || this.movements.length === 0) {
            showAlert('No hay movimientos para exportar', 'warning');
            return;
        }

        const exportData = this.movements.map(movement => ({
            Fecha: formatDate(movement.created_at),
            Producto: movement.product_name || '',
            Tipo: this.getMovementTypeName(movement.movement_type),
            Cantidad: movement.quantity,
            'Stock Final': movement.stock_after || '',
            Motivo: movement.reason || '',
            Usuario: movement.user_name || ''
        }));

        exportToCSV(exportData, `movimientos_inventario_${new Date().toISOString().split('T')[0]}.csv`);
        showAlert('Movimientos exportados exitosamente', 'success');
    }
}

const inventoryManager = new InventoryManager();

document.addEventListener('DOMContentLoaded', () => {
    inventoryManager.init();
});

class DashboardController {
    getMenuItemsForRole() {
        const role = authManager.getUserRole();
        
        const commonItems = [
            {
                title: 'PANEL PRINCIPAL',
                items: [
                    { label: 'Dashboard', icon: '📊', url: '/dashboard.html', module: 'dashboard' },
                    { label: 'Alertas', icon: '🔔', url: '/alerts.html', module: 'alerts' }
                ]
            }
        ];

        const roleMenus = {
            admin: [
                ...commonItems,
                {
                    title: 'ADMINISTRACIÓN',
                    items: [
                        { label: 'Usuarios', icon: '👥', url: '/users.html', module: 'users' },
                        { label: 'Reportes', icon: '📈', url: '/reports.html', module: 'reports' }
                    ]
                },
                {
                    title: 'OPERACIONES',
                    items: [
                        { label: 'Productos', icon: '📦', url: '/products.html', module: 'products' },
                        { label: 'Inventario', icon: '🏪', url: '/inventory.html', module: 'inventory' },
                        { label: 'Productos Ultra-Rápidos', icon: '⚡', url: '/ultra-fast.html', module: 'ultra-fast' },
                        { label: 'Proveedores', icon: '🏢', url: '/suppliers.html', module: 'suppliers' },
                        { label: 'Control de Calidad', icon: '✓', url: '/quality.html', module: 'quality' }
                    ]
                }
            ],
            manager: [
                ...commonItems,
                {
                    title: 'SUPERVISIÓN',
                    items: [
                        { label: 'Reportes', icon: '📈', url: '/reports.html', module: 'reports' }
                    ]
                },
                {
                    title: 'OPERACIONES',
                    items: [
                        { label: 'Productos', icon: '📦', url: '/products.html', module: 'products' },
                        { label: 'Inventario', icon: '🏪', url: '/inventory.html', module: 'inventory' },
                        { label: 'Productos Ultra-Rápidos', icon: '⚡', url: '/ultra-fast.html', module: 'ultra-fast' },
                        { label: 'Proveedores', icon: '🏢', url: '/suppliers.html', module: 'suppliers' },
                        { label: 'Control de Calidad', icon: '✓', url: '/quality.html', module: 'quality' }
                    ]
                }
            ],
            warehouse: [
                ...commonItems,
                {
                    title: 'BODEGA',
                    items: [
                        { label: 'Productos', icon: '📦', url: '/products.html', module: 'products' },
                        { label: 'Inventario', icon: '🏪', url: '/inventory.html', module: 'inventory' },
                        { label: 'Productos Ultra-Rápidos', icon: '⚡', url: '/ultra-fast.html', module: 'ultra-fast' }
                    ]
                }
            ],
            purchasing: [
                ...commonItems,
                {
                    title: 'COMPRAS',
                    items: [
                        { label: 'Productos', icon: '📦', url: '/products.html', module: 'products' },
                        { label: 'Inventario', icon: '🏪', url: '/inventory.html', module: 'inventory' },
                        { label: 'Proveedores', icon: '🏢', url: '/suppliers.html', module: 'suppliers' }
                    ]
                }
            ],
            quality: [
                ...commonItems,
                {
                    title: 'CALIDAD',
                    items: [
                        { label: 'Productos', icon: '📦', url: '/products.html', module: 'products' },
                        { label: 'Control de Calidad', icon: '✓', url: '/quality.html', module: 'quality' }
                    ]
                }
            ]
        };

        return roleMenus[role] || commonItems;
    }
}
