// ========================================
// BioFresco ERP - Suppliers Management
// ========================================

class SuppliersManager {
    constructor() {
        this.suppliers = [];
        this.editingSupplierId = null;
        this.ratingSupplier = null;
    }

    async init() {
        if (!authManager.isAuthenticated()) {
            window.location.href = '/';
            return;
        }

        if (!authManager.canAccessSuppliers()) {
            showAlert('No tienes permisos para acceder a esta sección', 'danger');
            setTimeout(() => window.location.href = '/dashboard.html', 2000);
            return;
        }

        this.renderSidebar();
        await this.loadSuppliers();
        this.setupEventListeners();
    }

    renderSidebar() {
        renderCommonSidebar('suppliers');
    }

    async loadSuppliers() {
        showLoading();
        try {
            const response = await apiClient.getSuppliers();
            this.suppliers = response.results || response || [];
            this.renderSuppliersTable();
            await this.loadStats();
        } catch (error) {
            console.error('Error loading suppliers:', error);
            showAlert('Error al cargar los proveedores', 'danger');
            document.getElementById('suppliers-table-body').innerHTML = `
                <tr><td colspan="7" class="text-center">Error al cargar proveedores</td></tr>
            `;
        } finally {
            hideLoading();
        }
    }

    async loadStats() {
        try {
            // Compute stats locally from loaded suppliers to avoid calling a non-existent endpoint
            const total = (this.suppliers || []).length;
            const active = (this.suppliers || []).filter(s => s.is_active).length;
            const avg = (this.suppliers || []).reduce((acc, s) => acc + (s.average_rating || s.avg_rating || 0), 0) / (total || 1);
            const lowRated = (this.suppliers || []).filter(s => (s.average_rating || s.avg_rating || 0) < 3).length;

            this.renderStats({ total, active, low_rated: lowRated, avg_rating: avg || 0 });
        } catch (error) {
            console.error('Error computing stats:', error);
        }
    }

    renderStats(stats) {
        document.getElementById('total-suppliers').textContent = stats.total || this.suppliers.length;
        document.getElementById('active-suppliers').textContent = stats.active || this.suppliers.filter(s => s.is_active).length;
        document.getElementById('low-rated-suppliers').textContent = stats.low_rated || 0;
        document.getElementById('avg-rating').textContent = (stats.avg_rating || 0).toFixed(1);
    }

    renderSuppliersTable(list = null) {
        const suppliersToRender = list || this.suppliers || [];
        const tbody = document.getElementById('suppliers-table-body');

        if (!suppliersToRender || suppliersToRender.length === 0) {
            tbody.innerHTML = `
                <tr><td colspan="8" class="text-center">No hay proveedores registrados</td></tr>
            `;
            return;
        }

        tbody.innerHTML = suppliersToRender.map(supplier => {
            const avgRating = supplier.average_rating || supplier.avg_rating || 0;
            return `
            <tr>
                <td><strong>${supplier.name}</strong></td>
                <td>${supplier.contact_person || '-'}</td>
                <td>${supplier.email || '-'}</td>
                <td>${supplier.phone || '-'}</td>
                <td>${supplier.address || '-'}</td>
                <td>${this.renderRatingStars(avgRating)}</td>
                <td>
                    <span class="badge ${supplier.is_active ? 'badge-active' : 'badge-inactive'}">
                        ${supplier.is_active ? 'Activo' : 'Inactivo'}
                    </span>
                </td>
                <td>
                    <div class="action-buttons">
                        ${authManager.canEdit() ? `
                            <button class="btn-action btn-edit" onclick="suppliersManager.editSupplier(${supplier.id})" title="Editar">
                                ✏️
                            </button>
                            <button class="btn-action" onclick="suppliersManager.openRatingModal(${supplier.id})" title="Calificar">
                                ⭐
                            </button>
                        ` : ''}
                        ${authManager.canDelete() ? `
                            <button class="btn-action btn-delete" onclick="suppliersManager.deleteSupplier(${supplier.id})" title="Eliminar">
                                🗑️
                            </button>
                        ` : ''}
                    </div>
                </td>
            </tr>
        `}).join('');
    }

    applyRatingFilter() {
        const sel = document.getElementById('filter-rating');
        if (!sel) return;
        const val = sel.value;

        if (!val) {
            this.renderSuppliersTable();
            return;
        }

        let filtered = [];
        if (val === 'low') {
            filtered = (this.suppliers || []).filter(s => (s.average_rating || s.avg_rating || 0) < 3);
        } else {
            const target = parseInt(val, 10);
            filtered = (this.suppliers || []).filter(s => {
                const avg = Math.round((s.average_rating || s.avg_rating || 0));
                return avg === target;
            });
        }

        this.renderSuppliersTable(filtered);
    }

    renderRatingStars(rating) {
        const fullStars = Math.floor(rating);
        const hasHalfStar = rating % 1 >= 0.5;
        let starsHTML = '';

        for (let i = 0; i < 5; i++) {
            if (i < fullStars) {
                starsHTML += '<span class="star filled">★</span>';
            } else if (i === fullStars && hasHalfStar) {
                starsHTML += '<span class="star half">★</span>';
            } else {
                starsHTML += '<span class="star">☆</span>';
            }
        }

        return `<div class="rating-stars">${starsHTML} <span class="rating-value">${rating.toFixed(1)}</span></div>`;
    }

    setupEventListeners() {
        document.getElementById('add-supplier-btn').addEventListener('click', () => {
            this.openSupplierModal();
        });

        document.getElementById('close-modal').addEventListener('click', () => {
            this.closeSupplierModal();
        });

        document.getElementById('cancel-btn').addEventListener('click', () => {
            this.closeSupplierModal();
        });

        document.getElementById('supplier-modal').addEventListener('click', (e) => {
            if (e.target.id === 'supplier-modal') {
                this.closeSupplierModal();
            }
        });

        document.getElementById('supplier-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveSupplier();
        });

        // Rating modal
        document.getElementById('close-rating-modal').addEventListener('click', () => {
            this.closeRatingModal();
        });

        document.getElementById('cancel-rating-btn').addEventListener('click', () => {
            this.closeRatingModal();
        });

        document.getElementById('rating-modal').addEventListener('click', (e) => {
            if (e.target.id === 'rating-modal') {
                this.closeRatingModal();
            }
        });

        document.getElementById('rating-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveRating();
        });

        // Rating stars click handlers for each criterion
        this.setupRatingStars('rating-product-quality', 'product-quality');
        this.setupRatingStars('rating-service', 'service');
        this.setupRatingStars('rating-punctuality', 'punctuality');
        this.setupRatingStars('rating-price-quality', 'price-quality-ratio');

        const searchInput = document.getElementById('search-suppliers');
        searchInput.addEventListener('input', debounce((e) => {
            this.filterSuppliers(e.target.value);
        }, 300));

        const ratingFilter = document.getElementById('filter-rating');
        if (ratingFilter) ratingFilter.addEventListener('change', () => this.applyRatingFilter());

        document.getElementById('export-btn').addEventListener('click', () => {
            this.exportSuppliers();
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

    openSupplierModal(supplierId = null) {
        this.editingSupplierId = supplierId;
        const modal = document.getElementById('supplier-modal');
        const modalTitle = document.getElementById('modal-title');
        const form = document.getElementById('supplier-form');

        form.reset();
        form.querySelectorAll('.form-input').forEach(input => {
            input.classList.remove('error');
        });

        if (supplierId) {
            modalTitle.textContent = 'Editar Proveedor';
            const supplier = this.suppliers.find(s => s.id === supplierId);
            if (supplier) {
                document.getElementById('supplier-id').value = supplier.id;
                document.getElementById('name').value = supplier.name;
                document.getElementById('contact-person').value = supplier.contact_person || '';
                document.getElementById('email').value = supplier.email || '';
                document.getElementById('phone').value = supplier.phone || '';
                document.getElementById('address').value = supplier.address || '';
                document.getElementById('is-active').checked = supplier.is_active;
            }
        } else {
            modalTitle.textContent = 'Nuevo Proveedor';
            document.getElementById('is-active').checked = true;
        }

        showModal('supplier-modal');
    }

    closeSupplierModal() {
        hideModal('supplier-modal');
        this.editingSupplierId = null;
    }

    openRatingModal(supplierId) {
        this.ratingSupplier = this.suppliers.find(s => s.id === supplierId);
        if (!this.ratingSupplier) return;

        document.getElementById('rating-supplier-name').textContent = this.ratingSupplier.name;
        document.getElementById('rating-supplier-id').value = supplierId;
        document.getElementById('rating-comment').value = '';
        
        // Set today's date
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('transaction-date').value = today;
        
        // Reset all ratings
        ['product-quality', 'service', 'punctuality', 'price-quality-ratio'].forEach(id => {
            document.getElementById(id).value = '';
        });
        
        // Reset all stars
        document.querySelectorAll('.rating-stars .star').forEach(star => {
            star.classList.remove('filled');
            star.textContent = '☆';
        });
        
        showModal('rating-modal');
    }

    closeRatingModal() {
        hideModal('rating-modal');
        this.ratingSupplier = null;
    }

    setupRatingStars(containerId, inputId) {
        const container = document.getElementById(containerId);
        const stars = container.querySelectorAll('.star');
        const input = document.getElementById(inputId);

        stars.forEach(star => {
            star.addEventListener('click', () => {
                const value = parseInt(star.dataset.value);
                input.value = value;

                // Update visual state
                stars.forEach((s, index) => {
                    if (index < value) {
                        s.classList.add('filled');
                        s.textContent = '★';
                    } else {
                        s.classList.remove('filled');
                        s.textContent = '☆';
                    }
                });
            });
        });
    }

    async saveSupplier() {
        const form = document.getElementById('supplier-form');
        
        if (!validateForm(form)) {
            showAlert('Por favor complete todos los campos requeridos', 'warning');
            return;
        }

        const supplierData = {
            name: document.getElementById('name').value.trim(),
            contact_person: document.getElementById('contact-person').value.trim(),
            email: document.getElementById('email').value.trim(),
            phone: document.getElementById('phone').value.trim(),
            address: document.getElementById('address').value.trim(),
            is_active: document.getElementById('is-active').checked
        };

        const saveBtn = document.getElementById('save-supplier-btn');
        showLoading(saveBtn);

        try {
            if (this.editingSupplierId) {
                await apiClient.updateSupplier(this.editingSupplierId, supplierData);
                showAlert('Proveedor actualizado exitosamente', 'success');
            } else {
                await apiClient.createSupplier(supplierData);
                showAlert('Proveedor creado exitosamente', 'success');
            }

            this.closeSupplierModal();
            await this.loadSuppliers();

        } catch (error) {
            console.error('Error saving supplier:', error);
            showAlert(error.message || 'Error al guardar el proveedor', 'danger');
        } finally {
            hideLoading(saveBtn);
        }
    }

    async saveRating() {
        const form = document.getElementById('rating-form');
        
        if (!validateForm(form)) {
            showAlert('Por favor complete todos los campos de calificación', 'warning');
            return;
        }

        const supplierId = parseInt(document.getElementById('rating-supplier-id').value);
        
        const ratingData = {
            supplier: supplierId,
            product_quality: parseInt(document.getElementById('product-quality').value),
            service: parseInt(document.getElementById('service').value),
            punctuality: parseInt(document.getElementById('punctuality').value),
            price_quality_ratio: parseInt(document.getElementById('price-quality-ratio').value),
            transaction_date: document.getElementById('transaction-date').value,
            comments: document.getElementById('rating-comment').value.trim()
        };

        // Validate all ratings are selected
        if (!ratingData.product_quality || !ratingData.service || 
            !ratingData.punctuality || !ratingData.price_quality_ratio) {
            showAlert('Por favor califique todos los criterios', 'warning');
            return;
        }

        const saveBtn = document.getElementById('save-rating-btn');
        showLoading(saveBtn);

        try {
            // Use supplier detail action to add rating
            await apiClient.post(`/suppliers/${supplierId}/add_rating/`, ratingData);
            showAlert('Calificación guardada exitosamente', 'success');
            this.closeRatingModal();
            await this.loadSuppliers();
        } catch (error) {
            console.error('Error saving rating:', error);
            showAlert(error.message || 'Error al guardar la calificación', 'danger');
        } finally {
            hideLoading(saveBtn);
        }
    }

    editSupplier(supplierId) {
        if (!authManager.canEdit()) {
            showAlert('No tienes permisos para editar proveedores', 'warning');
            return;
        }
        this.openSupplierModal(supplierId);
    }

    async deleteSupplier(supplierId) {
        if (!authManager.canDelete()) {
            showAlert('No tienes permisos para eliminar proveedores', 'warning');
            return;
        }

        const supplier = this.suppliers.find(s => s.id === supplierId);
        if (!supplier) return;

        const doDelete = async () => {
            const btn = null;
            try {
                showLoading(btn);
                await apiClient.deleteSupplier(supplierId);
                showAlert('Proveedor eliminado exitosamente', 'success');
                await this.loadSuppliers();
            } catch (error) {
                console.error('Error deleting supplier:', error);
                showAlert(error.message || 'Error al eliminar el proveedor', 'danger');
            } finally {
                hideLoading(btn);
            }
        };

        confirmAction(`¿Confirma que desea eliminar el proveedor "${supplier.name}"? Esta acción no se puede deshacer.`, doDelete);
    }

    filterSuppliers(searchTerm) {
        const term = searchTerm.toLowerCase();
        const rows = document.querySelectorAll('#suppliers-table-body tr');

        rows.forEach(row => {
            const text = row.textContent.toLowerCase();
            row.style.display = text.includes(term) ? '' : 'none';
        });
    }

    exportSuppliers() {
        if (!this.suppliers || this.suppliers.length === 0) {
            showAlert('No hay proveedores para exportar', 'warning');
            return;
        }

        const exportData = this.suppliers.map(supplier => ({
            Nombre: supplier.name,
            'Persona de Contacto': supplier.contact_person || '',
            Email: supplier.email || '',
            Teléfono: supplier.phone || '',
            Calificación: supplier.rating || 0,
            Estado: supplier.is_active ? 'Activo' : 'Inactivo'
        }));

        exportToCSV(exportData, `proveedores_${new Date().toISOString().split('T')[0]}.csv`);
        showAlert('Proveedores exportados exitosamente', 'success');
    }
}

const suppliersManager = new SuppliersManager();

document.addEventListener('DOMContentLoaded', () => {
    suppliersManager.init();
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
