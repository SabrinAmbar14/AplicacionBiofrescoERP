from rest_framework import serializers
from .models import Alert, AlertConfiguration

class AlertSerializer(serializers.ModelSerializer):
    recipient_name = serializers.CharField(source='recipient.get_full_name', read_only=True)
    product_name = serializers.CharField(source='related_product.name', read_only=True)
    supplier_name = serializers.CharField(source='related_supplier.name', read_only=True)
    
    class Meta:
        model = Alert
        fields = '__all__'
        read_only_fields = ('created_at', 'read_at', 'resolved_at')

class AlertCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Alert
        fields = ('alert_type', 'priority', 'title', 'message', 'recipient', 
                 'related_product', 'related_supplier')

class AlertUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Alert
        fields = ('is_read', 'is_resolved')

class AlertConfigurationSerializer(serializers.ModelSerializer):
    class Meta:
        model = AlertConfiguration
        fields = '__all__'
        read_only_fields = ('created_at', 'updated_at')

class AlertConfigurationUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = AlertConfiguration
        fields = ('is_active', 'config_data', 'recipient_roles')