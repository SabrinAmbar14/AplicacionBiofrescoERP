// ========================================
// BioFresco ERP - Categories Management
// ========================================

class CategoriesManager {
    constructor() {
        this.categories = [];
        this.editingCategoryId = null;
    }

    async init() {
        // Check authentication and permissions
        if (!authManager.isAuthenticated()) {
            window.location.href = '/';
            return;
        }

        // Solo admin puede gestionar categorías
        const user = authManager.getCurrentUser();
        if (!user || user.role !== 'admin') {
            showAlert('No tienes permisos para acceder a esta sección', 'danger');
            setTimeout(() => window.location.href = '/dashboard.html', 2000);
            return;
        }

        this.renderSidebar();
        this.renderUserInfo();
        await this.loadCategories();
        this.setupEventListeners();
    }

    renderSidebar() {
        renderCommonSidebar('categories');
    }

    renderUserInfo() {
        const user = authManager.getCurrentUser();
        if (!user) return;
        const userNameEl = document.getElementById('user-name');
        if (userNameEl) userNameEl.textContent = user.username;
    }

    async loadCategories() {
        try {
            const response = await apiClient.get('/products/categories/');
            this.categories = response.results || response || [];
            this.renderCategoriesTable();
        } catch (error) {
            console.error('Error loading categories:', error);
            showAlert('Error al cargar las categorías', 'danger');
            document.getElementById('categories-table-body').innerHTML = `
                <tr>
                    <td colspan="5" class="text-center">Error al cargar categorías</td>
                </tr>
            `;
        }
    }

    renderCategoriesTable() {
        const tbody = document.getElementById('categories-table-body');
        
        if (!this.categories || this.categories.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center">No hay categorías registradas</td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = this.categories.map(category => `
            <tr>
                <td style="text-align: center;">${category.id}</td>
                <td><strong>${category.name}</strong></td>
                <td>${category.description || '<em style="color: #999;">Sin descripción</em>'}</td>
                <td style="white-space: nowrap;">${formatDate(category.created_at)}</td>
                <td class="actions" style="text-align: center; white-space: nowrap;">
                    <div class="action-buttons">
                        <button 
                            class="btn-action btn-edit" 
                            onclick="categoriesManager.editCategory(${category.id})"
                            title="Editar"
                        >✏️</button>
                        <button 
                            class="btn-action btn-delete" 
                            onclick="categoriesManager.deleteCategory(${category.id})"
                            title="Eliminar"
                        >🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');
    }

    setupEventListeners() {
        // Add category button
        document.getElementById('add-category-btn').addEventListener('click', () => {
            this.openCategoryModal();
        });

        // Close modal
        document.getElementById('close-modal').addEventListener('click', () => {
            this.closeCategoryModal();
        });

        document.getElementById('cancel-btn').addEventListener('click', () => {
            this.closeCategoryModal();
        });

        // Close modal on outside click
        document.getElementById('category-modal').addEventListener('click', (e) => {
            if (e.target.id === 'category-modal') {
                this.closeCategoryModal();
            }
        });

        // Form submission
        document.getElementById('category-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveCategory();
        });

        // Search functionality
        document.getElementById('search-categories').addEventListener('input', debounce((e) => {
            this.filterCategories(e.target.value);
        }, 300));

        // Logout
        document.addEventListener('click', (e) => {
            if (e.target.id === 'logout-btn' || e.target.closest('#logout-btn')) {
                authManager.logout();
            }
        });

            const menuToggle = document.getElementById('menu-toggle');
            if (menuToggle) menuToggle.addEventListener('click', toggleSidebar);

            const notificationBtn = document.getElementById('notification-btn');
            if (notificationBtn) notificationBtn.addEventListener('click', () => { window.location.href = '/alerts.html'; });
    }

    openCategoryModal(categoryId = null) {
        this.editingCategoryId = categoryId;
        const modal = document.getElementById('category-modal');
        const modalTitle = document.getElementById('modal-title');
        const form = document.getElementById('category-form');

        // Reset form
        form.reset();

        if (categoryId) {
            // Edit mode
            modalTitle.textContent = 'Editar Categoría';
            
            const category = this.categories.find(c => c.id === categoryId);
            if (category) {
                document.getElementById('category-id').value = category.id;
                document.getElementById('name').value = category.name || '';
                document.getElementById('description').value = category.description || '';
            }
        } else {
            // Create mode
            modalTitle.textContent = 'Nueva Categoría';
        }

        showModal('category-modal');
    }

    closeCategoryModal() {
        hideModal('category-modal');
        this.editingCategoryId = null;
    }

    async saveCategory() {
        const form = document.getElementById('category-form');
        
        if (!validateForm(form)) {
            showAlert('Por favor complete todos los campos requeridos', 'warning');
            return;
        }

        const categoryData = {
            name: document.getElementById('name').value.trim(),
            description: document.getElementById('description').value.trim()
        };

        const saveBtn = document.getElementById('save-category-btn');
        showLoading(saveBtn);

        try {
            if (this.editingCategoryId) {
                await apiClient.put(`/products/categories/${this.editingCategoryId}/`, categoryData);
                showAlert('Categoría actualizada exitosamente', 'success');
            } else {
                await apiClient.post('/products/categories/', categoryData);
                showAlert('Categoría creada exitosamente', 'success');
            }

            this.closeCategoryModal();
            await this.loadCategories();

        } catch (error) {
            console.error('Error saving category:', error);
            showAlert(error.message || 'Error al guardar la categoría', 'danger');
        } finally {
            hideLoading(saveBtn);
        }
    }

    editCategory(categoryId) {
        this.openCategoryModal(categoryId);
    }

    async deleteCategory(categoryId) {
        const category = this.categories.find(c => c.id === categoryId);
        if (!category) return;

        const doDelete = async () => {
            const btn = null;
            try {
                showLoading(btn);
                await apiClient.delete(`/products/categories/${categoryId}/`);
                showAlert('Categoría eliminada exitosamente', 'success');
                await this.loadCategories();
            } catch (error) {
                console.error('Error deleting category:', error);
                showAlert(error.message || 'Error al eliminar la categoría', 'danger');
            } finally {
                hideLoading(btn);
            }
        };

        confirmAction(`¿Confirma que desea eliminar la categoría "${category.name}"? Esta acción no se puede deshacer.`, doDelete);
    }

    filterCategories(searchTerm) {
        const term = searchTerm.toLowerCase().trim();
        
        if (!term) {
            this.renderCategoriesTable();
            return;
        }

        const filtered = this.categories.filter(category => 
            category.name.toLowerCase().includes(term) ||
            (category.description && category.description.toLowerCase().includes(term))
        );

        const tbody = document.getElementById('categories-table-body');
        
        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center">No se encontraron categorías</td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = filtered.map(category => `
            <tr>
                <td style="text-align: center;">${category.id}</td>
                <td><strong>${category.name}</strong></td>
                <td>${category.description || '<em style="color: #999;">Sin descripción</em>'}</td>
                <td style="white-space: nowrap;">${formatDate(category.created_at)}</td>
                <td class="actions" style="text-align: center; white-space: nowrap;">
                    <div class="action-buttons">
                        <button 
                            class="btn-action btn-edit" 
                            onclick="categoriesManager.editCategory(${category.id})"
                            title="Editar"
                        >✏️</button>
                        <button 
                            class="btn-action btn-delete" 
                            onclick="categoriesManager.deleteCategory(${category.id})"
                            title="Eliminar"
                        >🗑️</button>
                    </div>
                </td>
            </tr>
        `).join('');
    }
}

// Initialize on page load
const categoriesManager = new CategoriesManager();

document.addEventListener('DOMContentLoaded', () => {
    categoriesManager.init();
});
