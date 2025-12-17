from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .api import CategoryViewSet, ProductViewSet
from .test_views import test_endpoint

router = DefaultRouter()
router.register(r'categories', CategoryViewSet, basename='categories')
router.register(r'', ProductViewSet, basename='products')

urlpatterns = [
    path('test/', test_endpoint, name='test'),
    path('', include(router.urls)),
]