from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .api import QualityInspectionViewSet, InspectionPhotoViewSet, QualityCertificateViewSet

router = DefaultRouter()
router.register(r'', QualityInspectionViewSet, basename='quality-inspections')
router.register(r'photos', InspectionPhotoViewSet, basename='inspection-photos')
router.register(r'certificates', QualityCertificateViewSet, basename='quality-certificates')

urlpatterns = [
    path('', include(router.urls)),
]