from rest_framework import permissions
from apps.users.permissions import IsManager, IsQualityInspector

class CanManageQuality(permissions.BasePermission):
    def has_permission(self, request, view):
        return any([
            IsManager().has_permission(request, view),
            IsQualityInspector().has_permission(request, view),
        ])