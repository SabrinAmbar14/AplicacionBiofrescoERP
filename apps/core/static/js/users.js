// ========================================
// BioFresco ERP - Users Management
// ========================================

class UsersManager {
    constructor() {
        this.users = [];
        this.editingUserId = null;
    }

    async init() {
        // Check authentication and permissions
        if (!authManager.isAuthenticated()) {
            window.location.href = '/';
            return;
        }

        if (!authManager.canAccessUsers()) {
            showAlert('No tienes permisos para acceder a esta sección', 'danger');
            setTimeout(() => window.location.href = '/dashboard.html', 2000);
            return;
        }

        this.renderSidebar();
        await this.loadUsers();
        this.setupEventListeners();
    }

    renderSidebar() {
        renderCommonSidebar('users');
    }

    async loadUsers() {
        try {
            const response = await apiClient.getUsers();
            this.users = response.results || response || [];
            this.renderUsersTable();
        } catch (error) {
            console.error('Error loading users:', error);
            showAlert('Error al cargar los usuarios', 'danger');
            document.getElementById('users-table-body').innerHTML = `
                <tr>
                    <td colspan="8" class="text-center">Error al cargar usuarios</td>
                </tr>
            `;
        }
    }

    renderUsersTable() {
        const tbody = document.getElementById('users-table-body');

        if (!this.users || this.users.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="text-center">No hay usuarios registrados</td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = this.users.map(user => `
            <tr>
                <td><strong>${user.username}</strong></td>
                <td>${user.first_name || ''} ${user.last_name || ''}</td>
                <td>${user.email || '-'}</td>
                <td>
                    <span class="badge ${authManager.getRoleBadgeClass(user.role)}">
                        ${authManager.getRoleDisplayName(user.role)}
                    </span>
                </td>
                <td>${user.department || '-'}</td>
                <td>
                    <span class="badge ${user.is_active ? 'badge-active' : 'badge-inactive'}">
                        ${user.is_active ? 'Activo' : 'Inactivo'}
                    </span>
                </td>
                <td>${formatDate(user.created_at)}</td>
                <td>
                    <div class="action-buttons">
                        <button 
                            class="btn-action btn-edit" 
                            onclick="usersManager.editUser(${user.id})"
                            title="Editar"
                        >
                            ✏️
                        </button>
                        <button 
                            class="btn-action btn-delete" 
                            onclick="usersManager.deleteUser(${user.id})"
                            title="Eliminar"
                        >
                            🗑️
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');
    }

    setupEventListeners() {
        // Add user button
        document.getElementById('add-user-btn').addEventListener('click', () => {
            this.openUserModal();
        });

        // Close modal buttons
        document.getElementById('close-modal').addEventListener('click', () => {
            this.closeUserModal();
        });

        document.getElementById('cancel-btn').addEventListener('click', () => {
            this.closeUserModal();
        });

        // Close modal on outside click
        document.getElementById('user-modal').addEventListener('click', (e) => {
            if (e.target.id === 'user-modal') {
                this.closeUserModal();
            }
        });

        // Form submission
        document.getElementById('user-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveUser();
        });

        // Search functionality
        const searchInput = document.getElementById('search-users');
        searchInput.addEventListener('input', debounce((e) => {
            this.filterUsers(e.target.value);
        }, 300));

        // Logout button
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

    openUserModal(userId = null) {
        this.editingUserId = userId;
        const modal = document.getElementById('user-modal');
        const modalTitle = document.getElementById('modal-title');
        const form = document.getElementById('user-form');
        const passwordGroup = document.getElementById('password-group');

        // Reset form
        form.reset();
        form.querySelectorAll('.form-input').forEach(input => {
            input.classList.remove('error');
        });

        if (userId) {
            // Edit mode
            modalTitle.textContent = 'Editar Usuario';
            passwordGroup.style.display = 'none';
            document.getElementById('password').required = false;
            
            const user = this.users.find(u => u.id === userId);
            if (user) {
                document.getElementById('user-id').value = user.id;
                document.getElementById('username').value = user.username;
                document.getElementById('email').value = user.email || '';
                document.getElementById('first_name').value = user.first_name || '';
                document.getElementById('last_name').value = user.last_name || '';
                document.getElementById('role').value = user.role;
                document.getElementById('department').value = user.department || '';
                document.getElementById('phone').value = user.phone || '';
                document.getElementById('is_active').checked = user.is_active;
            }
        } else {
            // Create mode
            modalTitle.textContent = 'Nuevo Usuario';
            passwordGroup.style.display = 'block';
            document.getElementById('password').required = true;
            document.getElementById('is_active').checked = true;
        }

        showModal('user-modal');
    }

    closeUserModal() {
        hideModal('user-modal');
        this.editingUserId = null;
    }

    async saveUser() {
        const form = document.getElementById('user-form');
        
        if (!validateForm(form)) {
            showAlert('Por favor complete todos los campos requeridos', 'warning');
            return;
        }

        const userData = {
            username: document.getElementById('username').value.trim(),
            email: document.getElementById('email').value.trim(),
            first_name: document.getElementById('first_name').value.trim(),
            last_name: document.getElementById('last_name').value.trim(),
            role: document.getElementById('role').value,
            department: document.getElementById('department').value.trim(),
            phone: document.getElementById('phone').value.trim(),
            is_active: document.getElementById('is_active').checked
        };

        // Add password for new users
        if (!this.editingUserId) {
            userData.password = document.getElementById('password').value;
            
            if (userData.password.length < 8) {
                showAlert('La contraseña debe tener al menos 8 caracteres', 'warning');
                return;
            }
        }

        const saveBtn = document.getElementById('save-user-btn');
        showLoading(saveBtn);

        try {
            if (this.editingUserId) {
                await apiClient.updateUser(this.editingUserId, userData);
                showAlert('Usuario actualizado exitosamente', 'success');
            } else {
                await apiClient.createUser(userData);
                showAlert('Usuario creado exitosamente', 'success');
            }

            this.closeUserModal();
            await this.loadUsers();

        } catch (error) {
            console.error('Error saving user:', error);
            showAlert(error.message || 'Error al guardar el usuario', 'danger');
        } finally {
            hideLoading(saveBtn);
        }
    }

    editUser(userId) {
        this.openUserModal(userId);
    }

    async deleteUser(userId) {
        const user = this.users.find(u => u.id === userId);
        if (!user) return;

        const doDelete = async () => {
            const btn = null;
            try {
                showLoading(btn);
                await apiClient.deleteUser(userId);
                showAlert('Usuario eliminado exitosamente', 'success');
                await this.loadUsers();
            } catch (error) {
                console.error('Error deleting user:', error);
                showAlert(error.message || 'Error al eliminar el usuario', 'danger');
            } finally {
                hideLoading(btn);
            }
        };

        confirmAction(`¿Confirma que desea eliminar al usuario "${user.username}"? Esta acción no se puede deshacer.`, doDelete);
    }

    filterUsers(searchTerm) {
        const term = searchTerm.toLowerCase();
        const rows = document.querySelectorAll('#users-table-body tr');

        rows.forEach(row => {
            const text = row.textContent.toLowerCase();
            row.style.display = text.includes(term) ? '' : 'none';
        });
    }
}

// Create singleton instance
const usersManager = new UsersManager();

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    usersManager.init();
});

// Make DashboardController available for sidebar rendering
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
            ]
        };

        return roleMenus[role] || commonItems;
    }
}
