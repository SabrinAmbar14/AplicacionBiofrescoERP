from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .api import (
    NotificationViewSet, NotificationTemplateViewSet, 
    EmailLogViewSet, NotificationPreferencesViewSet
)

router = DefaultRouter()
router.register(r'notifications', NotificationViewSet, basename='notifications')
router.register(r'templates', NotificationTemplateViewSet, basename='notification-templates')
router.register(r'email-logs', EmailLogViewSet, basename='email-logs')
router.register(r'preferences', NotificationPreferencesViewSet, basename='notification-preferences')

urlpatterns = [
    path('', include(router.urls)),
]