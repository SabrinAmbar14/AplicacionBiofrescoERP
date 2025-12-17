from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Q
from .models import Notification, NotificationTemplate, EmailLog
from .serializers import (
    NotificationSerializer, NotificationCreateSerializer, NotificationUpdateSerializer,
    NotificationTemplateSerializer, NotificationTemplateUpdateSerializer,
    EmailLogSerializer, NotificationPreferencesSerializer
)
from .permissions import CanManageNotifications, CanViewOwnNotifications

class NotificationViewSet(viewsets.ModelViewSet):
    serializer_class = NotificationSerializer
    permission_classes = [CanManageNotifications, CanViewOwnNotifications]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['notification_type', 'priority', 'is_read', 'is_sent']
    search_fields = ['title', 'message']
    ordering_fields = ['created_at', 'priority']
    
    def get_serializer_class(self):
        if self.action == 'create':
            return NotificationCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return NotificationUpdateSerializer
        return NotificationSerializer
    
    def get_queryset(self):
        user = self.request.user
        
        # Administradores ven todas las notificaciones
        if user.role == 'admin':
            return Notification.objects.all()
        
        # Otros usuarios solo ven sus propias notificaciones
        return Notification.objects.filter(recipient=user)
    
    @action(detail=True, methods=['post'])
    def mark_as_read(self, request, pk=None):
        """Marcar notificación como leída"""
        notification = self.get_object()
        notification.mark_as_read()
        return Response({'message': 'Notificación marcada como leída.'})
    
    @action(detail=False, methods=['post'])
    def mark_all_as_read(self, request):
        """Marcar todas las notificaciones del usuario como leídas"""
        user = request.user
        notifications = Notification.objects.filter(recipient=user, is_read=False)
        notifications.update(is_read=True)
        
        return Response({'message': f'{notifications.count()} notificaciones marcadas como leídas.'})
    
    @action(detail=False, methods=['get'])
    def unread_count(self, request):
        """Obtener conteo de notificaciones no leídas"""
        user = request.user
        unread_count = Notification.objects.filter(recipient=user, is_read=False).count()
        
        return Response({'unread_count': unread_count})
    
    @action(detail=False, methods=['get'])
    def recent(self, request):
        """Obtener notificaciones recientes para el usuario"""
        user = request.user
        notifications = Notification.objects.filter(
            recipient=user
        ).order_by('-created_at')[:10]  # Últimas 10 notificaciones
        
        serializer = self.get_serializer(notifications, many=True)
        return Response(serializer.data)

class NotificationTemplateViewSet(viewsets.ModelViewSet):
    queryset = NotificationTemplate.objects.all()
    permission_classes = [CanManageNotifications]
    filter_backends = [filters.OrderingFilter]
    ordering_fields = ['name', 'template_type']
    
    def get_serializer_class(self):
        if self.action in ['update', 'partial_update']:
            return NotificationTemplateUpdateSerializer
        return NotificationTemplateSerializer

class EmailLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = EmailLog.objects.all()
    serializer_class = EmailLogSerializer
    permission_classes = [CanManageNotifications]
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['status', 'to_email']
    ordering_fields = ['created_at', 'sent_at']

class NotificationPreferencesViewSet(viewsets.ViewSet):
    """ViewSet para manejar preferencias de notificación"""
    permission_classes = [CanViewOwnNotifications]
    
    @action(detail=False, methods=['get', 'put'])
    def preferences(self, request):
        """Obtener o actualizar preferencias de notificación"""
        user = request.user
        
        if request.method == 'GET':
            # Obtener preferencias actuales (placeholder)
            preferences = {
                'email_notifications': True,
                'in_app_notifications': True,
                'stock_alerts': True,
                'expiry_alerts': True,
                'quality_alerts': True,
                'supplier_alerts': True,
            }
            serializer = NotificationPreferencesSerializer(preferences)
            return Response(serializer.data)
        
        elif request.method == 'PUT':
            serializer = NotificationPreferencesSerializer(data=request.data)
            if serializer.is_valid():
                # Actualizar preferencias (placeholder)
                updated_preferences = serializer.update_preferences(user)
                return Response(updated_preferences)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class NotificationService:
    """Servicio para enviar notificaciones automáticamente"""
    
    @staticmethod
    def send_notification(notification_type, title, message, recipient, action_url='', action_text='', additional_data=None):
        """Enviar una notificación"""
        notification = Notification.objects.create(
            notification_type=notification_type,
            title=title,
            message=message,
            recipient=recipient,
            action_url=action_url,
            action_text=action_text,
            additional_data=additional_data or {}
        )
        
        # En una implementación real, aquí se enviaría por email si está configurado
        # y se marcaría como enviada
        
        return notification
    
    @staticmethod
    def send_stock_alert(product, current_stock, min_stock):
        """Enviar alerta de stock bajo"""
        from apps.users.models import User
        
        managers = User.objects.filter(role__in=['admin', 'gerente'])
        
        for manager in managers:
            NotificationService.send_notification(
                notification_type='alerta',
                title=f'Stock bajo: {product.name}',
                message=f'El producto {product.name} tiene stock bajo. Actual: {current_stock}, Mínimo: {min_stock}',
                recipient=manager,
                action_url=f'/products/{product.id}',
                action_text='Ver producto',
                additional_data={
                    'product_id': product.id,
                    'current_stock': float(current_stock),
                    'min_stock': float(min_stock)
                }
            )
    
    @staticmethod
    def send_expiry_alert(ultra_fast_movement):
        """Enviar alerta de caducidad próxima"""
        from apps.users.models import User
        
        operators = User.objects.filter(role__in=['admin', 'gerente', 'bodega'])
        
        for operator in operators:
            NotificationService.send_notification(
                notification_type='alerta',
                title=f'Producto próximo a caducar: {ultra_fast_movement.product.name}',
                message=f'El producto {ultra_fast_movement.product.name} caduca en {ultra_fast_movement.time_remaining} horas',
                recipient=operator,
                action_url=f'/ultra-fast/{ultra_fast_movement.id}',
                action_text='Ver producto',
                additional_data={
                    'movement_id': ultra_fast_movement.id,
                    'time_remaining': ultra_fast_movement.time_remaining,
                    'alert_level': ultra_fast_movement.alert_level
                }
            )