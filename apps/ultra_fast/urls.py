from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .api import UltraFastMovementViewSet, UltraFastExpiryRecordViewSet

router = DefaultRouter()
router.register(r'movements', UltraFastMovementViewSet, basename='ultra-fast-movements')
router.register(r'expiry-records', UltraFastExpiryRecordViewSet, basename='ultra-fast-expiry-records')

urlpatterns = [
    path('', include(router.urls)),
]