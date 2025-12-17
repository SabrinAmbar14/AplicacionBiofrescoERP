from rest_framework import serializers
from .models import Notification, NotificationTemplate, EmailLog

class NotificationSerializer(serializers.ModelSerializer):
    recipient_name = serializers.CharField(source='recipient.get_full_name', read_only=True)
    
    class Meta:
        model = Notification
        fields = '__all__'
        read_only_fields = ('created_at', 'sent_at', 'read_at')

class NotificationCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ('notification_type', 'priority', 'title', 'message', 
                 'action_url', 'action_text', 'additional_data', 'recipient',
                 'scheduled_for')

class NotificationUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ('is_read',)

class NotificationTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = NotificationTemplate
        fields = '__all__'
        read_only_fields = ('created_at', 'updated_at')

class NotificationTemplateUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = NotificationTemplate
        fields = ('subject', 'message_template', 'is_active', 'send_email', 'send_in_app')

class EmailLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmailLog
        fields = '__all__'
        read_only_fields = ('created_at', 'sent_at', 'delivered_at')

class NotificationPreferencesSerializer(serializers.Serializer):
    """Serializer para preferencias de notificación del usuario"""
    
    email_notifications = serializers.BooleanField(default=True)
    in_app_notifications = serializers.BooleanField(default=True)
    stock_alerts = serializers.BooleanField(default=True)
    expiry_alerts = serializers.BooleanField(default=True)
    quality_alerts = serializers.BooleanField(default=True)
    supplier_alerts = serializers.BooleanField(default=True)
    
    def update_preferences(self, user):
        """Actualizar preferencias del usuario"""
        # En una implementación real, esto guardaría en el perfil del usuario
        # Por ahora, retornamos las preferencias
        return self.validated_data