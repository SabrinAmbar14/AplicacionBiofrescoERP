// ========================================
// BioFresco ERP - Quality Control Management
// ========================================

class QualityManager {
    constructor() {
        this.inspections = [];
        this.products = [];
        this.editingInspectionId = null;
        this.viewingInspection = null;
    }

    async init() {
        if (!authManager.isAuthenticated()) {
            window.location.href = '/';
            return;
        }

        if (!authManager.canAccessQuality()) {
            showAlert('No tienes permisos para acceder a esta sección', 'danger');
            setTimeout(() => window.location.href = '/dashboard.html', 2000);
            return;
        }

        this.renderSidebar();
        await this.loadData();
        this.setupEventListeners();
    }

    renderSidebar() {
        renderCommonSidebar('quality');
    }

    async loadData() {
        showLoading();
        try {
            // Load inspections first, then products, then compute stats to avoid race conditions
            await this.loadInspections();
            await this.loadProducts();
            await this.loadStats();
        } catch (error) {
            console.error('Error loading data:', error);
            showAlert('Error al cargar los datos', 'danger');
        } finally {
            hideLoading();
        }
    }

    async loadInspections() {
        try {
            const response = await apiClient.get('/quality/');
            this.inspections = response.results || response || [];
            this.renderInspectionsTable();
        } catch (error) {
            console.error('Error loading inspections:', error);
            const tbody = document.getElementById('inspections-table-body');
            if (tbody) tbody.innerHTML = `<tr><td colspan="6" class="text-center">Error al cargar inspecciones</td></tr>`;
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

    async loadStats() {
        try {
            // Compute stats from loaded inspections using backend 'result' values
            const inspections = this.inspections || [];
            const stats = {
                pending: inspections.filter(i => i.result === 'condicional').length,
                approved: inspections.filter(i => i.result === 'conforme').length,
                rejected: inspections.filter(i => i.result === 'no_conforme').length,
                total: inspections.length
            };
            this.renderStats(stats);
        } catch (error) {
            console.error('Error loading stats:', error);
        }
    }

    renderStats(stats) {
        document.getElementById('pending-count').textContent = stats.pending || 0;
        document.getElementById('approved-count').textContent = stats.approved || 0;
        document.getElementById('rejected-count').textContent = stats.rejected || 0;
        document.getElementById('total-inspections').textContent = stats.total || 0;
    }

    renderProductOptions() {
        const select = document.getElementById('product');
        if (!select) return;

        const options = this.products.map(product => 
            `<option value="${product.id}">${product.name}</option>`
        ).join('');

        select.innerHTML = `<option value="">Seleccione un producto</option>${options}`;
    }

    renderInspectionsTable() {
        const tbody = document.getElementById('inspections-table-body');

        if (!this.inspections || this.inspections.length === 0) {
            tbody.innerHTML = `
                <tr><td colspan="6" class="text-center">No hay inspecciones registradas</td></tr>
            `;
            return;
        }
        tbody.innerHTML = this.inspections.map(inspection => `
            <tr>
                <td>${formatDate(inspection.inspection_date)}</td>
                <td><strong>${inspection.product_name || '-'}</strong></td>
                <td><small class="text-muted">${inspection.inspector_name || '-'}</small></td>
                <td>
                    <span class="badge badge-${this.getStatusClass(inspection.result)}">${this.getStatusName(inspection.result)}</span>
                </td>
                <td>
                    <div class="score-badge">${this.calculateTotalScore(inspection)}/20</div>
                </td>
                <td>
                    <div class="action-buttons">
                        <button class="btn-action btn-info" onclick="qualityManager.viewInspection(${inspection.id})" title="Ver detalles">👁️</button>
                        ${authManager.canEdit() && inspection.result === 'condicional' ? `<button class="btn-action btn-edit" onclick="qualityManager.editInspection(${inspection.id})" title="Editar">✏️</button>` : ''}
                        ${authManager.canDelete() ? `<button class="btn-action btn-delete" onclick="qualityManager.deleteInspection(${inspection.id})" title="Eliminar">🗑️</button>` : ''}
                    </div>
                </td>
            </tr>
        `).join('');
    }

    calculateTotalScore(inspection) {
        const scores = [
            inspection.appearance_score || 0,
            inspection.color_score || 0,
            inspection.texture_score || 0,
            inspection.smell_score || 0
        ];
        return scores.reduce((sum, score) => sum + score, 0);
    }

    getStatusClass(status) {
        const classes = {
            'condicional': 'info',
            'conforme': 'success',
            'no_conforme': 'danger'
        };
        return classes[status] || 'secondary';
    }

    getStatusName(status) {
        const names = {
            'condicional': 'Condicional',
            'conforme': 'Conforme',
            'no_conforme': 'No Conforme'
        };
        return names[status] || status;
    }

    setupEventListeners() {
        const addBtn = document.getElementById('add-inspection-btn');
        if (addBtn) addBtn.addEventListener('click', () => this.openInspectionModal());

        document.getElementById('close-modal').addEventListener('click', () => {
            this.closeInspectionModal();
        });

        document.getElementById('cancel-btn').addEventListener('click', () => {
            this.closeInspectionModal();
        });

        const inspectionModal = document.getElementById('inspection-modal');
        if (inspectionModal) inspectionModal.addEventListener('click', (e) => {
            if (e.target.id === 'inspection-modal') this.closeInspectionModal();
        });

        const inspectionForm = document.getElementById('inspection-form');
        if (inspectionForm) inspectionForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveInspection();
        });

        // Score selects
        ['appearance', 'color', 'texture', 'smell'].forEach(criterion => {
            const select = document.getElementById(`${criterion}_score`);
            if (select) {
                // no-op: values are read from selects when saving/opening
            }
        });

        // View details modal
        const closeViewBtn = document.getElementById('close-view-modal');
        if (closeViewBtn) closeViewBtn.addEventListener('click', () => this.closeViewModal());

        const closeDetailsFooterBtn = document.getElementById('close-details-btn');
        if (closeDetailsFooterBtn) closeDetailsFooterBtn.addEventListener('click', () => this.closeViewModal());

        const viewModal = document.getElementById('view-modal');
        if (viewModal) viewModal.addEventListener('click', (e) => { if (e.target.id === 'view-modal') this.closeViewModal(); });

        const searchInput = document.getElementById('search-inspections');
        if (searchInput) searchInput.addEventListener('input', debounce((e) => this.filterInspections(e.target.value), 300));

        const filterStatus = document.getElementById('filter-status');
        if (filterStatus) filterStatus.addEventListener('change', () => this.applyFilters());

        const exportBtn = document.getElementById('export-btn');
        if (exportBtn) exportBtn.addEventListener('click', () => this.exportInspections());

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

    openInspectionModal(inspectionId = null) {
        this.editingInspectionId = inspectionId;
        const modal = document.getElementById('inspection-modal');
        const modalTitle = document.getElementById('modal-title');
        const form = document.getElementById('inspection-form');

        form.reset();
        form.querySelectorAll('.form-input').forEach(input => {
            input.classList.remove('error');
        });

        // Reset score selects (guard DOM access)
        ['appearance', 'color', 'texture', 'smell'].forEach(criterion => {
            const el = document.getElementById(`${criterion}_score`);
            if (el) el.value = 5;
        });

        if (inspectionId) {
            modalTitle.textContent = 'Editar Inspección';
            const inspection = this.inspections.find(i => i.id === inspectionId);
            if (inspection) {
                const idEl = document.getElementById('inspection-id'); if (idEl) idEl.value = inspection.id;
                const productEl = document.getElementById('product'); if (productEl) productEl.value = inspection.product;
                const dateEl = document.getElementById('inspection_date'); if (dateEl) dateEl.value = inspection.inspection_date?.split('T')[0] || '';

                // Set scores (selects)
                const appearanceEl = document.getElementById('appearance_score'); if (appearanceEl) appearanceEl.value = inspection.appearance_score || 5;
                const colorEl = document.getElementById('color_score'); if (colorEl) colorEl.value = inspection.color_score || 5;
                const textureEl = document.getElementById('texture_score'); if (textureEl) textureEl.value = inspection.texture_score || 5;
                const smellEl = document.getElementById('smell_score'); if (smellEl) smellEl.value = inspection.smell_score || 5;

                const obsEl = document.getElementById('observations'); if (obsEl) obsEl.value = inspection.observations || '';
            }
        } else {
            modalTitle.textContent = 'Nueva Inspección';
            const today = new Date().toISOString().split('T')[0];
            const dateEl = document.getElementById('inspection_date'); if (dateEl) dateEl.value = today;
        }

        showModal('inspection-modal');
    }

    closeInspectionModal() {
        hideModal('inspection-modal');
        this.editingInspectionId = null;
    }

    async saveInspection() {
        const form = document.getElementById('inspection-form');
        
        if (!validateForm(form)) {
            showAlert('Por favor complete todos los campos requeridos', 'warning');
            return;
        }

        const formData = new FormData();
        const productEl = document.getElementById('product'); if (productEl) formData.append('product', productEl.value);
        const dateEl2 = document.getElementById('inspection_date'); if (dateEl2) formData.append('inspection_date', dateEl2.value);
        const appearanceEl2 = document.getElementById('appearance_score');
        const colorEl2 = document.getElementById('color_score');
        const textureEl2 = document.getElementById('texture_score');
        const smellEl2 = document.getElementById('smell_score');

        // Build evaluation_criteria object and append
        const evaluationCriteria = {};
        if (appearanceEl2) evaluationCriteria.appearance = parseInt(appearanceEl2.value, 10);
        if (colorEl2) evaluationCriteria.color = parseInt(colorEl2.value, 10);
        if (textureEl2) evaluationCriteria.texture = parseInt(textureEl2.value, 10);
        if (smellEl2) evaluationCriteria.smell = parseInt(smellEl2.value, 10);

        formData.append('evaluation_criteria', JSON.stringify(evaluationCriteria));

        // Map frontend status select to backend field 'result'
        const statusEl = document.getElementById('status');
        if (statusEl) formData.append('result', statusEl.value);
        formData.append('observations', document.getElementById('observations').value.trim());

        // Add photos
        const photos = document.getElementById('photos').files;
        for (let i = 0; i < photos.length; i++) {
            formData.append('photos', photos[i]);
        }

        const saveBtn = document.getElementById('save-inspection-btn');
        showLoading(saveBtn);

        try {
            if (this.editingInspectionId) {
                await apiClient.put(`/quality/${this.editingInspectionId}/`, formData);
                showAlert('Inspección actualizada exitosamente', 'success');
            } else {
                await apiClient.post('/quality/', formData);
                showAlert('Inspección creada exitosamente', 'success');
            }

            this.closeInspectionModal();
            await this.loadData();

        } catch (error) {
            console.error('Error saving inspection:', error);
            showAlert(error.message || 'Error al guardar la inspección', 'danger');
        } finally {
            hideLoading(saveBtn);
        }
    }

    viewInspection(inspectionId) {
        const inspection = this.inspections.find(i => i.id === inspectionId);
        if (!inspection) return;

        this.viewingInspection = inspection;
        const detailsEl = document.getElementById('inspection-details');
        if (detailsEl) {
            const html = `
                <h4>${inspection.product_name || '-'}</h4>
                <p><strong>Fecha:</strong> ${formatDate(inspection.inspection_date)}</p>
                <p><strong>Inspector:</strong> ${inspection.inspector_name || '-'}</p>
                <p><strong>Estado:</strong> <span class="badge badge-${this.getStatusClass(inspection.result)}">${this.getStatusName(inspection.result)}</span></p>
                <p><strong>Calificación total:</strong> ${this.calculateTotalScore(inspection)}/20</p>
                <p><strong>Observaciones:</strong> ${inspection.observations || 'Sin observaciones'}</p>
                <div style="margin-top: 0.5rem;">
                    <strong>Detalles por criterio:</strong>
                    <ul>
                        <li>Apariencia: ${inspection.appearance_score || 0}/5</li>
                        <li>Color: ${inspection.color_score || 0}/5</li>
                        <li>Textura: ${inspection.texture_score || 0}/5</li>
                        <li>Olor: ${inspection.smell_score || 0}/5</li>
                    </ul>
                </div>
                <div style="margin-top: 0.5rem;">
                    <strong>Fotos:</strong>
                    <div>
                        ${(inspection.photos && inspection.photos.length > 0) ? inspection.photos.map(photo => `<img src="${photo}" alt="Foto" style="max-width:200px; margin:5px;">`).join('') : '<p class="text-muted">Sin fotos</p>'}
                    </div>
                </div>
            `;

            detailsEl.innerHTML = html;
            showModal('view-modal');
        }
    }

    closeViewModal() {
        hideModal('view-modal');
        this.viewingInspection = null;
    }

    editInspection(inspectionId) {
        if (!authManager.canEdit()) {
            showAlert('No tienes permisos para editar inspecciones', 'warning');
            return;
        }
        this.openInspectionModal(inspectionId);
    }

    async deleteInspection(inspectionId) {
        if (!authManager.canDelete()) {
            showAlert('No tienes permisos para eliminar inspecciones', 'warning');
            return;
        }

            const doDelete = async () => {
                try {
                    await apiClient.delete(`/quality/${inspectionId}/`);
                    showAlert('Inspección eliminada exitosamente', 'success');
                    await this.loadData();
                } catch (error) {
                    console.error('Error deleting inspection:', error);
                    showAlert(error.message || 'Error al eliminar la inspección', 'danger');
                }
            };

            confirmAction('¿Confirma que desea eliminar esta inspección? Esta acción no se puede deshacer.', doDelete);
    }

    filterInspections(searchTerm) {
        const term = searchTerm.toLowerCase();
        const rows = document.querySelectorAll('#inspections-table-body tr');

        rows.forEach(row => {
            const text = row.textContent.toLowerCase();
            row.style.display = text.includes(term) ? '' : 'none';
        });
    }

    applyFilters() {
        const status = document.getElementById('filter-status').value;
        const rows = document.querySelectorAll('#inspections-table-body tr');

        rows.forEach(row => {
            const cells = row.querySelectorAll('td');
            if (cells.length === 1) return;

            let showRow = true;

            if (status) {
                // Estado is in the 4th column (0-based index 3)
                const statusCell = cells[3].textContent.toLowerCase();
                showRow = showRow && statusCell.includes(this.getStatusName(status).toLowerCase());
            }

            row.style.display = showRow ? '' : 'none';
        });
    }

    exportInspections() {
        if (!this.inspections || this.inspections.length === 0) {
            showAlert('No hay inspecciones para exportar', 'warning');
            return;
        }

        const exportData = this.inspections.map(inspection => ({
            Fecha: formatDate(inspection.inspection_date),
            Producto: inspection.product_name || '',
            Lote: inspection.batch_number || '',
            'Puntaje Total': `${this.calculateTotalScore(inspection)}/20`,
            Estado: this.getStatusName(inspection.result),
            Inspector: inspection.inspector_name || ''
        }));

        exportToCSV(exportData, `inspecciones_calidad_${new Date().toISOString().split('T')[0]}.csv`);
        showAlert('Inspecciones exportadas exitosamente', 'success');
    }
}

const qualityManager = new QualityManager();

document.addEventListener('DOMContentLoaded', () => {
    qualityManager.init();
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
