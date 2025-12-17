from rest_framework import permissions
from apps.users.permissions import IsManager, IsPurchasingManager
import logging

logger = logging.getLogger(__name__)

class CanManageSuppliers(permissions.BasePermission):
    """
    Permisos para gestionar proveedores:
    - Roles 'admin', 'manager', 'purchasing', 'warehouse' pueden ver todo (GET)
    - Roles 'admin', 'purchasing' pueden crear/editar/eliminar (POST/PUT/PATCH/DELETE)
    - Roles 'manager', 'warehouse' solo pueden ver (GET)
    """
    def has_permission(self, request, view):
        # Log para debugging (sin emojis para compatibilidad Windows)
        logger.info(f"[CanManageSuppliers] User: {request.user.username if request.user else 'Anonymous'}, "
                   f"Role: {request.user.role if request.user and hasattr(request.user, 'role') else 'N/A'}, "
                   f"Method: {request.method}, "
                   f"Authenticated: {request.user.is_authenticated if request.user else False}")
        
        # Verificar autenticación
        if not request.user or not request.user.is_authenticated:
            logger.warning("[CanManageSuppliers] DENIED: User not authenticated")
            return False
        
        # GET: admin, manager, purchasing, warehouse
        if request.method in permissions.SAFE_METHODS:
            result = request.user.role in ['admin', 'manager', 'purchasing', 'warehouse']
            logger.info(f"[CanManageSuppliers] GET permission: {'GRANTED' if result else 'DENIED'}")
            return result
        
        # POST/PUT/PATCH/DELETE: admin, purchasing
        result = request.user.role in ['admin', 'purchasing']
        logger.info(f"[CanManageSuppliers] {request.method} permission: {'GRANTED' if result else 'DENIED'}")
        return result