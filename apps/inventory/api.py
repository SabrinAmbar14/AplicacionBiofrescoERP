from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Sum, Q, Count, F
from django.db import models
from datetime import datetime, timedelta
from .models import InventoryMovement
from .serializers import (
    InventoryMovementSerializer, InventoryMovementCreateSerializer,
    InventoryMovementUpdateSerializer
)
from .permissions import CanManageInventory

class InventoryMovementViewSet(viewsets.ModelViewSet):
    queryset = InventoryMovement.objects.all().order_by('-movement_date')
    permission_classes = [CanManageInventory]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['movement_type', 'product', 'user', 'adjustment_reason']
    search_fields = ['product__name', 'product__code', 'comments']
    ordering_fields = ['movement_date', 'quantity']
    
    def get_serializer_class(self):
        if self.action == 'create':
            return InventoryMovementCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return InventoryMovementUpdateSerializer
        return InventoryMovementSerializer
    
    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
    
    def get_queryset(self):
        queryset = super().get_queryset()
        
        # Filtrar por rango de fechas
        start_date = self.request.query_params.get('start_date')
        end_date = self.request.query_params.get('end_date')
        
        if start_date:
            try:
                start_date = datetime.strptime(start_date, '%Y-%m-%d')
                queryset = queryset.filter(movement_date__date__gte=start_date)
            except ValueError:
                pass
        
        if end_date:
            try:
                end_date = datetime.strptime(end_date, '%Y-%m-%d')
                queryset = queryset.filter(movement_date__date__lte=end_date)
            except ValueError:
                pass
        
        return queryset
    
    @action(detail=False, methods=['get'])
    def summary(self, request):
        """Resumen de movimientos por tipo y producto"""
        # Movimientos del último mes
        last_month = datetime.now() - timedelta(days=30)
        
        summary = InventoryMovement.objects.filter(
            movement_date__gte=last_month
        ).values(
            'movement_type', 'product__name'
        ).annotate(
            total_quantity=Sum('quantity'),
            movement_count=Count('id')
        ).order_by('movement_type', 'product__name')
        
        return Response(summary)
    
    @action(detail=False, methods=['get'])
    def low_stock_alerts(self, request):
        """Alertas de stock bajo (productos normales y ultra-rápidos)"""
        from apps.products.models import Product

        low_stock_products = Product.objects.filter(
            expiry_type__in=['normal', 'ultra_rapida'],
            current_stock__lte=F('min_stock')
        )
        
        alerts = []
        for product in low_stock_products:
            alerts.append({
                'product_id': product.id,
                'product_name': product.name,
                'product_code': product.code,
                'current_stock': float(product.current_stock),
                'min_stock': float(product.min_stock),
                'needed_quantity': float(product.min_stock - product.current_stock)
            })
        
        return Response(alerts)