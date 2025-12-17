from rest_framework import viewsets, filters, status, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Q
from drf_spectacular.utils import extend_schema, extend_schema_view, OpenApiParameter
from .models import Alert, AlertConfiguration
from .serializers import (
    AlertSerializer, AlertCreateSerializer, AlertUpdateSerializer,
    AlertConfigurationSerializer, AlertConfigurationUpdateSerializer
)
from .permissions import CanManageAlerts, CanViewOwnAlerts

@extend_schema_view(
    list=extend_schema(
        description="Listar alertas del usuario",
        parameters=[
            OpenApiParameter(name='alert_type', description='Filtrar por tipo de alerta'),
            OpenApiParameter(name='priority', description='Filtrar por prioridad'),
            OpenApiParameter(name='is_read', description='Filtrar por leídas/no leídas'),
            OpenApiParameter(name='is_resolved', description='Filtrar por resueltas/no resueltas'),
            OpenApiParameter(name='search', description='Buscar en título y mensaje'),
            OpenApiParameter(name='ordering', description='Ordenar por campos'),
        ]
    ),
    retrieve=extend_schema(description="Obtener una alerta específica"),
    create=extend_schema(description="Crear una nueva alerta"),
    update=extend_schema(description="Actualizar una alerta"),
    partial_update=extend_schema(description="Actualización parcial de una alerta"),
    destroy=extend_schema(description="Eliminar una alerta"),
    mark_as_read=extend_schema(description="Marcar alerta como leída"),
    mark_as_resolved=extend_schema(description="Marcar alerta como resuelta"),
    mark_all_as_read=extend_schema(description="Marcar todas las alertas como leídas"),
    unread_count=extend_schema(description="Obtener conteo de alertas no leídas"),
    dashboard=extend_schema(description="Obtener alertas para el dashboard"),
)
class AlertViewSet(viewsets.ModelViewSet):
    serializer_class = AlertSerializer
    permission_classes = [CanManageAlerts, CanViewOwnAlerts]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['alert_type', 'priority', 'is_read', 'is_resolved']
    search_fields = ['title', 'message']
    ordering_fields = ['created_at', 'priority']
    lookup_field = 'id'
    
    def get_queryset(self):
        # ✅ SOLUCIÓN: Verificar si es una vista fake de Swagger
        if getattr(self, 'swagger_fake_view', False):
            return Alert.objects.none()
        
        user = self.request.user
        
        # Administradores ven todas las alertas
        if user.role == 'admin':
            return Alert.objects.all()
        
        # Otros usuarios solo ven sus propias alertas
        return Alert.objects.filter(recipient=user)
    
    def get_serializer_class(self):
        if self.action == 'create':
            return AlertCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return AlertUpdateSerializer
        return AlertSerializer

    @extend_schema(
        request=None,
        responses={200: {'description': 'Alerta marcada como leída'}}
    )
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def mark_as_read(self, request, pk=None):
        """Marcar alerta como leída (el destinatario puede marcar la suya)"""
        alert = self.get_object()
        if alert.recipient != request.user:
            return Response({'detail': 'No autorizado'}, status=status.HTTP_403_FORBIDDEN)
        alert.mark_as_read()
        return Response({'message': 'Alerta marcada como leída.'})

    @extend_schema(
        request=None,
        responses={200: {'description': 'Alerta marcada como resuelta'}}
    )
    @action(detail=True, methods=['post'])
    def mark_as_resolved(self, request, pk=None):
        """Marcar alerta como resuelta"""
        alert = self.get_object()
        alert.mark_as_resolved()
        return Response({'message': 'Alerta marcada como resuelta.'})

    @extend_schema(
        request=None,
        responses={200: {'description': 'Todas las alertas marcadas como leídas'}}
    )
    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def mark_all_as_read(self, request):
        """Marcar todas las alertas del usuario como leídas"""
        user = request.user
        alerts = Alert.objects.filter(recipient=user, is_read=False)
        count = alerts.update(is_read=True)
        return Response({'message': f'{count} alertas marcadas como leídas.'})

    @extend_schema(
        request=None,
        responses={200: {'description': 'Alertas leídas eliminadas'}}
    )
    @action(detail=False, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def clear_read(self, request):
        """Eliminar alertas leídas del usuario"""
        user = request.user
        deleted, _ = Alert.objects.filter(recipient=user, is_read=True).delete()
        return Response({'message': f'{deleted} alertas eliminadas.'})

    @extend_schema(
        responses={200: {'type': 'object', 'properties': {'unread_count': {'type': 'integer'}}}}
    )
    @action(detail=False, methods=['get'])
    def unread_count(self, request):
        """Obtener conteo de alertas no leídas"""
        user = request.user
        unread_count = Alert.objects.filter(recipient=user, is_read=False).count()
        
        return Response({'unread_count': unread_count})

    @extend_schema(
        request=None,
        responses={200: {'description': 'Alerta marcada como no leída'}}
    )
    @action(detail=True, methods=['post'], permission_classes=[permissions.IsAuthenticated])
    def mark_as_unread(self, request, pk=None):
        """Marcar alerta como no leída (el destinatario puede marcar la suya)"""
        alert = self.get_object()
        if alert.recipient != request.user:
            return Response({'detail': 'No autorizado'}, status=status.HTTP_403_FORBIDDEN)
        alert.is_read = False
        alert.read_at = None
        alert.save()
        return Response({'message': 'Alerta marcada como no leída.'})

    @extend_schema(
        responses=AlertSerializer(many=True)
    )
    @action(detail=False, methods=['get'])
    def dashboard(self, request):
        """Alertas para el dashboard del usuario"""
        user = request.user
        alerts = Alert.objects.filter(
            recipient=user,
            is_read=False
        ).order_by('-priority', '-created_at')[:10]  # Últimas 10 alertas no leídas
        
        serializer = self.get_serializer(alerts, many=True)
        return Response(serializer.data)


@extend_schema_view(
    list=extend_schema(description="Listar configuraciones de alertas"),
    retrieve=extend_schema(description="Obtener una configuración específica"),
    create=extend_schema(description="Crear nueva configuración de alerta"),
    update=extend_schema(description="Actualizar configuración de alerta"),
    partial_update=extend_schema(description="Actualización parcial de configuración"),
    destroy=extend_schema(description="Eliminar configuración de alerta"),
)
class AlertConfigurationViewSet(viewsets.ModelViewSet):
    serializer_class = AlertConfigurationSerializer
    permission_classes = [CanManageAlerts]
    filter_backends = [filters.OrderingFilter]
    ordering_fields = ['alert_type', 'is_active']
    lookup_field = 'id'
    
    def get_queryset(self):
        # ✅ SOLUCIÓN: Verificar si es una vista fake de Swagger
        if getattr(self, 'swagger_fake_view', False):
            return AlertConfiguration.objects.none()
        return AlertConfiguration.objects.all()
    
    def get_serializer_class(self):
        if self.action in ['update', 'partial_update']:
            return AlertConfigurationUpdateSerializer
        return AlertConfigurationSerializer


class AlertService:
    """Servicio para generar alertas automáticamente"""
    
    @staticmethod
    def create_alert(alert_type, title, message, recipient, related_product=None, related_supplier=None, priority='media'):
        """Crear una nueva alerta"""
        alert = Alert.objects.create(
            alert_type=alert_type,
            title=title,
            message=message,
            recipient=recipient,
            related_product=related_product,
            related_supplier=related_supplier,
            priority=priority
        )
        return alert
    
    @staticmethod
    def check_low_stock_alerts():
        """Verificar y crear alertas de stock bajo"""
        from apps.products.models import Product
        from apps.users.models import User
        from django.db import models
        
        low_stock_products = Product.objects.filter(
            expiry_type='normal',
            current_stock__lte=models.F('min_stock')
        )
        
        managers = User.objects.filter(role__in=['admin', 'manager'])
        
        for product in low_stock_products:
            for manager in managers:
                AlertService.create_alert(
                    alert_type='stock_bajo',
                    title=f'Stock bajo: {product.name}',
                    message=f'El producto {product.name} tiene stock bajo. Actual: {product.current_stock}, Mínimo: {product.min_stock}',
                    recipient=manager,
                    related_product=product,
                    priority='alta'
                )