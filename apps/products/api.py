from rest_framework import viewsets, filters
from django_filters.rest_framework import DjangoFilterBackend
from django.db import models
from .models import Category, Product
from .serializers import (
    CategorySerializer, ProductSerializer,
    ProductCreateSerializer, ProductUpdateSerializer
)
from .permissions import CanManageProducts, CanViewProducts

class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all().order_by('name')
    serializer_class = CategorySerializer
    permission_classes = [CanManageProducts]
    filter_backends = [filters.SearchFilter]
    search_fields = ['name']

class ProductViewSet(viewsets.ModelViewSet):
    """
    ViewSet simple para productos - debugging
    """
    queryset = Product.objects.all()
    serializer_class = ProductSerializer
    permission_classes = []
    http_method_names = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options']
    
    def get_serializer_class(self):
        if self.request.method == 'POST':
            return ProductCreateSerializer
        if self.request.method in ('PUT', 'PATCH'):
            return ProductUpdateSerializer
        return ProductSerializer