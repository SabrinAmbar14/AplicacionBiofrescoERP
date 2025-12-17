// ========================================
// BioFresco ERP - Dashboard Controller
// ========================================

class DashboardController {
    constructor() {
        this.currentUser = authManager.getCurrentUser();
        this.role = authManager.getUserRole();
        this.stats = {};
    }

    async init() {
        if (!authManager.isAuthenticated()) {
            window.location.href = '/';
            return;
        }

        this.renderSidebar();
        this.renderTopbar();
        this.renderUserInfo();
        await this.loadDashboardData();
        this.setupEventListeners();
    }

    renderSidebar() {
        // Use the common sidebar renderer so menu items stay consistent across pages
        renderCommonSidebar('dashboard');
    }

    getMenuItemsForRole() {
        const commonItems = [
            {
                title: 'PANEL PRINCIPAL',
                items: [
                    { label: 'Dashboard', icon: '📊', url: '/dashboard.html', module: 'dashboard', active: true },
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
                        { label: 'Proveedores', icon: '🏢', url: '/suppliers.html', module: 'suppliers' }
                    ]
                }
            ],
            quality: [
                ...commonItems,
                {
                    title: 'CALIDAD',
                    items: [
                        { label: 'Control de Calidad', icon: '✓', url: '/quality.html', module: 'quality' }
                    ]
                }
            ]
        };

        return roleMenus[this.role] || commonItems;
    }

    renderTopbar() {
        const topbar = document.getElementById('topbar-title');
        if (!topbar) return;
        const displayName = this.currentUser?.first_name || this.currentUser?.username || '';
        topbar.innerHTML = `
            <h2>Panel de Control - ${authManager.getRoleDisplayName(this.role)}</h2>
            <p>Bienvenido de vuelta, ${displayName}</p>
        `;
    }

    renderUserInfo() {
        let userInfoContainer = document.getElementById('sidebar-footer') || document.querySelector('.sidebar-footer');
        const initials = authManager.getUserInitials();

        // Si no existe el contenedor, intentar crear uno dentro del sidebar
        if (!userInfoContainer) {
            const sidebar = document.getElementById('sidebar');
            if (!sidebar) return; // nada que hacer
            const footer = document.createElement('div');
            footer.className = 'sidebar-footer';
            footer.id = 'sidebar-footer';
            sidebar.appendChild(footer);
            userInfoContainer = footer;
        }

        const displayName = this.currentUser?.first_name || this.currentUser?.username || '';
        userInfoContainer.innerHTML = `
            <div class="user-info">
                <div class="user-avatar">${initials}</div>
                <div class="user-details">
                    <h4>${displayName}</h4>
                    <p>${authManager.getRoleDisplayName(this.role)}</p>
                </div>
            </div>
            <button class="btn-logout" id="logout-btn">
                Cerrar Sesión
            </button>
        `;
    }

    async loadDashboardData() {
        const dashboardContent = document.getElementById('dashboard-content');
        
        try {
            // Show loading
            dashboardContent.innerHTML = '<div class="text-center"><p>Cargando datos...</p></div>';

            // Load data based on role
            await this.loadStatsForRole();

            // Render dashboard
            this.renderDashboard();

        } catch (error) {
            console.error('Error loading dashboard data:', error);
            dashboardContent.innerHTML = '<div class="alert alert-danger">Error al cargar los datos del dashboard</div>';
        }
    }

    async loadStatsForRole() {
        try {
            switch (this.role) {
                case 'admin':
                    await this.loadAdminStats();
                    break;
                case 'manager':
                    await this.loadManagerStats();
                    break;
                case 'warehouse':
                    await this.loadWarehouseStats();
                    break;
                case 'purchasing':
                    await this.loadPurchasingStats();
                    break;
                case 'quality':
                    await this.loadQualityStats();
                    break;
            }
        } catch (error) {
            console.error('Error loading stats:', error);
            this.stats = { error: true };
        }
    }

    async loadAdminStats() {
        const [users, products, alerts, suppliers] = await Promise.all([
            apiClient.getUsers().catch(() => ({ results: [] })),
            apiClient.getProducts().catch(() => ({ results: [] })),
            apiClient.getAlerts().catch(() => ({ results: [] })),
            apiClient.getSuppliers().catch(() => ({ results: [] }))
        ]);

        this.stats = {
            totalUsers: users.results?.length || users.length || 0,
            totalProducts: products.results?.length || products.length || 0,
            activeAlerts: alerts.results?.filter(a => !a.is_read).length || 0,
            totalSuppliers: suppliers.results?.length || suppliers.length || 0
        };
    }

    async loadManagerStats() {
        const [products, inventory, quality, suppliers] = await Promise.all([
            apiClient.getProducts().catch(() => ({ results: [] })),
            apiClient.getInventory().catch(() => ({ results: [] })),
            apiClient.getQualityInspections().catch(() => ({ results: [] })),
            apiClient.getSuppliers().catch(() => ({ results: [] }))
        ]);

        this.stats = {
            totalProducts: products.results?.length || products.length || 0,
            inventoryMovements: inventory.results?.length || inventory.length || 0,
            qualityInspections: quality.results?.length || quality.length || 0,
            totalSuppliers: suppliers.results?.length || suppliers.length || 0
        };
    }

    async loadWarehouseStats() {
        const [products, inventory, ultraFast, alerts] = await Promise.all([
            apiClient.getProducts().catch(() => ({ results: [] })),
            apiClient.getInventory().catch(() => ({ results: [] })),
            apiClient.getUltraFastProducts().catch(() => ({ results: [] })),
            apiClient.getStockAlerts().catch(() => [])
        ]);

        this.stats = {
            totalProducts: products.results?.length || products.length || 0,
            inventoryMovements: inventory.results?.length || inventory.length || 0,
            ultraFastProducts: ultraFast.results?.length || ultraFast.length || 0,
            stockAlerts: alerts.length || 0
        };
    }

    async loadPurchasingStats() {
        const [suppliers, alerts] = await Promise.all([
            apiClient.getSuppliers().catch(() => ({ results: [] })),
            apiClient.getAlerts().catch(() => ({ results: [] }))
        ]);

        const suppliersArray = suppliers.results || suppliers || [];
        const lowRatedSuppliers = suppliersArray.filter(s => s.average_rating < 3).length;

        this.stats = {
            totalSuppliers: suppliersArray.length,
            activeSuppliers: suppliersArray.filter(s => s.is_active).length || 0,
            lowRatedSuppliers: lowRatedSuppliers,
            pendingOrders: alerts.results?.filter(a => a.type === 'order').length || 0
        };
    }

    async loadQualityStats() {
        const [inspections, alerts] = await Promise.all([
            apiClient.getQualityInspections().catch(() => ({ results: [] })),
            apiClient.getAlerts().catch(() => ({ results: [] }))
        ]);

        const inspectionsArray = inspections.results || inspections || [];
        
        this.stats = {
            totalInspections: inspectionsArray.length,
            pendingInspections: inspectionsArray.filter(i => i.status === 'pending').length || 0,
            approvedProducts: inspectionsArray.filter(i => i.status === 'approved').length || 0,
            rejectedProducts: inspectionsArray.filter(i => i.status === 'rejected').length || 0
        };
    }

    renderDashboard() {
        const dashboardContent = document.getElementById('dashboard-content');
        
        const statsCards = this.getStatsCardsForRole();
        const statsHTML = statsCards.map(card => `
            <div class="stat-card ${card.class}">
                <div class="stat-header">
                    <span class="stat-title">${card.title}</span>
                    <div class="stat-icon">${card.icon}</div>
                </div>
                <div class="stat-value">${card.value}</div>
                ${card.trend ? `
                    <div class="stat-trend ${card.trend.direction}">
                        <span>${card.trend.direction === 'up' ? '↑' : '↓'}</span>
                        <span>${card.trend.text}</span>
                    </div>
                ` : ''}
            </div>
        `).join('');

        dashboardContent.innerHTML = `
            <div class="dashboard-grid">
                ${statsHTML}
            </div>
            ${this.getAdditionalContentForRole()}
        `;
    }

    getStatsCardsForRole() {
        const roleCards = {
            admin: [
                { title: 'Total Usuarios', icon: '👥', value: this.stats.totalUsers || 0, class: 'primary' },
                { title: 'Total Productos', icon: '📦', value: this.stats.totalProducts || 0, class: 'info' },
                { title: 'Alertas Activas', icon: '⚠️', value: this.stats.activeAlerts || 0, class: 'warning' },
                { title: 'Proveedores', icon: '🏢', value: this.stats.totalSuppliers || 0, class: 'success' }
            ],
            manager: [
                { title: 'Total Productos', icon: '📦', value: this.stats.totalProducts || 0, class: 'primary' },
                { title: 'Movimientos', icon: '📊', value: this.stats.inventoryMovements || 0, class: 'info' },
                { title: 'Inspecciones', icon: '✓', value: this.stats.qualityInspections || 0, class: 'success' },
                { title: 'Proveedores', icon: '🏢', value: this.stats.totalSuppliers || 0, class: 'warning' }
            ],
            warehouse: [
                { title: 'Total Productos', icon: '📦', value: this.stats.totalProducts || 0, class: 'primary' },
                { title: 'Movimientos', icon: '📊', value: this.stats.inventoryMovements || 0, class: 'info' },
                { title: 'Ultra Rápidos', icon: '⚡', value: this.stats.ultraFastProducts || 0, class: 'warning' },
                { title: 'Alertas Stock', icon: '⚠️', value: this.stats.stockAlerts || 0, class: 'danger' }
            ],
            purchasing: [
                { title: 'Total Proveedores', icon: '🏢', value: this.stats.totalSuppliers || 0, class: 'primary' },
                { title: 'Proveedores Activos', icon: '✓', value: this.stats.activeSuppliers || 0, class: 'success' },
                { title: 'Calificación Baja', icon: '⚠️', value: this.stats.lowRatedSuppliers || 0, class: 'warning' },
                { title: 'Pedidos Pendientes', icon: '📋', value: this.stats.pendingOrders || 0, class: 'info' }
            ],
            quality: [
                { title: 'Total Inspecciones', icon: '📋', value: this.stats.totalInspections || 0, class: 'primary' },
                { title: 'Pendientes', icon: '⏳', value: this.stats.pendingInspections || 0, class: 'warning' },
                { title: 'Aprobados', icon: '✓', value: this.stats.approvedProducts || 0, class: 'success' },
                { title: 'Rechazados', icon: '✗', value: this.stats.rejectedProducts || 0, class: 'danger' }
            ]
        };

        return roleCards[this.role] || [];
    }

    getAdditionalContentForRole() {
        const roleContent = {
            admin: `
                <div class="data-table-container">
                    <div class="table-header">
                        <h3 class="table-title">Acceso Rápido</h3>
                    </div>
                    <div class="dashboard-grid">
                        <a href="/users.html" class="stat-card info" style="cursor: pointer;">
                            <div class="stat-header">
                                <span class="stat-title">Gestión de Usuarios</span>
                                <div class="stat-icon">👥</div>
                            </div>
                            <p style="margin-top: 1rem; color: var(--text-secondary);">Administrar usuarios y roles del sistema</p>
                        </a>
                        <a href="/reports.html" class="stat-card primary" style="cursor: pointer;">
                            <div class="stat-header">
                                <span class="stat-title">Reportes del Sistema</span>
                                <div class="stat-icon">📈</div>
                            </div>
                            <p style="margin-top: 1rem; color: var(--text-secondary);">Ver y generar reportes consolidados</p>
                        </a>
                    </div>
                </div>
            `,
            manager: `
                <div class="data-table-container">
                    <div class="table-header">
                        <h3 class="table-title">Vista Consolidada</h3>
                    </div>
                    <p style="color: var(--text-secondary); padding: 1rem;">Métricas y supervisión de todas las operaciones. Use el menú lateral para acceder a los módulos específicos.</p>
                </div>
            `,
            warehouse: `
                <div class="data-table-container">
                    <div class="table-header">
                        <h3 class="table-title">Acciones Rápidas</h3>
                    </div>
                    <div class="dashboard-grid">
                        <a href="/inventory.html" class="stat-card primary" style="cursor: pointer;">
                            <div class="stat-header">
                                <span class="stat-title">Registrar Movimiento</span>
                                <div class="stat-icon">➕</div>
                            </div>
                            <p style="margin-top: 1rem; color: var(--text-secondary);">Agregar entrada o salida de inventario</p>
                        </a>
                        <a href="/ultra-fast.html" class="stat-card warning" style="cursor: pointer;">
                            <div class="stat-header">
                                <span class="stat-title">Productos Ultra-Rápidos</span>
                                <div class="stat-icon">⚡</div>
                            </div>
                            <p style="margin-top: 1rem; color: var(--text-secondary);">Gestionar productos de caducidad inmediata</p>
                        </a>
                    </div>
                </div>
            `,
            purchasing: `
                <div class="data-table-container">
                    <div class="table-header">
                        <h3 class="table-title">Gestión de Proveedores</h3>
                    </div>
                    <div class="flex-between" style="padding: 1rem;">
                        <a href="/suppliers.html" class="btn btn-primary">Ver Todos los Proveedores</a>
                    </div>
                </div>
            `,
            quality: `
                <div class="data-table-container">
                    <div class="table-header">
                        <h3 class="table-title">Control de Calidad</h3>
                    </div>
                    <div class="flex-between" style="padding: 1rem;">
                        <a href="/quality.html" class="btn btn-primary">Nueva Inspección</a>
                    </div>
                </div>
            `
        };

        return roleContent[this.role] || '';
    }

    setupEventListeners() {
        // Logout button - usar delegación de eventos para mayor confiabilidad
        document.addEventListener('click', (e) => {
            if (e.target.id === 'logout-btn' || e.target.closest('#logout-btn')) {
                e.preventDefault();
                console.log('🚪 Logout button clicked');
                authManager.logout();
            }
        });

        // Mobile sidebar toggle
        const menuToggle = document.getElementById('menu-toggle');
        if (menuToggle) {
            menuToggle.addEventListener('click', toggleSidebar);
        }

        // Notification bell
        const notificationBtn = document.getElementById('notification-btn');
        if (notificationBtn) {
            notificationBtn.addEventListener('click', () => {
                window.location.href = '/alerts.html';
            });
        }
    }
}

// Initialize dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    const dashboard = new DashboardController();
    dashboard.init();
});
