// ========================================
// BioFresco ERP - Authentication Module
// ========================================

class AuthManager {
    constructor() {
        this.currentUser = null;
        this.loadUserFromStorage();
    }

    // Load user data from local storage
    loadUserFromStorage() {
        const userData = localStorage.getItem('user_data');
        if (userData) {
            try {
                this.currentUser = JSON.parse(userData);
            } catch (e) {
                console.error('Failed to parse user data:', e);
                this.clearAuth();
            }
        }
    }

    // Check if user is authenticated
    isAuthenticated() {
        return !!apiClient.getToken() && !!this.currentUser;
    }

    // Get current user
    getCurrentUser() {
        return this.currentUser;
    }

    // Get user role
    getUserRole() {
        return this.currentUser?.role || null;
    }

    // Check if user has specific role
    hasRole(role) {
        return this.getUserRole() === role;
    }

    // Check if user has any of the specified roles
    hasAnyRole(roles) {
        return roles.includes(this.getUserRole());
    }

    // Role permission checks
    isAdmin() {
        return this.hasRole('admin');
    }

    isManager() {
        return this.hasRole('manager');
    }

    isWarehouse() {
        return this.hasRole('warehouse');
    }

    isPurchasing() {
        return this.hasRole('purchasing');
    }

    isQuality() {
        return this.hasRole('quality');
    }

    // Module access permissions
    canAccessUsers() {
        return this.isAdmin();
    }

    canAccessProducts() {
        return this.hasAnyRole(['admin', 'manager', 'warehouse']);
    }

    canAccessInventory() {
        return this.hasAnyRole(['admin', 'manager', 'warehouse']);
    }

    canAccessSuppliers() {
        return this.hasAnyRole(['admin', 'manager', 'purchasing']);
    }

    canAccessQuality() {
        return this.hasAnyRole(['admin', 'manager', 'quality']);
    }

    canAccessUltraFast() {
        return this.hasAnyRole(['admin', 'manager', 'warehouse']);
    }

    canAccessReports() {
        return this.hasAnyRole(['admin', 'manager']);
    }

    canAccessAlerts() {
        return true; // All authenticated users can see alerts
    }

    // CRUD permission checks
    canCreate() {
        const role = this.getUserRole();
        return role === 'admin' || role === 'warehouse' || role === 'purchasing' || role === 'quality';
    }

    canEdit() {
        const role = this.getUserRole();
        return role === 'admin' || role === 'warehouse' || role === 'purchasing' || role === 'quality';
    }

    canDelete() {
        return this.isAdmin();
    }

    canViewFinancial() {
        return this.hasAnyRole(['admin', 'manager']);
    }

    // Login
    async login(username, password) {
        try {
            const response = await apiClient.login(username, password);
            this.currentUser = response.user;
            localStorage.setItem('user_data', JSON.stringify(response.user));
            return response;
        } catch (error) {
            throw error;
        }
    }

    // Render logout confirmation modal (returns a Promise<boolean>)
    renderLogoutModal(reason = '') {
        return new Promise(resolve => {
            // If an existing modal exists, remove it first
            const existing = document.getElementById('logout-confirm-modal');
            if (existing) existing.remove();

            const modal = document.createElement('div');
            modal.id = 'logout-confirm-modal';
            modal.innerHTML = `
                <div class="lf-modal-backdrop"></div>
                <div class="lf-modal">
                    <div class="lf-modal-header">¿Cerrar sesión?</div>
                    <div class="lf-modal-body">
                        <p>¿Estás seguro que quieres cerrar la sesión${reason ? `: ${reason}` : ''}?</p>
                    </div>
                    <div class="lf-modal-footer">
                        <button class="lf-btn lf-btn-secondary" id="lf-cancel">Cancelar</button>
                        <button class="lf-btn lf-btn-danger" id="lf-confirm">Cerrar Sesión</button>
                    </div>
                </div>
            `;

            const style = document.createElement('style');
            style.textContent = `
                .lf-modal-backdrop { position:fixed; inset:0; background:rgba(0,0,0,0.45); z-index:9998; }
                .lf-modal { position:fixed; left:50%; top:50%; transform:translate(-50%,-50%); z-index:9999; width:360px; background:var(--card-bg,#fff); color:var(--text-primary,#111); border-radius:12px; box-shadow:0 10px 30px rgba(2,6,23,0.2); overflow:hidden; font-family:inherit; }
                .lf-modal-header { padding:18px 20px; font-weight:700; font-size:1.05rem; border-bottom:1px solid rgba(0,0,0,0.05); }
                .lf-modal-body { padding:18px 20px; color:var(--text-secondary,#666); }
                .lf-modal-footer { display:flex; gap:10px; justify-content:flex-end; padding:14px 20px; border-top:1px solid rgba(0,0,0,0.05); }
                .lf-btn { padding:8px 12px; border-radius:8px; font-weight:600; cursor:pointer; border:none; }
                .lf-btn-secondary { background:var(--text-secondary,#e6eef8); color:var(--text-primary,#333); }
                .lf-btn-danger { background:var(--danger-color,#e02424); color:white; }
            `;

            document.head.appendChild(style);
            document.body.appendChild(modal);

            const cleanup = () => {
                modal.remove();
                style.remove();
            };

            modal.querySelector('#lf-cancel').addEventListener('click', () => {
                cleanup();
                resolve(false);
            });

            modal.querySelector('#lf-confirm').addEventListener('click', () => {
                cleanup();
                resolve(true);
            });

            // allow clicking backdrop to cancel
            modal.querySelector('.lf-modal-backdrop').addEventListener('click', () => {
                cleanup();
                resolve(false);
            });
        });
    }

    // Logout with optional confirmation (skipConfirm=false shows modal)
    async logout(skipConfirm = false, reason = '') {
        if (!skipConfirm) {
            try {
                const confirmed = await this.renderLogoutModal(reason);
                if (!confirmed) return;
            } catch (e) {
                return;
            }
        }

        console.log('🔓 Logging out user:', this.currentUser?.username);
        this.clearAuth();
        console.log('✅ Auth data cleared, redirecting to login...');
        window.location.href = '/';
    }

    // Clear authentication data
    clearAuth() {
        console.log('🧹 Clearing authentication data...');
        this.currentUser = null;
        apiClient.clearToken();
        console.log('✅ Authentication data cleared from memory and localStorage');
    }

    // Auto logout after inactivity
    setupAutoLogout(timeoutMinutes = 30) {
        let timeoutId;

        const resetTimer = () => {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => {
                alert('Session expired due to inactivity. Please login again.');
                this.logout(true);
            }, timeoutMinutes * 60 * 1000);
        };

        // Reset timer on user activity
        ['mousedown', 'keydown', 'scroll', 'touchstart'].forEach(event => {
            document.addEventListener(event, resetTimer, true);
        });

        resetTimer();
    }

    // Get role display name
    getRoleDisplayName(role) {
        const roleNames = {
            'admin': 'Administrador',
            'manager': 'Gerente de Operaciones',
            'warehouse': 'Operador de Bodega',
            'purchasing': 'Encargado de Compras',
            'quality': 'Inspector de Calidad'
        };
        return roleNames[role] || role;
    }

    // Get role badge class
    getRoleBadgeClass(role) {
        return `badge-${role}`;
    }

    // Get user initials for avatar
    getUserInitials(user = null) {
        const userData = user || this.currentUser;
        if (!userData) return '?';
        
        const firstName = userData.first_name || '';
        const lastName = userData.last_name || '';
        
        if (firstName && lastName) {
            return (firstName[0] + lastName[0]).toUpperCase();
        } else if (firstName) {
            return firstName.substring(0, 2).toUpperCase();
        } else if (userData.username) {
            return userData.username.substring(0, 2).toUpperCase();
        }
        
        return '?';
    }
}

// Create singleton instance
const authManager = new AuthManager();

// Setup auto logout for authenticated users
if (authManager.isAuthenticated()) {
    authManager.setupAutoLogout(30); // 30 minutes
}

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { AuthManager, authManager };
}
