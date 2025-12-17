from rest_framework import permissions

class CanManageProducts(permissions.BasePermission):
    """
    Permiso para gestionar productos.
    - GET: admin, manager, warehouse, purchasing, quality (pueden ver)
    - POST/PUT/PATCH/DELETE: admin, manager, purchasing (pueden crear/editar)
    """
    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        
        # GET: todos los roles pueden ver
        if request.method in permissions.SAFE_METHODS:
            return request.user.role in ['admin', 'manager', 'warehouse', 'purchasing', 'quality']
        
        # POST/PUT/PATCH/DELETE: solo admin, manager, purchasing
        return request.user.role in ['admin', 'manager', 'purchasing']

class CanViewProducts(permissions.BasePermission):
    """
    Permiso para ver productos.
    Permitido para: admin, manager, warehouse, purchasing, quality
    """
    def has_permission(self, request, view):
        return (
            request.user and 
            request.user.is_authenticated and 
            request.user.role in ['admin', 'manager', 'warehouse', 'purchasing', 'quality']
        )