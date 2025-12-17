// ========================================
// BioFresco ERP - Alerts Management
// ========================================

class AlertsManager {
    constructor() {
        this.alerts = [];
        this.filteredAlerts = [];
        this.filters = {
            type: '',
            priority: '',
            status: ''
        };
    }

    async init() {
        if (!authManager.isAuthenticated()) {
            window.location.href = '/';
            return;
        }

        this.renderSidebar();
        await this.loadData();
        this.setupEventListeners();
        this.startAutoRefresh();
    }

    renderSidebar() {
        renderCommonSidebar('alerts');
    }

    async loadData() {
        showLoading();
        try {
            // Cargar alertas y alertas de stock, luego calcular estadísticas localmente
            await this.loadStockAlerts();
            await this.loadAlerts();
            await this.loadStats();
        } catch (error) {
            console.error('Error loading data:', error);
            showAlert('Error al cargar los datos', 'danger');
        } finally {
            hideLoading();
        }
    }

    async loadStockAlerts() {
        try {
            const response = await apiClient.getStockAlerts();
            this.lowStockAlerts = response.results || response || [];
            this.renderLowStockAlerts();
        } catch (error) {
            console.error('Error loading stock alerts:', error);
            const container = document.getElementById('low-stock-alerts');
            if (container) container.innerHTML = `<div class="text-center text-muted">No se pudieron cargar las alertas de stock</div>`;
        }
    }

    async loadAlerts() {
        try {
            const response = await apiClient.getAlerts();
            this.alerts = response.results || response || [];
            this.filteredAlerts = [...this.alerts];
            this.renderAlerts();
        } catch (error) {
            console.error('Error loading alerts:', error);
            document.getElementById('alerts-list').innerHTML = `
                <div class="text-center text-muted">Error al cargar alertas</div>
            `;
        }
    }

    async loadStats() {
        // Calcular estadísticas: críticas = productos por vencer; advertencias = productos por vencer OR bajo stock mínimo
        try {
            const all = this.alerts || [];
            const low = this.lowStockAlerts || [];

            // Alerts que indican caducidad
            const expiryAlerts = all.filter(a => a.alert_type && a.alert_type.indexOf('caducidad') === 0);

            // Productos con caducidad (usar related_product id si existe)
            const expiringProductIds = new Set();
            expiryAlerts.forEach(a => {
                if (a.related_product) expiringProductIds.add(String(a.related_product));
            });

            // Productos con stock bajo desde lowStockAlerts (tienen product_id)
            const lowStockProductIds = new Set((low || []).map(p => String(p.product_id || p.id || p.product)));

            // Críticas = número de productos por vencer
            const critical = expiringProductIds.size;

            // Advertencias = unión de productos por vencer y productos bajo stock mínimo
            const union = new Set([...expiringProductIds, ...lowStockProductIds]);
            const warning = union.size;

            // Info: otras alertas informativas (incluye system)
            const systemTypes = ['proveedor_agregado','proveedor_eliminado','usuario_agregado','usuario_eliminado','accion_sistema'];
            const info = all.filter(a => (systemTypes.includes(a.alert_type) || (a.priority && (a.priority === 'media' || a.priority === 'baja')))).length;

            const stats = { critical, warning, info, unread: this.countUnread() };
            this.renderStats(stats);
        } catch (error) {
            console.error('Error computing stats:', error);
        }
    }

    renderStats(stats) {
        document.getElementById('critical-alerts').textContent = stats.critical || this.countByPriority('critical');
        document.getElementById('warning-alerts').textContent = stats.warning || this.countByPriority('warning');
        document.getElementById('info-alerts').textContent = stats.info || this.countByPriority('info');
        document.getElementById('unread-count').textContent = stats.unread || this.countUnread();
    }

    countByPriority(priority) {
        return this.alerts.filter(a => a.priority === priority).length;
    }

    countUnread() {
        return this.alerts.filter(a => !a.is_read).length;
    }

    renderAlerts() {
        const container = document.getElementById('alerts-list');

        if (!this.filteredAlerts || this.filteredAlerts.length === 0) {
            container.innerHTML = `
                <div class="text-center text-muted" style="padding: 40px;">
                    <p>No hay alertas que mostrar</p>
                </div>
            `;
            return;
        }

        container.innerHTML = this.filteredAlerts.map(alert => `
            <div class="alert-item priority-${alert.priority} ${alert.is_read ? 'read' : 'unread'}" data-alert-id="${alert.id}">
                <div class="alert-icon">${this.getAlertIcon(alert.priority, alert.alert_type)}</div>
                <div class="alert-content">
                    <div class="alert-header">
                        <strong class="alert-title">${alert.title || 'Alerta'}</strong>
                        <span class="alert-time">${this.formatTimeAgo(alert.created_at)}</span>
                    </div>
                    <p class="alert-message">${alert.message}</p>
                    <div class="alert-footer">
                        <span class="badge badge-${this.getPriorityClass(alert.priority)}">${this.getPriorityName(alert.priority)}</span>
                        <span class="badge badge-info">${this.getAlertTypeName(alert.alert_type)}</span>
                        ${alert.related_url ? `<a href="${alert.related_url}" class="alert-link">Ver detalles →</a>` : ''}
                    </div>
                </div>
                <div class="alert-actions">
                    ${!alert.is_read ? `
                        <button class="btn-action btn-mark-read" onclick="alertsManager.markAsRead(${alert.id})" title="Marcar como leída">
                            ✓
                        </button>
                    ` : `
                        <button class="btn-action btn-mark-unread" onclick="alertsManager.markAsUnread(${alert.id})" title="Marcar como no leída">
                            ↺
                        </button>
                    `}
                    <button class="btn-action btn-delete" onclick="alertsManager.deleteAlert(${alert.id})" title="Eliminar">
                        🗑️
                    </button>
                </div>
            </div>
        `).join('');
    }

    renderLowStockAlerts() {
        const container = document.getElementById('low-stock-alerts');
        if (!container) return;

        if (!this.lowStockAlerts || this.lowStockAlerts.length === 0) {
            container.innerHTML = `<div class="text-center text-muted" style="padding: 1rem;">No hay productos bajo stock mínimo</div>`;
            return;
        }

        container.innerHTML = this.lowStockAlerts.map(alert => {
            const name = alert.product_name || alert.product || 'Producto';
            const code = alert.product_code ? `(${alert.product_code})` : '';
            const rawCurrent = (typeof alert.current_stock !== 'undefined') ? alert.current_stock : (alert.current || '--');
            const rawMin = (typeof alert.min_stock !== 'undefined') ? alert.min_stock : (alert.min || '--');
            const current = (rawCurrent === '--') ? '--' : formatStock(rawCurrent);
            const min = (rawMin === '--') ? '--' : formatStock(rawMin);
            const needed = (typeof alert.needed_quantity !== 'undefined') ? formatStock(alert.needed_quantity) : (min !== '--' && current !== '--' ? String(Math.max(0, Number(min) - Number(current))) : '--');

            return `
                <div class="alert-item priority-warning">
                    <div class="alert-icon">📦</div>
                    <div class="alert-content">
                        <div class="alert-header">
                            <strong class="alert-title">${name} ${code}</strong>
                            <span class="alert-time">Stock: ${current} — Mínimo: ${min}</span>
                        </div>
                        <p class="alert-message">Faltan ${needed} unidades para alcanzar el mínimo</p>
                        <div class="alert-footer">
                            <span class="badge badge-info">Stock</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    getAlertIcon(priority, type) {
        const icons = {
            critical: '🚨',
            warning: '⚠️',
            info: 'ℹ️',
            low: '📌'
        };
        
        // Special icons for specific alert types
        const typeIcons = {
            stock: '📦',
            expiry: '⏰',
            quality: '✓',
            supplier: '🏢',
            system: '⚙️'
        };
        
        return typeIcons[type] || icons[priority] || '🔔';
    }

    getPriorityClass(priority) {
        const classes = {
            critica: 'danger',
            alta: 'warning',
            media: 'info',
            baja: 'secondary',
            critical: 'danger',
            warning: 'warning',
            info: 'info',
            low: 'secondary'
        };
        return classes[priority] || 'secondary';
    }

    getPriorityName(priority) {
        const names = {
            critica: 'Crítica',
            alta: 'Alta',
            media: 'Media',
            baja: 'Baja',
            critical: 'Crítica',
            warning: 'Advertencia',
            info: 'Información',
            low: 'Baja'
        };
        return names[priority] || priority;
    }

    getAlertTypeName(type) {
        const names = {
            stock: 'Stock',
            stock_bajo: 'Stock',
            expiry: 'Caducidad',
            caducidad_proxima: 'Caducidad',
            caducidad_ultra_rapida: 'Caducidad',
            quality: 'Calidad',
            calidad_baja: 'Calidad',
            supplier: 'Proveedor',
            proveedor_agregado: 'Sistema',
            proveedor_eliminado: 'Sistema',
            usuario_agregado: 'Sistema',
            usuario_eliminado: 'Sistema',
            accion_sistema: 'Sistema',
            proveedor_bajo_rendimiento: 'Proveedor',
            alta_tasa_caducidad: 'Caducidad',
            system: 'Sistema',
            general: 'General'
        };
        return names[type] || type;
    }

    formatTimeAgo(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const seconds = Math.floor((now - date) / 1000);

        if (seconds < 60) return 'Hace un momento';
        if (seconds < 3600) return `Hace ${Math.floor(seconds / 60)} min`;
        if (seconds < 86400) return `Hace ${Math.floor(seconds / 3600)} h`;
        if (seconds < 604800) return `Hace ${Math.floor(seconds / 86400)} días`;
        
        return formatDate(dateString);
    }

    setupEventListeners() {
        // Filter buttons
        const filterTypeEl = document.getElementById('filter-type');
        if (filterTypeEl) filterTypeEl.addEventListener('change', () => {
            this.filters.type = filterTypeEl.value;
            this.applyFilters();
        });

        const filterPriorityEl = document.getElementById('filter-priority');
        if (filterPriorityEl) filterPriorityEl.addEventListener('change', () => {
            this.filters.priority = filterPriorityEl.value;
            this.applyFilters();
        });

        const filterStatusEl = document.getElementById('filter-status');
        if (filterStatusEl) filterStatusEl.addEventListener('change', () => {
            this.filters.status = filterStatusEl.value;
            this.applyFilters();
        });

        // Action buttons
        const markAllBtn = document.getElementById('mark-all-read-btn');
        if (markAllBtn) markAllBtn.addEventListener('click', () => this.markAllAsRead());

        const clearReadBtn = document.getElementById('clear-read-btn');
        if (clearReadBtn) clearReadBtn.addEventListener('click', () => this.clearReadAlerts());

        const refreshBtn = document.getElementById('refresh-btn');
        if (refreshBtn) refreshBtn.addEventListener('click', () => this.loadData());

        const logoutBtn = document.getElementById('logout-btn');
        if (logoutBtn) logoutBtn.addEventListener('click', () => {
            authManager.logout();
        });

        const menuToggle = document.getElementById('menu-toggle');
        if (menuToggle) menuToggle.addEventListener('click', toggleSidebar);

        const notificationBtn = document.getElementById('notification-btn');
        if (notificationBtn) notificationBtn.addEventListener('click', () => window.location.reload());
    }

    applyFilters() {
        this.filteredAlerts = this.alerts.filter(alert => {
            let match = true;

            if (this.filters.type) {
                if (this.filters.type === 'system') {
                    const systemTypes = ['proveedor_agregado','proveedor_eliminado','usuario_agregado','usuario_eliminado','accion_sistema'];
                    match = match && systemTypes.includes(alert.alert_type);
                } else {
                    match = match && alert.alert_type === this.filters.type;
                }
            }

            if (this.filters.priority) {
                match = match && alert.priority === this.filters.priority;
            }

            if (this.filters.status === 'unread') {
                match = match && !alert.is_read;
            } else if (this.filters.status === 'read') {
                match = match && alert.is_read;
            }

            return match;
        });

        this.renderAlerts();
    }

    async markAsRead(alertId) {
        try {
            await apiClient.markAlertAsRead(alertId);
            
            // Update local state
            const alert = this.alerts.find(a => a.id === alertId);
            if (alert) {
                alert.is_read = true;
            }
            
            this.applyFilters();
            this.renderStats({ unread: this.countUnread() });
            
        } catch (error) {
            console.error('Error marking alert as read:', error);
            showAlert('Error al marcar la alerta como leída', 'danger');
        }
    }

    async markAsUnread(alertId) {
        try {
            await apiClient.markAlertAsUnread(alertId);

            // Update local state
            const alert = this.alerts.find(a => a.id === alertId);
            if (alert) {
                alert.is_read = false;
                alert.read_at = null;
            }

            this.applyFilters();
            this.renderStats({ unread: this.countUnread() });

        } catch (error) {
            console.error('Error marking alert as unread:', error);
            showAlert('Error al marcar la alerta como no leída', 'danger');
        }
    }

    async markAllAsRead() {
        const unreadAlerts = this.alerts.filter(a => !a.is_read);
        
        if (unreadAlerts.length === 0) {
            showAlert('No hay alertas sin leer', 'info');
            return;
        }

        if (!confirm(`¿Marcar ${unreadAlerts.length} alertas como leídas?`)) {
            return;
        }

        try {
            await apiClient.markAllAlertsAsRead();
            
            // Update local state
            this.alerts.forEach(alert => {
                alert.is_read = true;
            });
            
            showAlert('Todas las alertas marcadas como leídas', 'success');
            this.applyFilters();
            this.renderStats({ unread: 0 });
            
        } catch (error) {
            console.error('Error marking all as read:', error);
            showAlert('Error al marcar todas como leídas', 'danger');
        }
    }

    async clearReadAlerts() {
        const readAlerts = this.alerts.filter(a => a.is_read);
        
        if (readAlerts.length === 0) {
            showAlert('No hay alertas leídas para eliminar', 'info');
            return;
        }

        if (!confirm(`¿Eliminar ${readAlerts.length} alertas leídas?`)) {
            return;
        }

        try {
            await apiClient.clearReadAlerts();
            
            // Update local state
            this.alerts = this.alerts.filter(a => !a.is_read);
            
            showAlert('Alertas leídas eliminadas exitosamente', 'success');
            this.applyFilters();
            await this.loadStats();
            
        } catch (error) {
            console.error('Error clearing read alerts:', error);
            showAlert('Error al eliminar alertas leídas', 'danger');
        }
    }

    async deleteAlert(alertId) {
        if (!confirm('¿Está seguro que desea eliminar esta alerta?')) {
            return;
        }

        try {
            await apiClient.deleteAlert(alertId);
            
            // Remove from local state
            this.alerts = this.alerts.filter(a => a.id !== alertId);
            
            showAlert('Alerta eliminada exitosamente', 'success');
            this.applyFilters();
            await this.loadStats();
            
        } catch (error) {
            console.error('Error deleting alert:', error);
            showAlert('Error al eliminar la alerta', 'danger');
        }
    }

    startAutoRefresh() {
        // Refresh alerts every 30 seconds
        setInterval(() => {
            this.loadAlerts();
        }, 30000);
    }
}

const alertsManager = new AlertsManager();

document.addEventListener('DOMContentLoaded', () => {
    alertsManager.init();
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
