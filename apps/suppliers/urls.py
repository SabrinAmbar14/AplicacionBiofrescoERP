from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .api import SupplierViewSet, SupplierRatingViewSet

router = DefaultRouter()
router.register(r'', SupplierViewSet, basename='suppliers')
router.register(r'supplier-ratings', SupplierRatingViewSet, basename='supplier-ratings')

urlpatterns = [
    path('', include(router.urls)),
]