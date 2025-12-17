from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.utils import timezone
from datetime import timedelta
from .models import UltraFastMovement, UltraFastExpiryRecord
from .serializers import (
    UltraFastMovementSerializer, UltraFastMovementCreateSerializer,
    UltraFastMovementUpdateSerializer, UltraFastExpiryRecordSerializer,
    UltraFastExpiryRecordCreateSerializer
)
from .permissions import CanManageUltraFast

class UltraFastMovementViewSet(viewsets.ModelViewSet):
    queryset = UltraFastMovement.objects.all().order_by('-reception_datetime')
    permission_classes = [CanManageUltraFast]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'supplier', 'product']
    search_fields = ['product__name', 'supplier__name', 'comments']
    ordering_fields = ['reception_datetime', 'expiry_datetime', 'initial_freshness_rating']
    
    def get_serializer_class(self):
        if self.action == 'create':
            return UltraFastMovementCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return UltraFastMovementUpdateSerializer
        return UltraFastMovementSerializer
    
    def get_queryset(self):
        queryset = super().get_queryset()
        
        # Filtrar por nivel de alerta
        alert_level = self.request.query_params.get('alert_level')
        if alert_level:
            if alert_level == 'critico':
                queryset = queryset.filter(time_remaining__lte=2)
            elif alert_level == 'urgente':
                queryset = queryset.filter(time_remaining__lte=6, time_remaining__gt=2)
            elif alert_level == 'advertencia':
                queryset = queryset.filter(time_remaining__lte=12, time_remaining__gt=6)
        
        # Filtrar productos próximos a caducar
        expiring_soon = self.request.query_params.get('expiring_soon')
        if expiring_soon == 'true':
            queryset = queryset.filter(
                status='activo',
                expiry_datetime__lte=timezone.now() + timedelta(hours=12)
            )
        
        return queryset
    
    @action(detail=True, methods=['post'])
    def register_usage(self, request, pk=None):
        """Registrar uso de cantidad del producto"""
        movement = self.get_object()
        quantity_used = request.data.get('quantity_used', 0)
        
        try:
            quantity_used = float(quantity_used)
        except (TypeError, ValueError):
            return Response(
                {'error': 'La cantidad usada debe ser un número válido.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if quantity_used <= 0:
            return Response(
                {'error': 'La cantidad usada debe ser mayor a 0.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if quantity_used > movement.current_quantity:
            return Response(
                {'error': f'No hay suficiente cantidad. Disponible: {movement.current_quantity}'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        movement.current_quantity -= quantity_used
        # Only auto-mark as 'utilizado' if movement was still 'activo'
        if movement.current_quantity <= 0 and movement.status == 'activo':
            movement.status = 'utilizado'
        movement.save()
        
        serializer = self.get_serializer(movement)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def alerts(self, request):
        """Obtener alertas de productos ultra rápidos"""
        now = timezone.now()
        
        critical = UltraFastMovement.objects.filter(
            status='activo',
            expiry_datetime__lte=now + timedelta(hours=2)
        )
        
        urgent = UltraFastMovement.objects.filter(
            status='activo',
            expiry_datetime__lte=now + timedelta(hours=6),
            expiry_datetime__gt=now + timedelta(hours=2)
        )
        
        warning = UltraFastMovement.objects.filter(
            status='activo',
            expiry_datetime__lte=now + timedelta(hours=12),
            expiry_datetime__gt=now + timedelta(hours=6)
        )
        
        alerts = {
            'critical': UltraFastMovementSerializer(critical, many=True).data,
            'urgent': UltraFastMovementSerializer(urgent, many=True).data,
            'warning': UltraFastMovementSerializer(warning, many=True).data,
        }
        
        return Response(alerts)

class UltraFastExpiryRecordViewSet(viewsets.ModelViewSet):
    queryset = UltraFastExpiryRecord.objects.all().order_by('-registered_at')
    serializer_class = UltraFastExpiryRecordSerializer
    permission_classes = [CanManageUltraFast]
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['motive', 'was_avoidable', 'movement__supplier']
    ordering_fields = ['registered_at', 'expired_quantity']
    
    def get_serializer_class(self):
        if self.action == 'create':
            return UltraFastExpiryRecordCreateSerializer
        return UltraFastExpiryRecordSerializer
    
    def perform_create(self, serializer):
        serializer.save(registered_by=self.request.user)