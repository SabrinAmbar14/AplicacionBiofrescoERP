from rest_framework import permissions
from apps.users.permissions import IsManager, IsWarehouseOperator

class CanManageUltraFast(permissions.BasePermission):
    def has_permission(self, request, view):
        # TEMPORALMENTE: permitir todo a usuarios autenticados
        return request.user and request.user.is_authenticated