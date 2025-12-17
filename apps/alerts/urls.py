from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .api import AlertViewSet, AlertConfigurationViewSet

router = DefaultRouter()
router.register(r'', AlertViewSet, basename='alerts')
router.register(r'configurations', AlertConfigurationViewSet, basename='alert-configurations')

urlpatterns = [
    path('', include(router.urls)),
]