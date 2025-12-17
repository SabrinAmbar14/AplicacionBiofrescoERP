from rest_framework import permissions
from apps.users.permissions import IsManager

class CanGenerateReports(permissions.BasePermission):
    def has_permission(self, request, view):
        # TEMPORALMENTE: permitir todo a usuarios autenticados
        return request.user and request.user.is_authenticated

class CanViewOwnReports(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        # TEMPORALMENTE: permitir todo a usuarios autenticados
        return request.user and request.user.is_authenticated