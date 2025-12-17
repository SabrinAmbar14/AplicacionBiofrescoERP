from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .api import ReportViewSet, DashboardConfigurationViewSet, DashboardViewSet

router = DefaultRouter()
router.register(r'', ReportViewSet, basename='reports')
router.register(r'dashboard-configs', DashboardConfigurationViewSet, basename='dashboard-configs')
router.register(r'dashboard', DashboardViewSet, basename='dashboard')

urlpatterns = [
    path('', include(router.urls)),
]