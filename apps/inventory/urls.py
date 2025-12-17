from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .api import InventoryMovementViewSet

router = DefaultRouter()
router.register(r'', InventoryMovementViewSet, basename='inventory-movements')

urlpatterns = [
    path('', include(router.urls)),
]