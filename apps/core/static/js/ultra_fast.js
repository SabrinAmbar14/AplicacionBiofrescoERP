// ========================================
// BioFresco ERP - Ultra Fast Products Management
// ========================================

class UltraFastManager {
    constructor() {
        this.products = [];
        this.editingProductId = null;
        this.closingProductId = null;
        this.STATUS_LABELS = {
            'activo': 'Activo',
            'utilizado': 'Vendido',
            'caducado': 'Vencido',
            'merma': 'Merma'
        };

        // Frontend-visible values (user prefers these) -> backend internal values
        this.STATUS_FRONT_TO_BACK = {
            'vendido': 'utilizado',
            'merma': 'merma',
            'vencido': 'caducado',
            'activo': 'activo'
        };
        // Build reverse mapping for displaying current status in the close modal
        this.STATUS_BACK_TO_FRONT = {};
        Object.keys(this.STATUS_FRONT_TO_BACK).forEach(k => {
            this.STATUS_BACK_TO_FRONT[this.STATUS_FRONT_TO_BACK[k]] = k;
        });
    }

    async init() {
        if (!authManager.isAuthenticated()) {
            window.location.href = '/';
            return;
        }

        if (!authManager.canAccessUltraFast()) {
            showAlert('No tienes permisos para acceder a esta sección', 'danger');
            setTimeout(() => window.location.href = '/dashboard.html', 2000);
            return;
        }

        this.renderSidebar();
        await this.loadData();
        this.setupEventListeners();
        this.startAutoRefresh();
    }

    renderSidebar() {
        renderCommonSidebar('ultra-fast');
    }

    async loadData() {
        showLoading();
        try {
            await Promise.all([
                this.loadProducts(),
                this.loadStats()
            ]);
        } catch (error) {
            console.error('Error loading data:', error);
            showAlert('Error al cargar los datos', 'danger');
        } finally {
            hideLoading();
        }
    }

    async loadProducts() {
        try {
            const response = await apiClient.get('/ultra-fast/movements/');
            this.products = response.results || response || [];
            this.renderProductsTable();
        } catch (error) {
            console.error('Error loading products:', error);
            const tbody = document.getElementById('ultrafast-table-body');
            if (tbody) tbody.innerHTML = `<tr><td colspan="8" class="text-center">Error al cargar productos</td></tr>`;
        }
    }

    async loadStats() {
        try {
            const response = await apiClient.get('/ultra-fast/movements/alerts/');
            // response is expected to be { critical: [...], urgent: [...], warning: [...] }
            const stats = {
                critical: (response.critical || []).length,
                warning: (response.warning || []).length,
                normal: (response.urgent || []).length,
                total_active: (this.products || []).length
            };
            this.renderStats(stats);
        } catch (error) {
            console.error('Error loading stats:', error);
        }
    }

    renderStats(stats) {
        document.getElementById('critical-count').textContent = stats.critical || 0;
        document.getElementById('warning-count').textContent = stats.warning || 0;
        document.getElementById('normal-count').textContent = stats.normal || 0;
        document.getElementById('total-active').textContent = stats.total_active || 0;
    }

    renderProductsTable() {
        const tbody = document.getElementById('ultrafast-table-body');
        if (!tbody) return;

        if (!this.products || this.products.length === 0) {
            tbody.innerHTML = `
                <tr><td colspan="8" class="text-center">No hay productos ultra-rápidos activos</td></tr>
            `;
            return;
        }

        tbody.innerHTML = this.products.map(product => {
            const hoursRemaining = product.time_remaining || this.calculateHoursRemaining(product.reception_datetime, 0);
            const alertClass = this.getAlertClass(hoursRemaining);
            const productName = product.product_name || '-';
            const qtyRaw = (typeof product.current_quantity !== 'undefined' && product.current_quantity !== null) ? product.current_quantity : (product.quantity_received || 0);
            const qty = (qtyRaw === null || qtyRaw === undefined || qtyRaw === '') ? 0 : Number(qtyRaw);
            const reception = product.reception_datetime || product.created_at || '';
            const expiry = product.expiry_datetime || '';
            const status = product.status || '-';
            const statusLabel = this.STATUS_LABELS[status] || status;

            const supplier = product.supplier_name || (product.supplier && product.supplier.name) || '-';

            return `
                <tr>
                    <td><strong>${productName}</strong></td>
                    <td>${supplier}</td>
                    <td>${(isNaN(qty) ? '0' : formatStock(qty))}</td>
                    <td>${formatDateTime(reception)}</td>
                    <td>${formatDateTime(expiry)}</td>
                    <td>
                        <span class="badge badge-${alertClass}">${this.formatTimeRemaining(hoursRemaining)}</span>
                    </td>
                    <td>${statusLabel}</td>
                    <td>
                        <div class="action-buttons">
                            ${authManager.canEdit() ? `
                                <button class="btn-action btn-warning" onclick="ultraFastManager.openCloseProductModal(${product.id})" title="Cerrar">🔒</button>
                                <button class="btn-action btn-danger" onclick="ultraFastManager.deleteReception(${product.id})" title="Eliminar">🗑️</button>
                            ` : ''}
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    calculateHoursRemaining(receptionDatetime, expiryHours) {
        const reception = new Date(receptionDatetime);
        const now = new Date();
        const elapsedMs = now - reception;
        const elapsedHours = elapsedMs / (1000 * 60 * 60);
        const remaining = expiryHours - elapsedHours;
        return Math.max(0, remaining);
    }

    formatTimeRemaining(hours) {
        if (hours <= 0) return 'VENCIDO';
        if (hours < 1) {
            const minutes = Math.floor(hours * 60);
            return `${minutes} min`;
        }
        return `${hours.toFixed(1)}h`;
    }

    getAlertClass(hoursRemaining) {
        if (hoursRemaining <= 0) return 'danger';
        if (hoursRemaining < 2) return 'danger';
        if (hoursRemaining < 6) return 'warning';
        if (hoursRemaining < 12) return 'info';
        return 'success';
    }

    setupEventListeners() {
        const registerBtn = document.getElementById('add-ultrafast-btn');
        if (registerBtn) registerBtn.addEventListener('click', () => this.openReceptionModal());

        const closeModalBtn = document.getElementById('close-modal');
        if (closeModalBtn) closeModalBtn.addEventListener('click', () => this.closeReceptionModal());

        const cancelBtn = document.getElementById('cancel-btn');
        if (cancelBtn) cancelBtn.addEventListener('click', () => this.closeReceptionModal());

        const receptionModal = document.getElementById('ultrafast-modal');
        if (receptionModal) receptionModal.addEventListener('click', (e) => {
            if (e.target.id === 'ultrafast-modal') this.closeReceptionModal();
        });

        const receptionForm = document.getElementById('ultrafast-form');
        if (receptionForm) receptionForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveReception();
        });

        // Close product modal
        const closeCloseBtn = document.getElementById('close-close-modal');
        if (closeCloseBtn) closeCloseBtn.addEventListener('click', () => this.closeCloseProductModal());

        const cancelCloseBtn = document.getElementById('cancel-close-btn');
        if (cancelCloseBtn) cancelCloseBtn.addEventListener('click', () => this.closeCloseProductModal());

        const closeModalWrapper = document.getElementById('close-ultrafast-modal');
        if (closeModalWrapper) closeModalWrapper.addEventListener('click', (e) => {
            if (e.target.id === 'close-ultrafast-modal') this.closeCloseProductModal();
        });

        const closeForm = document.getElementById('close-form');
        if (closeForm) closeForm.addEventListener('submit', (e) => { e.preventDefault(); this.saveCloseProduct(); });

        const searchInput = document.getElementById('search-ultrafast');
        if (searchInput) searchInput.addEventListener('input', debounce((e) => this.filterProducts(e.target.value), 300));

        const filterAlert = document.getElementById('filter-status');
        if (filterAlert) filterAlert.addEventListener('change', () => this.applyFilters());

        const exportBtn = document.getElementById('export-btn');
        if (exportBtn) exportBtn.addEventListener('click', () => this.exportProducts());

        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) logoutBtn.addEventListener('click', () => {
            if (confirm('¿Está seguro que desea cerrar sesión?')) authManager.logout();
        });

        const menuToggle = document.getElementById('menu-toggle');
        if (menuToggle) menuToggle.addEventListener('click', toggleSidebar);

        const notificationBtn = document.getElementById('notification-btn');
        if (notificationBtn) notificationBtn.addEventListener('click', () => { window.location.href = '/alerts.html'; });
    }

    async openReceptionModal() {
        const modal = document.getElementById('ultrafast-modal');
        const form = document.getElementById('ultrafast-form');

        form.reset();
        form.querySelectorAll('.form-input').forEach(input => {
            input.classList.remove('error');
        });

        // Set current datetime for reception_date input
        const now = new Date();
        const localDatetime = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
        const receptionInput = document.getElementById('reception_date');
        if (receptionInput) receptionInput.value = localDatetime;


        // Load ultra-fast products and suppliers into the selects before showing modal
        try {
            await Promise.all([
                this.loadProductsForReception(),
                this.loadSuppliersForReception()
            ]);
        } catch (err) {
            console.error('Error loading ultra-fast products or suppliers for reception modal:', err);
        }

        showModal('ultrafast-modal');
    }

    closeReceptionModal() {
        hideModal('ultrafast-modal');
    }

    async loadProductsForReception() {
        try {
            const response = await apiClient.getProducts();
            const ultraFastProducts = (response.results || response || []).filter(p => {
                const t = (p.expiry_type || '').toLowerCase();
                return t === 'ultra_fast' || t === 'ultra_rapida' || t === 'ultra-rapida' || t === 'ultra-rapido' || t === 'ultra';
            });
            
            const select = document.getElementById('product');
            const options = ultraFastProducts.map(product => 
                `<option value="${product.id}">${product.name}</option>`
            ).join('');

            if (select) select.innerHTML = `<option value="">Seleccione un producto</option>${options}`;
        } catch (error) {
            console.error('Error loading products:', error);
        }
    }

    async loadSuppliersForReception() {
        try {
            const response = await apiClient.getSuppliers();
            const suppliers = (response.results || response || []).filter(s => s.is_active !== false);

            const select = document.getElementById('supplier');
            const options = suppliers.map(s => `<option value="${s.id}">${s.name}</option>`).join('');

            if (select) select.innerHTML = `<option value="">Seleccione un proveedor</option>${options}`;
        } catch (error) {
            console.error('Error loading suppliers:', error);
        }
    }

    async saveReception() {
        const form = document.getElementById('ultrafast-form');
        
        if (!validateForm(form)) {
            showAlert('Por favor complete todos los campos requeridos', 'warning');
            return;
        }

        const receptionData = {
            product: document.getElementById('product') ? document.getElementById('product').value : null,
            supplier: document.getElementById('supplier') ? document.getElementById('supplier').value || null : null,
            quantity_received: parseFloat(document.getElementById('quantity') ? document.getElementById('quantity').value : 0),
            initial_freshness_rating: 5,
            expiry_datetime: document.getElementById('expiry_date') ? document.getElementById('expiry_date').value : null,
            comments: document.getElementById('observations') ? document.getElementById('observations').value.trim() : ''
        };

        try { console.debug('UltraFast saveReception payload ->', receptionData); } catch(e) {}

        const saveBtn = document.getElementById('save-ultrafast-btn');
        showLoading(saveBtn);

        try {
            await apiClient.post('/ultra-fast/movements/', receptionData);
            showAlert('Recepción registrada exitosamente', 'success');
            this.closeReceptionModal();
            await this.loadData();
        } catch (error) {
            console.error('Error saving reception:', error);
            showAlert(error.message || 'Error al registrar la recepción', 'danger');
        } finally {
            hideLoading(saveBtn);
        }
    }

    openCloseProductModal(productId) {
        this.closingProductId = productId;
        const product = this.products.find(p => p.id === productId);
        
        if (!product) return;

        const nameEl = document.getElementById('close-product-name');
        if (nameEl) nameEl.textContent = product.product_name || '';

        const hiddenId = document.getElementById('close-ultrafast-id');
        if (hiddenId) hiddenId.value = productId;

        const statusEl = document.getElementById('close_status');
        if (statusEl) {
            const back = product.status || '';
            statusEl.value = this.STATUS_BACK_TO_FRONT[back] || 'vendido';
        }

        const qtyEl = document.getElementById('quantity_sold');
        if (qtyEl) qtyEl.value = formatStock(product.current_quantity || product.quantity_received || 0);

        const notesEl = document.getElementById('close_observations');
        if (notesEl) notesEl.value = '';

        showModal('close-ultrafast-modal');
    }

    closeCloseProductModal() {
        hideModal('close-ultrafast-modal');
        this.closingProductId = null;
    }

    async saveCloseProduct() {
        const form = document.getElementById('close-form');
        
        if (!validateForm(form)) {
            showAlert('Por favor complete todos los campos requeridos', 'warning');
            return;
        }

        const selectedStatus = document.getElementById('close_status') ? document.getElementById('close_status').value : null;
        const qtySold = parseFloat(document.getElementById('quantity_sold') ? document.getElementById('quantity_sold').value : 0) || 0;
        const comments = document.getElementById('close_observations') ? document.getElementById('close_observations').value.trim() : '';

        // Prepare payload: update status and optionally current_quantity
        // Map frontend-selected final state to backend internal status
        const mappedStatus = (selectedStatus && this.STATUS_FRONT_TO_BACK[selectedStatus]) ? this.STATUS_FRONT_TO_BACK[selectedStatus] : (selectedStatus || 'utilizado');
        const payload = { status: mappedStatus, comments };
        if (qtySold > 0) {
            const product = this.products.find(p => p.id === this.closingProductId) || {};
            const current = parseFloat(product.current_quantity || product.quantity_received || 0);
            payload.current_quantity = Math.max(0, current - qtySold);
        }

        const saveBtn = document.getElementById('save-close-btn');
        showLoading(saveBtn);

        try {
            await apiClient.patch(`/ultra-fast/movements/${this.closingProductId}/`, payload);
            showAlert('Producto cerrado exitosamente', 'success');
            this.closeCloseProductModal();
            await this.loadData();
        } catch (error) {
            console.error('Error closing product:', error);
            showAlert(error.message || 'Error al cerrar el producto', 'danger');
        } finally {
            hideLoading(saveBtn);
        }
    }

    async deleteReception(receptionId) {
        if (!receptionId) return;

        const doDelete = async () => {
            const btn = null;
            try {
                showLoading(btn);
                await apiClient.delete(`/ultra-fast/movements/${receptionId}/`);
                showAlert('Recepción eliminada', 'success');
                await this.loadData();
            } catch (error) {
                console.error('Error deleting reception:', error);
                showAlert(error.message || 'Error al eliminar la recepción', 'danger');
            } finally {
                hideLoading(btn);
            }
        };

        confirmAction('¿Confirma que desea eliminar esta recepción? Esta acción no se puede deshacer.', doDelete);
    }

    filterProducts(searchTerm) {
        const term = searchTerm.toLowerCase();
        const rows = document.querySelectorAll('#ultrafast-table-body tr');

        rows.forEach(row => {
            const text = row.textContent.toLowerCase();
            row.style.display = text.includes(term) ? '' : 'none';
        });
    }

    applyFilters() {
        const alertEl = document.getElementById('filter-status');
        const alertLevel = alertEl ? alertEl.value : '';
        const rows = document.querySelectorAll('#ultrafast-table-body tr');

        rows.forEach(row => {
            const cells = row.querySelectorAll('td');
            if (cells.length === 1) return;

            let showRow = true;

            if (alertLevel) {
                const statusCell = cells[6] ? cells[6].textContent.toLowerCase() : '';
                const target = alertLevel.toLowerCase();
                showRow = showRow && statusCell.includes(target);
            }

            row.style.display = showRow ? '' : 'none';
        });
    }

    exportProducts() {
        if (!this.products || this.products.length === 0) {
            showAlert('No hay productos para exportar', 'warning');
            return;
        }

            const exportData = this.products.map(product => {
            const hoursRemaining = product.time_remaining || this.calculateHoursRemaining(product.reception_datetime, 0);
            return {
                Producto: product.product_name || '',
                Proveedor: product.supplier_name || (product.supplier && product.supplier.name) || '',
                Cantidad: (typeof product.current_quantity !== 'undefined') ? formatStock(product.current_quantity) : formatStock(product.quantity_received || 0),
                'Fecha Recepción': formatDateTime(product.reception_datetime),
                'Fecha Caducidad': formatDateTime(product.expiry_datetime),
                'Tiempo Restante': this.formatTimeRemaining(hoursRemaining)
            };
        });

        exportToCSV(exportData, `productos_ultra_rapidos_${new Date().toISOString().split('T')[0]}.csv`);
        showAlert('Productos exportados exitosamente', 'success');
    }

    startAutoRefresh() {
        // Refresh every minute to update time remaining
        setInterval(() => {
            this.renderProductsTable();
        }, 60000); // 60 seconds
    }
}

const ultraFastManager = new UltraFastManager();

document.addEventListener('DOMContentLoaded', () => {
    ultraFastManager.init();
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
