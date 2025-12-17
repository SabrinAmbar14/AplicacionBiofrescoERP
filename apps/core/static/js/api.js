// ========================================
// BioFresco ERP - API Client
// ========================================

const API_BASE_URL = 'http://127.0.0.1:8000/api';

class APIClient {
    constructor() {
        this.baseURL = API_BASE_URL;
        this.token = localStorage.getItem('access_token');
    }

    // Set authentication token
    setToken(token) {
        this.token = token;
        localStorage.setItem('access_token', token);
    }

    // Get authentication token
    getToken() {
        return this.token || localStorage.getItem('access_token');
    }

    // Remove authentication token
    clearToken() {
        console.log('🔑 Clearing tokens from localStorage...');
        this.token = null;
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user_data');
        console.log('✅ Tokens removed. LocalStorage keys remaining:', Object.keys(localStorage).length);
    }

    // Generic request method
    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const token = this.getToken();
        const config = { ...options };

        // If body is FormData, let the browser set Content-Type (multipart/form-data)
        const isFormData = config.body && (config.body instanceof FormData);

        const headers = {
            ...options.headers,
        };

        if (!isFormData) {
            // default to JSON when not sending FormData
            headers['Content-Type'] = 'application/json';
        }

        if (token) headers['Authorization'] = `Bearer ${token}`;

        config.headers = headers;

        try {
            const response = await fetch(url, config);
            
            // Handle 401 Unauthorized - token expired
            if (response.status === 401) {
                this.clearToken();
                window.location.href = '/';
                throw new Error('Session expired. Please login again.');
            }

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                const message = data.detail || data.message || JSON.stringify(data) || 'Request failed';
                const err = new Error(message);
                err.status = response.status;
                err.data = data;
                throw err;
            }

            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }

    // GET request
    async get(endpoint) {
        return this.request(endpoint, { method: 'GET' });
    }

    // POST request
    async post(endpoint, data) {
        const isFormData = data && (data instanceof FormData);
        return this.request(endpoint, {
            method: 'POST',
            body: isFormData ? data : JSON.stringify(data),
        });
    }

    // PUT request
    async put(endpoint, data) {
        const isFormData = data && (data instanceof FormData);
        return this.request(endpoint, {
            method: 'PUT',
            body: isFormData ? data : JSON.stringify(data),
        });
    }

    // PATCH request
    async patch(endpoint, data) {
        const isFormData = data && (data instanceof FormData);
        return this.request(endpoint, {
            method: 'PATCH',
            body: isFormData ? data : JSON.stringify(data),
        });
    }

    // DELETE request
    async delete(endpoint) {
        return this.request(endpoint, { method: 'DELETE' });
    }

    // Authentication APIs
    async login(username, password) {
        const response = await this.request('/token/', {
            method: 'POST',
            body: JSON.stringify({ username, password }),
        });

        if (response.access) {
            this.setToken(response.access);
            localStorage.setItem('refresh_token', response.refresh);
            localStorage.setItem('user_data', JSON.stringify(response.user));
        }

        return response;
    }

    async refreshToken() {
        const refreshToken = localStorage.getItem('refresh_token');
        if (!refreshToken) {
            throw new Error('No refresh token available');
        }

        const response = await this.request('/token/refresh/', {
            method: 'POST',
            body: JSON.stringify({ refresh: refreshToken }),
        });

        if (response.access) {
            this.setToken(response.access);
        }

        return response;
    }

    async getCurrentUser() {
        return this.get('/auth/me/');
    }

    // User APIs
    async getUsers() {
        return this.get('/auth/users/');
    }

    async getUser(id) {
        return this.get(`/auth/users/${id}/`);
    }

    async createUser(userData) {
        return this.post('/auth/users/', userData);
    }

    async updateUser(id, userData) {
        return this.patch(`/auth/users/${id}/`, userData);
    }

    async deleteUser(id) {
        return this.delete(`/auth/users/${id}/`);
    }

    // Products APIs
    async getProducts(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.get(`/products/?${queryString}`);
    }

    async getProduct(id) {
        return this.get(`/products/${id}/`);
    }

    async createProduct(productData) {
        return this.post('/products/', productData);
    }

    async updateProduct(id, productData) {
        return this.patch(`/products/${id}/`, productData);
    }

    async deleteProduct(id) {
        return this.delete(`/products/${id}/`);
    }

    async getCategories() {
        return this.get('/products/categories/');
    }

    async createCategory(categoryData) {
        return this.post('/products/categories/', categoryData);
    }

    async getInventoryMovements(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        // The InventoryMovementViewSet is registered at /api/inventory/ (list endpoint)
        return this.get(`/inventory/?${queryString}`);
    }

    // Inventory APIs
    async getInventory(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.get(`/inventory/?${queryString}`);
    }

    async createInventoryMovement(movementData) {
        return this.post('/inventory/', movementData);
    }

    async getStockAlerts() {
        // ViewSet action is defined as `low_stock_alerts`
        return this.get('/inventory/low_stock_alerts/');
    }

    async getInventoryStats(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        // There's no dedicated `stats` action; use the list/summary endpoints if needed.
        // For now, call the `summary` action which exists on the InventoryMovementViewSet.
        return this.get(`/inventory/summary/?${queryString}`);
    }

    // Suppliers APIs
    async getSuppliers(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.get(`/suppliers/?${queryString}`);
    }

    async getSupplier(id) {
        return this.get(`/suppliers/${id}/`);
    }

    async createSupplier(supplierData) {
        return this.post('/suppliers/', supplierData);
    }

    async updateSupplier(id, supplierData) {
        return this.patch(`/suppliers/${id}/`, supplierData);
    }

    async deleteSupplier(id) {
        return this.delete(`/suppliers/${id}/`);
    }

    async rateSupplier(id, rating, comment) {
        return this.post(`/suppliers/${id}/rate/`, { rating, comment });
    }

    // Quality APIs
    async getQualityInspections(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.get(`/quality/?${queryString}`);
    }

    async createQualityInspection(inspectionData) {
        return this.post('/quality/', inspectionData);
    }

    // Ultra Fast Products APIs
    async getUltraFastProducts(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.get(`/ultra-fast/?${queryString}`);
    }

    async createUltraFastProduct(productData) {
        return this.post('/ultra-fast/', productData);
    }

    // Alerts APIs
    async getAlerts(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.get(`/alerts/?${queryString}`);
    }

    async getUnreadAlertsCount() {
        return this.get('/alerts/unread_count/');
    }

    async markAlertAsRead(id) {
        return this.patch(`/alerts/${id}/`, { is_read: true });
    }

    async markAlertAsUnread(id) {
        return this.post(`/alerts/${id}/mark_as_unread/`);
    }

    async deleteAlert(id) {
        return this.delete(`/alerts/${id}/`);
    }

    async markAllAlertsAsRead() {
        return this.post('/alerts/mark_all_as_read/');
    }

    async clearReadAlerts() {
        return this.post('/alerts/clear_read/');
    }

    // Reports APIs
    async getReports(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.get(`/reports/?${queryString}`);
    }

    async createReport(reportData) {
        return this.post('/reports/', reportData);
    }

    async generateReport(reportType, params = {}) {
        // Map frontend report types to backend action endpoints or model choices
        const actionMap = {
            'inventory': 'generate_inventory_report',
            'inventario': 'generate_inventory_report',
            'suppliers': 'generate_supplier_report',
            'proveedores': 'generate_supplier_report'
        };

        const backendAction = actionMap[reportType];

        if (backendAction) {
            // Call the specific action URL: /reports/{action}/
            return this.post(`/reports/${backendAction}/`, params);
        }

        // Fallback: create a Report object which the backend can process asynchronously
        const reportTypeMap = {
            'sales': 'operativo',
            'quality': 'calidad',
            'ultra_fast': 'ultra_rapidos',
            'general': 'operativo',
            'inventory': 'inventario',
            'suppliers': 'proveedores'
        };

        const payload = {
            name: `Reporte - ${new Date().toISOString().split('T')[0]}`,
            report_type: reportTypeMap[reportType] || reportType,
            description: `Generado desde UI: ${reportType}`,
            parameters: params,
            format: params.format || 'pdf'
        };

        return this.createReport(payload);
    }

    // Notifications APIs
    async getNotifications(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        return this.get(`/notifications/?${queryString}`);
    }
}

// Create singleton instance
const apiClient = new APIClient();

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { APIClient, apiClient };
}
