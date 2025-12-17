// ========================================
// BioFresco ERP - Reports Management
// ========================================

class ReportsManager {
    constructor() {
        this.recentReports = [];
        this.selectedReportType = null;
    }

    async init() {
        if (!authManager.isAuthenticated()) {
            window.location.href = '/';
            return;
        }

        if (!authManager.canAccessReports()) {
            showAlert('No tienes permisos para acceder a esta sección', 'danger');
            setTimeout(() => window.location.href = '/dashboard.html', 2000);
            return;
        }

        this.renderSidebar();
        await this.loadRecentReports();
        this.setupEventListeners();
    }

    renderSidebar() {
        renderCommonSidebar('reports');
    }

    async loadRecentReports() {
        showLoading();
        try {
            const response = await apiClient.getReports();
            this.recentReports = response.results || response || [];
            this.renderRecentReports();
        } catch (error) {
            console.error('Error loading recent reports:', error);
            const tbody = document.getElementById('reports-table-body');
            if (tbody) tbody.innerHTML = `<tr><td colspan="5" class="text-center">Error al cargar reportes recientes</td></tr>`;
        } finally {
            hideLoading();
        }
    }

    renderRecentReports() {
        const tbody = document.getElementById('reports-table-body');

        if (!tbody) return;

        if (!this.recentReports || this.recentReports.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="text-center">No hay reportes generados recientemente</td></tr>`;
            return;
        }

        tbody.innerHTML = this.recentReports.map(report => {
            // Determine file URL from possible fields returned by the API
            const fileUrl = report.file_url || report.file || report.generated_file || '';

            // Generation date
            const genDate = report.generated_at || report.created_at || report.generated_at || null;
            const genDateText = genDate ? formatDateTime(genDate) : (report.generated_at ? formatDateTime(report.generated_at) : '-');

            // Period: try multiple places (top-level, parameters JSON)
            let start = report.start_date || report.parameters?.start_date || report.parameters?.startDate || null;
            let end = report.end_date || report.parameters?.end_date || report.parameters?.endDate || null;
            let period = '-';
            if (start && end) {
                period = `${start} - ${end}`;
            } else if (report.period) {
                period = report.period;
            } else if (report.parameters && (report.parameters.period || report.parameters.range)) {
                period = report.parameters.period || report.parameters.range;
            }

            const generatedBy = report.generated_by_name || report.user_name || report.creator || '-';

            return `
            <tr>
                <td>${genDateText}</td>
                <td>${this.getReportTypeName(report.report_type || report.type)}</td>
                <td>${period}</td>
                <td>${generatedBy}</td>
                <td>
                    <div class="action-buttons">
                        ${fileUrl ? `
                            <button class="btn-action btn-primary" onclick="reportsManager.downloadReportWithMeta('${fileUrl}', '${report.format || ''}', '${(report.name || '').replace(/'/g,"\\'") }')" title="Descargar">📥</button>
                        ` : ''}
                        <button class="btn-action btn-delete" onclick="reportsManager.deleteReport(${report.id})" title="Eliminar">🗑️</button>
                    </div>
                </td>
            </tr>`;
        }).join('');
    }

    getReportTypeName(type) {
        const names = {
            'inventory': 'Reporte de Inventario',
            'sales': 'Reporte de Ventas',
            'suppliers': 'Reporte de Proveedores',
            'quality': 'Reporte de Calidad',
            'ultra_fast': 'Reporte Ultra-Rápidos',
            'general': 'Reporte General'
        };
        return names[type] || type;
    }

    setupEventListeners() {
        // Modal close buttons (template uses report-modal / report-form ids)
        const closeModalBtn = document.getElementById('close-modal');
        if (closeModalBtn) closeModalBtn.addEventListener('click', () => this.closeGenerateModal());

        const cancelBtn = document.getElementById('cancel-btn');
        if (cancelBtn) cancelBtn.addEventListener('click', () => this.closeGenerateModal());

        const reportModal = document.getElementById('report-modal');
        if (reportModal) reportModal.addEventListener('click', (e) => { if (e.target.id === 'report-modal') this.closeGenerateModal(); });

        const reportForm = document.getElementById('report-form');
        if (reportForm) reportForm.addEventListener('submit', (e) => { e.preventDefault(); this.generateReport(); });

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

    openGenerateModal(reportType) {
        this.selectedReportType = reportType;
        document.getElementById('report-type-name').textContent = this.getReportTypeName(reportType);
        const rt = document.getElementById('report-type'); if (rt) rt.value = reportType;

        // Set default dates (last month)
        const today = new Date();
        const lastMonth = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate());

        const sd = document.getElementById('start_date'); if (sd) sd.value = lastMonth.toISOString().split('T')[0];
        const ed = document.getElementById('end_date'); if (ed) ed.value = today.toISOString().split('T')[0];

        showModal('report-modal');
    }

    // Backwards-compatible alias used in templates
    openReportGenerator(reportType) {
        this.openGenerateModal(reportType);
    }

    closeGenerateModal() {
        hideModal('report-modal');
        this.selectedReportType = null;
    }

    async generateReport() {
        const form = document.getElementById('report-form');

        if (!validateForm(form)) {
            showAlert('Por favor complete todos los campos requeridos', 'warning');
            return;
        }

        const reportData = {
            start_date: document.getElementById('start_date').value,
            end_date: document.getElementById('end_date').value,
            format: document.getElementById('format').value,
            include_charts: document.getElementById('include_charts').checked
        };

        // Validate dates
        if (new Date(reportData.start_date) > new Date(reportData.end_date)) {
            showAlert('La fecha de inicio no puede ser mayor a la fecha de fin', 'warning');
            return;
        }

        const generateBtn = document.getElementById('generate-report-btn');
        showLoading(generateBtn);

        try {
            const reportType = document.getElementById('report-type').value;

            // Ensure backend expects the 'report_type' field in payload for action endpoints
            const reportTypeMapForPayload = {
                'inventory': 'inventario',
                'inventario': 'inventario',
                'sales': 'operativo',
                'quality': 'calidad',
                'suppliers': 'proveedores',
                'ultra_fast': 'ultra_rapidos',
                'general': 'operativo'
            };

            reportData.report_type = reportTypeMapForPayload[reportType] || reportType;

            const response = await apiClient.generateReport(reportType, reportData);
            
            showAlert('Reporte generado exitosamente', 'success');
            this.closeGenerateModal();
            
            // If report is ready immediately, download it
            if (response.file_url) {
                setTimeout(() => { this.downloadReport(response.file_url); }, 500);
            } else {
                showAlert('El reporte se está generando. Recibirá una notificación cuando esté listo.', 'info');
            }
            
            await this.loadRecentReports();

        } catch (error) {
            console.error('Error generating report:', error);
            showAlert(error.message || 'Error al generar el reporte', 'danger');
        } finally {
            hideLoading(generateBtn);
        }
    }

    downloadReport(fileUrl) {
        // Create a temporary link and trigger download
        const link = document.createElement('a');
        link.href = fileUrl;
        link.download = fileUrl.split('/').pop();
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showAlert('Descargando reporte...', 'success');
    }

    downloadReportWithMeta(fileUrl, format, name) {
        // Build absolute URL if needed
        let url = fileUrl || '';
        if (!url) {
            showAlert('Archivo no disponible para descarga', 'warning');
            return;
        }

        if (!url.startsWith('http')) {
            // Try to construct full URL assuming MEDIA served at /media/
            if (url.startsWith('/')) {
                url = window.location.origin + url;
            } else if (url.startsWith('media/') || url.startsWith('reports/')) {
                url = window.location.origin + '/media/' + url.replace(/^\//, '');
            } else {
                url = window.location.origin + '/' + url;
            }
        }

        // Determine filename and ensure extension matches format when possible
        let filename = name || url.split('/').pop() || 'reporte';
        const extMap = { pdf: 'pdf', excel: 'xlsx', csv: 'csv' };
        const ext = (format && extMap[format]) ? extMap[format] : null;
        if (ext && !filename.toLowerCase().endsWith('.' + ext)) {
            filename = filename.replace(/\.[^.]+$/, '') + '.' + ext;
        }

        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        showAlert('Descargando reporte...', 'success');
    }

    async deleteReport(reportId) {
        const doDelete = async () => {
            try {
                await apiClient.delete(`/reports/${reportId}/`);
                showAlert('Reporte eliminado exitosamente', 'success');
                await this.loadRecentReports();
            } catch (error) {
                console.error('Error deleting report:', error);
                showAlert(error.message || 'Error al eliminar el reporte', 'danger');
            }
        };

        confirmAction('¿Confirma que desea eliminar este reporte? Esta acción no se puede deshacer.', doDelete);
    }

    // Quick report generation methods
    async generateInventoryReport() {
        this.openGenerateModal('inventory');
    }

    async generateSalesReport() {
        this.openGenerateModal('sales');
    }

    async generateSuppliersReport() {
        this.openGenerateModal('suppliers');
    }

    async generateQualityReport() {
        this.openGenerateModal('quality');
    }

    async generateUltraFastReport() {
        this.openGenerateModal('ultra_fast');
    }

    async generateGeneralReport() {
        this.openGenerateModal('general');
    }
}

const reportsManager = new ReportsManager();

document.addEventListener('DOMContentLoaded', () => {
    reportsManager.init();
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
