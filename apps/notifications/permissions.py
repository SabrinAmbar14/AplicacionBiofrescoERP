from rest_framework import permissions
from apps.users.permissions import IsManager

class CanManageNotifications(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return request.user.is_authenticated
        return IsManager().has_permission(request, view)

class CanViewOwnNotifications(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        return obj.recipient == request.user