from rest_framework import serializers
from .models import Report, DashboardConfiguration

class ReportSerializer(serializers.ModelSerializer):
    generated_by_name = serializers.CharField(source='generated_by.get_full_name', read_only=True)
    
    class Meta:
        model = Report
        fields = '__all__'
        read_only_fields = ('generated_at', 'generated_by')

class ReportCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Report
        fields = ('name', 'report_type', 'description', 'parameters', 'format')
    
    def validate_parameters(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError('Los parámetros deben ser un objeto JSON.')
        return value

class DashboardConfigurationSerializer(serializers.ModelSerializer):
    class Meta:
        model = DashboardConfiguration
        fields = '__all__'
        read_only_fields = ('created_at', 'updated_at')

class DashboardConfigurationUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = DashboardConfiguration
        fields = ('widgets_config', 'metrics_config')

class MetricsSerializer(serializers.Serializer):
    """Serializer para métricas del dashboard"""
    
    # Métricas generales
    total_products = serializers.IntegerField()
    total_suppliers = serializers.IntegerField()
    low_stock_alerts = serializers.IntegerField()
    pending_inspections = serializers.IntegerField()
    
    # Métricas de calidad
    quality_compliance_rate = serializers.FloatField()
    avg_supplier_rating = serializers.FloatField()
    
    # Métricas de inventario
    inventory_turnover = serializers.FloatField()
    total_inventory_value = serializers.FloatField()
    
    # Métricas de productos ultra rápidos
    ultra_fast_utilization_rate = serializers.FloatField()
    ultra_fast_waste_rate = serializers.FloatField()

class ReportDataSerializer(serializers.Serializer):
    """Serializer para datos de reportes"""
    
    start_date = serializers.DateField(required=False)
    end_date = serializers.DateField(required=False)
    product_id = serializers.IntegerField(required=False)
    supplier_id = serializers.IntegerField(required=False)
    report_type = serializers.ChoiceField(choices=Report.REPORT_TYPE_CHOICES)