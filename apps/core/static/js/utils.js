// ========================================
// BioFresco ERP - Utility Functions
// ========================================

// Show loading spinner
function showLoading(button) {
    if (!button) return;
    button.disabled = true;
    const originalText = button.textContent;
    button.dataset.originalText = originalText;
    button.innerHTML = '<span class="loading-spinner"></span> Cargando...';
}

// Hide loading spinner
function hideLoading(button) {
    if (!button) return;
    button.disabled = false;
    const originalText = button.dataset.originalText || 'Enviar';
    button.textContent = originalText;
}

// Show alert message
function showAlert(message, type = 'success', duration = 3000) {
    const alertContainer = document.getElementById('alert-container');
    
    if (!alertContainer) {
        const container = document.createElement('div');
        container.id = 'alert-container';
        container.style.cssText = 'position: fixed; top: 20px; right: 20px; z-index: 9999; max-width: 400px;';
        document.body.appendChild(container);
    }

    const alert = document.createElement('div');
    alert.className = `alert alert-${type}`;
    alert.innerHTML = `
        <i class="icon">ℹ️</i>
        <span>${message}</span>
    `;

    document.getElementById('alert-container').appendChild(alert);

    setTimeout(() => {
        alert.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => alert.remove(), 300);
    }, duration);
}

// Format date
function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('es-CL', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    });
}

// Format datetime
function formatDateTime(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleString('es-CL', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// Format currency
function formatCurrency(amount) {
    return new Intl.NumberFormat('es-CL', {
        style: 'currency',
        currency: 'CLP'
    }).format(amount);
}

// Format number
function formatNumber(number) {
    return new Intl.NumberFormat('es-CL').format(number);
}

// Format stock as integer string (rounds to nearest integer)
function formatStock(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return value;
    return String(Math.round(n));
}

// Debounce function
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Show modal
function showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('show');
    }
}

// Hide modal
function hideModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('show');
    }
}

// Confirm action
// Confirm action (uses custom modal)
function _createConfirmModalIfNeeded() {
    if (document.getElementById('confirm-modal')) return;

    const modal = document.createElement('div');
    modal.id = 'confirm-modal';
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="modal-content">
            <div class="modal-header">
                <h3 class="modal-title">Confirmar acción</h3>
                <button class="modal-close" id="confirm-modal-close">×</button>
            </div>
            <div class="modal-body">
                <p id="confirm-modal-message"></p>
            </div>
            <div class="modal-footer">
                <button class="btn btn-secondary" id="confirm-cancel-btn">Cancelar</button>
                <button class="btn btn-danger" id="confirm-ok-btn">Eliminar</button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    // Close handlers
    document.getElementById('confirm-modal-close').addEventListener('click', () => hideModal('confirm-modal'));
    document.getElementById('confirm-cancel-btn').addEventListener('click', () => hideModal('confirm-modal'));
    document.getElementById('confirm-modal').addEventListener('click', (e) => {
        if (e.target && e.target.id === 'confirm-modal') hideModal('confirm-modal');
    });
}

function confirmAction(message, onConfirm, onCancel = null) {
    _createConfirmModalIfNeeded();
    const modal = document.getElementById('confirm-modal');
    const msgEl = document.getElementById('confirm-modal-message');
    const okBtn = document.getElementById('confirm-ok-btn');
    const cancelBtn = document.getElementById('confirm-cancel-btn');

    if (!modal || !msgEl || !okBtn || !cancelBtn) {
        // fallback to native confirm
        if (confirm(message)) onConfirm(); else if (onCancel) onCancel();
        return;
    }

    msgEl.textContent = message;

    const cleanup = () => {
        okBtn.replaceWith(okBtn.cloneNode(true));
        cancelBtn.replaceWith(cancelBtn.cloneNode(true));
        hideModal('confirm-modal');
    };

    okBtn.addEventListener('click', async function handleOk(e) {
        cleanup();
        try { await onConfirm(); } catch (err) { console.error('confirmAction onConfirm error:', err); }
    });

    cancelBtn.addEventListener('click', function handleCancel(e) {
        cleanup();
        if (onCancel) onCancel();
    });

    showModal('confirm-modal');
}

// Refresh notification badge: hide when zero, show count when >0
async function refreshNotificationBadge() {
    const badges = document.querySelectorAll('.notification-badge');
    if (!badges || badges.length === 0) return;

    try {
        // quick initial hide for badges that contain '0' in the template
        badges.forEach(b => {
            if ((b.textContent || '').toString().trim() === '0') {
                b.style.display = 'none';
            }
        });

        const resp = await apiClient.getUnreadAlertsCount();
        const count = (resp && typeof resp.unread_count !== 'undefined') ? parseInt(resp.unread_count, 10) : 0;

        badges.forEach(b => {
            if (count > 0) {
                b.textContent = String(count);
                b.style.display = 'flex';
            } else {
                b.style.display = 'none';
            }
        });
    } catch (err) {
        console.error('Error fetching unread alerts count:', err);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    // Initial load and periodic refresh
    refreshNotificationBadge();
    setInterval(refreshNotificationBadge, 60000); // every 60s
});

// Toggle sidebar
function toggleSidebar() {
    const sidebar = document.querySelector('.sidebar');
    if (sidebar) {
        sidebar.classList.toggle('show');
    }
}

// Validate form
function validateForm(formElement) {
    const inputs = formElement.querySelectorAll('[required]');
    let isValid = true;

    inputs.forEach(input => {
        if (!input.value.trim()) {
            input.classList.add('error');
            isValid = false;
        } else {
            input.classList.remove('error');
        }
    });

    return isValid;
}

// Clear form
function clearForm(formElement) {
    const inputs = formElement.querySelectorAll('input, select, textarea');
    inputs.forEach(input => {
        if (input.type === 'checkbox' || input.type === 'radio') {
            input.checked = false;
        } else {
            input.value = '';
        }
        input.classList.remove('error');
    });
}

// Export data to CSV
function exportToCSV(data, filename = 'export.csv') {
    if (!data || !data.length) {
        showAlert('No hay datos para exportar', 'warning');
        return;
    }

    const headers = Object.keys(data[0]);
    const csvContent = [
        headers.join(','),
        ...data.map(row => headers.map(header => {
            const value = row[header] || '';
            return `"${value.toString().replace(/"/g, '""')}"`;
        }).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = filename;
    link.click();
}

// Print page
function printPage() {
    window.print();
}

// Calculate days until date
function daysUntil(dateString) {
    const date = new Date(dateString);
    const today = new Date();
    const diffTime = date - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
}

// Get expiry status
function getExpiryStatus(expiryDate) {
    const days = daysUntil(expiryDate);
    
    if (days < 0) {
        return { status: 'expired', class: 'danger', label: 'Vencido' };
    } else if (days <= 2) {
        return { status: 'critical', class: 'danger', label: 'Crítico' };
    } else if (days <= 7) {
        return { status: 'warning', class: 'warning', label: 'Alerta' };
    } else {
        return { status: 'normal', class: 'success', label: 'Normal' };
    }
}

// Search filter for tables
function filterTable(searchTerm, tableId) {
    const table = document.getElementById(tableId);
    if (!table) return;

    const rows = table.querySelectorAll('tbody tr');
    const term = searchTerm.toLowerCase();

    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(term) ? '' : 'none';
    });
}

// Sort table
function sortTable(tableId, columnIndex, ascending = true) {
    const table = document.getElementById(tableId);
    if (!table) return;

    const tbody = table.querySelector('tbody');
    const rows = Array.from(tbody.querySelectorAll('tr'));

    rows.sort((a, b) => {
        const aText = a.cells[columnIndex].textContent.trim();
        const bText = b.cells[columnIndex].textContent.trim();

        if (!isNaN(aText) && !isNaN(bText)) {
            return ascending ? aText - bText : bText - aText;
        }

        return ascending 
            ? aText.localeCompare(bText)
            : bText.localeCompare(aText);
    });

    rows.forEach(row => tbody.appendChild(row));
}

// Pagination
class Paginator {
    constructor(items, itemsPerPage = 10) {
        this.items = items;
        this.itemsPerPage = itemsPerPage;
        this.currentPage = 1;
    }

    getTotalPages() {
        return Math.ceil(this.items.length / this.itemsPerPage);
    }

    getCurrentPage() {
        return this.currentPage;
    }

    setCurrentPage(page) {
        const totalPages = this.getTotalPages();
        if (page < 1) {
            this.currentPage = 1;
        } else if (page > totalPages) {
            this.currentPage = totalPages;
        } else {
            this.currentPage = page;
        }
    }

    getPageItems() {
        const start = (this.currentPage - 1) * this.itemsPerPage;
        const end = start + this.itemsPerPage;
        return this.items.slice(start, end);
    }

    nextPage() {
        if (this.currentPage < this.getTotalPages()) {
            this.currentPage++;
        }
        return this.getPageItems();
    }

    prevPage() {
        if (this.currentPage > 1) {
            this.currentPage--;
        }
        return this.getPageItems();
    }
}

// Local storage helpers
const storage = {
    set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (e) {
            console.error('Failed to save to localStorage:', e);
        }
    },

    get(key) {
        try {
            const item = localStorage.getItem(key);
            return item ? JSON.parse(item) : null;
        } catch (e) {
            console.error('Failed to get from localStorage:', e);
            return null;
        }
    },

    remove(key) {
        try {
            localStorage.removeItem(key);
        } catch (e) {
            console.error('Failed to remove from localStorage:', e);
        }
    },

    clear() {
        try {
            localStorage.clear();
        } catch (e) {
            console.error('Failed to clear localStorage:', e);
        }
    }
};

// Form validation helpers
const validators = {
    email(value) {
        const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return regex.test(value);
    },

    phone(value) {
        const regex = /^[\d\s\-\+\(\)]+$/;
        return regex.test(value) && value.replace(/\D/g, '').length >= 8;
    },

    minLength(value, length) {
        return value.length >= length;
    },

    maxLength(value, length) {
        return value.length <= length;
    },

    number(value) {
        return !isNaN(value) && value !== '';
    },

    positive(value) {
        return !isNaN(value) && parseFloat(value) > 0;
    },

    required(value) {
        return value !== null && value !== undefined && value.toString().trim() !== '';
    }
};

// ========================================
// Render Sidebar for all pages
// ========================================
function renderCommonSidebar(activeModule = '') {
    const sidebar = document.getElementById('sidebar');
    if (!sidebar) return;

    const currentUser = authManager.getCurrentUser();
    const role = authManager.getUserRole();
    const initials = authManager.getUserInitials();

    // Get menu items based on role
    const menuItems = getMenuItemsForRole(role);

    const menuHTML = menuItems.map(section => `
        <div class="menu-section">
            <div class="menu-section-title">${section.title}</div>
            ${section.items.map(item => `
                <a href="${item.url}" class="menu-item ${item.module === activeModule ? 'active' : ''}" data-module="${item.module}">
                    <i>${item.icon}</i>
                    <span>${item.label}</span>
                </a>
            `).join('')}
        </div>
    `).join('');

    sidebar.innerHTML = `
        <div class="sidebar-header">
            <div class="sidebar-logo">🌱</div>
            <div class="sidebar-brand">
                <h1>BioFresco</h1>
                <p>Sistema ERP</p>
            </div>
        </div>
        <div class="sidebar-menu">
            ${menuHTML}
        </div>
        <div class="sidebar-footer" id="sidebar-footer">
            <div class="user-info">
                <div class="user-avatar">${initials}</div>
                <div class="user-details">
                    <h4>${currentUser.first_name || currentUser.username}</h4>
                    <p>${authManager.getRoleDisplayName(role)}</p>
                </div>
            </div>
            <button class="btn-logout" id="logout-btn">Cerrar Sesión</button>
        </div>
    `;
}

function getMenuItemsForRole(role) {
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
                    { label: 'Categorías', icon: '🏷️', url: '/categories.html', module: 'categories' },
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

    return roleMenus[role] || commonItems;
}

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        showLoading,
        hideLoading,
        showAlert,
        formatDate,
        formatDateTime,
        formatCurrency,
        formatNumber,
        debounce,
        showModal,
        hideModal,
        confirmAction,
        toggleSidebar,
        validateForm,
        clearForm,
        exportToCSV,
        printPage,
        daysUntil,
        getExpiryStatus,
        filterTable,
        sortTable,
        Paginator,
        storage,
        validators,
        renderCommonSidebar,
        getMenuItemsForRole
        , formatStock
    };
}
