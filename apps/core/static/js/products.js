// ========================================
// BioFresco ERP - Products Management
// ========================================

class ProductsManager {
    constructor() {
        this.products = [];
        this.categories = [];
        this.editingProductId = null;
    }

    async init() {
        // Check authentication and permissions
        if (!authManager.isAuthenticated()) {
            window.location.href = '/';
            return;
        }

        if (!authManager.canAccessProducts()) {
            showAlert('No tienes permisos para acceder a esta sección', 'danger');
            setTimeout(() => window.location.href = '/dashboard.html', 2000);
            return;
        }

        this.renderSidebar();
        await this.loadCategories();
        await this.loadSuppliers();
        await this.loadProducts();
        this.setupEventListeners();
    }

    async loadSuppliers() {
        try {
            const response = await apiClient.getSuppliers();
            // Soportar distintos formatos: paginado {results: [...]}, lista directa [...], o {data: [...]}
            let list = [];
            if (!response) list = [];
            else if (Array.isArray(response)) list = response;
            else if (response.results && Array.isArray(response.results)) list = response.results;
            else if (response.data && Array.isArray(response.data)) list = response.data;
            else list = [];

            this.suppliers = list;
            // Poblar el select de proveedores en el modal (añadir opción de ayuda)
            const suppliersSelect = document.getElementById('suppliers');
            if (suppliersSelect) {
                const hint = '<option value="" disabled>Seleccione uno o más proveedores</option>';
                suppliersSelect.innerHTML = hint + this.suppliers.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
            }
        } catch (error) {
            console.error('Error loading suppliers:', error);
        }
    }

    renderSidebar() {
        renderCommonSidebar('products');
    }

    // Método eliminado - se usa getMenuItemsForRole de utils.js
    __getMenuItemsForRole_UNUSED(role) {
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
            ]
        };

        return roleMenus[role] || commonItems;
    }

    async loadCategories() {
        try {
            const response = await apiClient.get('/products/categories/');
            this.categories = response.results || response || [];
            this.populateCategoriesDropdown();
        } catch (error) {
            console.error('Error loading categories:', error);
            showAlert('Error al cargar categorías', 'warning');
        }
    }

    populateCategoriesDropdown() {
        const modalSelect = document.getElementById('category');
        const filterSelect = document.getElementById('filter-category');
        if (modalSelect) {
            modalSelect.innerHTML = '<option value="">Seleccione una categoría</option>' +
                this.categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
        }
        if (filterSelect) {
            filterSelect.innerHTML = '<option value="">Todas las categorías</option>' +
                this.categories.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
        }
    }

    async loadProducts() {
        try {
            const response = await apiClient.getProducts();
            this.products = response.results || response || [];
            this.renderProductsTable();
        } catch (error) {
            console.error('Error loading products:', error);
            showAlert('Error al cargar los productos', 'danger');
            document.getElementById('products-table-body').innerHTML = `
                <tr>
                    <td colspan="9" class="text-center">Error al cargar productos</td>
                </tr>
            `;
        }
    }



    renderProductsTable() {
        const tbody = document.getElementById('products-table-body');

        if (!this.products || this.products.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="9" class="text-center">No hay productos registrados</td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = this.products.map(product => `
            <tr data-product-id="${product.id}">
                <td><strong>${product.code || '-'}</strong></td>
                <td>${product.name}</td>
                <td>
                    <span class="badge badge-${this.getCategoryColor(product.category)}">
                        ${this.getCategoryLabel(product.category)}
                    </span>
                </td>
                <td>
                    <span class="badge ${product.expiry_type === 'ultra_fast' ? 'badge-warning' : 'badge-success'}">
                        ${product.expiry_type === 'ultra_rapida' || product.expiry_type === 'ultra_fast' ? 'Ultra Rápido' : 'Normal'}
                    </span>
                </td>
                <td>${formatStock(product.min_stock || 0)} ${product.unit || ''}</td>
                <td>${formatCurrency(product.price || 0)}</td>
                <td>
                    ${ (product.suppliers && product.suppliers.length) ? product.suppliers.map(s => `<span class="badge badge-info">${s.name}</span>`).join(' ') : '-' }
                </td>
                <td>
                    <span class="badge ${product.is_active ? 'badge-active' : 'badge-inactive'}">
                        ${product.is_active ? 'Activo' : 'Inactivo'}
                    </span>
                </td>
                <td>
                    <div class="action-buttons">
                        ${authManager.canEdit() ? `
                            <button 
                                class="btn-action btn-edit" 
                                onclick="productsManager.editProduct(${product.id})"
                                title="Editar"
                            >
                                ✏️
                            </button>
                        ` : ''}
                        ${authManager.canDelete() ? `
                            <button 
                                class="btn-action btn-delete" 
                                onclick="productsManager.deleteProduct(${product.id})"
                                title="Eliminar"
                            >
                                🗑️
                            </button>
                        ` : ''}
                    </div>
                </td>
            </tr>
        `).join('');
    }

    getCategoryColor(category) {
        const colors = {
            frutas: 'success',
            verduras: 'primary',
            lacteos: 'info',
            carnes: 'danger',
            otros: 'secondary'
        };
        // Si `category` es un id numérico, buscar en `this.categories`
        if (!category) return 'secondary';
        const catObj = this.categories.find(c => String(c.id) === String(category));
        const key = catObj ? (catObj.slug || catObj.name.toLowerCase()) : category;
        return colors[key] || 'secondary';
    }

    getCategoryLabel(category) {
        const labels = {
            frutas: 'Frutas',
            verduras: 'Verduras',
            lacteos: 'Lácteos',
            carnes: 'Carnes',
            otros: 'Otros'
        };
        if (!category) return '';
        const catObj = this.categories.find(c => String(c.id) === String(category));
        if (catObj) return catObj.name;
        return labels[category] || category;
    }

    setupEventListeners() {
        // Add product button
        document.getElementById('add-product-btn').addEventListener('click', () => {
            this.openProductModal();
        });

        // Export button
        document.getElementById('export-btn').addEventListener('click', () => {
            this.exportProducts();
        });

        // Close modal
        document.getElementById('close-modal').addEventListener('click', () => {
            this.closeProductModal();
        });

        document.getElementById('cancel-btn').addEventListener('click', () => {
            this.closeProductModal();
        });

        // Close modal on outside click
        document.getElementById('product-modal').addEventListener('click', (e) => {
            if (e.target.id === 'product-modal') {
                this.closeProductModal();
            }
        });

        // Form submission
        document.getElementById('product-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveProduct();
        });

        // Search functionality
        document.getElementById('search-products').addEventListener('input', debounce((e) => {
            this.filterProducts();
        }, 300));

        // Category filter
        document.getElementById('filter-category').addEventListener('change', () => {
            this.filterProducts();
        });

        // Expiry type filter
        document.getElementById('filter-expiry').addEventListener('change', () => {
            this.filterProducts();
        });

        // Logout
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

    async openProductModal(productId = null) {
        this.editingProductId = productId;
        const modal = document.getElementById('product-modal');
        const modalTitle = document.getElementById('modal-title');
        const form = document.getElementById('product-form');

        // Reset form
        form.reset();
        form.querySelectorAll('.form-input, .form-select').forEach(input => {
            input.classList.remove('error');
        });

        if (productId) {
            // Edit mode
            modalTitle.textContent = 'Editar Producto';
            
            const product = this.products.find(p => p.id === productId);
            if (product) {
                document.getElementById('product-id').value = product.id;
                document.getElementById('code').value = product.code || '';
                document.getElementById('name').value = product.name || '';
                document.getElementById('description').value = product.description || '';
                document.getElementById('category').value = product.category || '';
                document.getElementById('expiry_type').value = product.expiry_type || 'normal';
                document.getElementById('unit').value = product.unit || 'kg';
                document.getElementById('current_stock').value = formatStock(product.current_stock || 0);
                document.getElementById('price').value = product.price || 0;
                document.getElementById('min_stock').value = formatStock(product.min_stock || 0);
                document.getElementById('shelf_life_hours').value = product.shelf_life_hours || '';
                document.getElementById('is_active').checked = product.is_active !== false;
                // Seleccionar proveedores asociados en el multi-select
                const suppliersSelect = document.getElementById('suppliers');
                if (suppliersSelect) {
                    // primero deseleccionar todo
                    Array.from(suppliersSelect.options).forEach(opt => opt.selected = false);
                    if (product.suppliers && product.suppliers.length) {
                        product.suppliers.forEach(s => {
                            const opt = Array.from(suppliersSelect.options).find(o => o.value === String(s.id) || o.value === s.id);
                            if (opt) opt.selected = true;
                        });
                    }
                }
                // Si no hay opciones cargadas (posible carga asíncrona), recargar y volver a seleccionar
                if (suppliersSelect && suppliersSelect.options.length <= 1) {
                    await this.loadSuppliers();
                    if (product.suppliers && product.suppliers.length) {
                        product.suppliers.forEach(s => {
                            const opt = Array.from(suppliersSelect.options).find(o => o.value === String(s.id) || o.value === s.id);
                            if (opt) opt.selected = true;
                        });
                    }
                }
            }
        } else {
            // Create mode
            modalTitle.textContent = 'Nuevo Producto';
            document.getElementById('is_active').checked = true;
            const suppliersSelect = document.getElementById('suppliers');
            if (suppliersSelect) Array.from(suppliersSelect.options).forEach(o => o.selected = false);
        }

        showModal('product-modal');
    }

    closeProductModal() {
        hideModal('product-modal');
        this.editingProductId = null;
    }

    async saveProduct() {
        const form = document.getElementById('product-form');
        
        if (!validateForm(form)) {
            showAlert('Por favor complete todos los campos requeridos', 'warning');
            return;
        }

        const productData = {
            code: document.getElementById('code').value.trim(),
            name: document.getElementById('name').value.trim(),
            description: document.getElementById('description').value.trim(),
            category: parseInt(document.getElementById('category').value),
            expiry_type: document.getElementById('expiry_type').value,
            unit: document.getElementById('unit').value,
            current_stock: parseFloat(document.getElementById('current_stock').value) || 0,
            price: parseFloat(document.getElementById('price').value) || 0,
            min_stock: parseFloat(document.getElementById('min_stock').value) || 0,
            is_active: document.getElementById('is_active').checked
        };

        // Incluir proveedores seleccionados (ids)
        const suppliersSelect = document.getElementById('suppliers');
        if (suppliersSelect) {
            const selected = Array.from(suppliersSelect.selectedOptions).map(o => parseInt(o.value));
            if (selected.length) productData.suppliers = selected;
        }
        
        // Solo agregar shelf_life_hours si tiene valor (para productos ultra-rápidos)
        const shelfLifeHours = document.getElementById('shelf_life_hours').value;
        if (shelfLifeHours) {
            productData.shelf_life_hours = parseInt(shelfLifeHours);
        }

        const saveBtn = document.getElementById('save-product-btn');
        showLoading(saveBtn);

        try {
            if (this.editingProductId) {
                await apiClient.updateProduct(this.editingProductId, productData);
                showAlert('Producto actualizado exitosamente', 'success');
            } else {
                await apiClient.createProduct(productData);
                showAlert('Producto creado exitosamente', 'success');
            }

            this.closeProductModal();
            await this.loadProducts();

        } catch (error) {
            console.error('Error saving product:', error);
            showAlert(error.message || 'Error al guardar el producto', 'danger');
        } finally {
            hideLoading(saveBtn);
        }
    }

    editProduct(productId) {
        this.openProductModal(productId);
    }

    async deleteProduct(productId) {
        const product = this.products.find(p => p.id === productId);
        if (!product) return;

        const doDelete = async () => {
            const btn = null;
            try {
                showLoading(btn);
                await apiClient.deleteProduct(productId);
                showAlert('Producto eliminado exitosamente', 'success');
                await this.loadProducts();
            } catch (error) {
                console.error('Error deleting product:', error);
                showAlert(error.message || 'Error al eliminar el producto', 'danger');
            } finally {
                hideLoading(btn);
            }
        };

        confirmAction(`¿Confirma que desea eliminar el producto "${product.name}"? Esta acción no se puede deshacer.`, doDelete);
    }

    filterProducts() {
        const searchTerm = document.getElementById('search-products').value.toLowerCase();
        const categoryFilter = document.getElementById('filter-category').value;
        const expiryFilter = document.getElementById('filter-expiry').value;

        // Filtrado basado en los datos de `this.products`
        this.products.forEach(product => {
            const matchesSearch = !searchTerm || (
                String(product.name || '').toLowerCase().includes(searchTerm) ||
                String(product.code || '').toLowerCase().includes(searchTerm) ||
                String((product.category_name || '')).toLowerCase().includes(searchTerm)
            );

            const matchesCategory = !categoryFilter || String(product.category) === String(categoryFilter);

            const normalizedExpiry = product.expiry_type || '';
            const matchesExpiry = !expiryFilter || (
                expiryFilter === 'normal' && (normalizedExpiry === 'normal') ||
                (expiryFilter === 'ultra_rapida' && (normalizedExpiry === 'ultra_rapida' || normalizedExpiry === 'ultra_fast'))
            );

            const row = document.querySelector(`#products-table-body tr[data-product-id="${product.id}"]`);
            if (row) {
                row.style.display = (matchesSearch && matchesCategory && matchesExpiry) ? '' : 'none';
            }
        });
    }

    exportProducts() {
        const data = this.products.map(p => ({
            'Código': p.code,
            'Nombre': p.name,
            'Categoría': this.getCategoryLabel(p.category),
            'Tipo': p.expiry_type === 'ultra_fast' ? 'Ultra Rápido' : 'Normal',
            'Stock Mínimo': formatStock(p.min_stock),
            'Unidad': p.unit,
            'Precio': p.price,
            'Estado': p.is_active ? 'Activo' : 'Inactivo'
        }));

        exportToCSV(data, `productos_${new Date().toISOString().split('T')[0]}.csv`);
        showAlert('Productos exportados exitosamente', 'success');
    }
}

// Create singleton instance
const productsManager = new ProductsManager();

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    productsManager.init();
});
