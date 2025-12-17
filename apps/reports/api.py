from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Count, Avg, Sum, Q
from django.utils import timezone
from datetime import datetime, timedelta, date
import json
from decimal import Decimal
import uuid
from .models import Report, DashboardConfiguration
from .serializers import (
    ReportSerializer, ReportCreateSerializer,
    DashboardConfigurationSerializer, DashboardConfigurationUpdateSerializer,
    MetricsSerializer, ReportDataSerializer
)
from .permissions import CanGenerateReports, CanViewOwnReports
from apps.products.models import Product
from apps.suppliers.models import Supplier, SupplierRating
from apps.inventory.models import InventoryMovement
from apps.ultra_fast.models import UltraFastMovement, UltraFastExpiryRecord
from apps.quality.models import QualityInspection

def _make_json_serializable(obj):
    """Recursively convert common non-JSON-serializable objects to JSON-friendly types.
    - date / datetime -> ISO string
    - Decimal -> float
    - UUID -> str
    """
    if isinstance(obj, dict):
        return {k: _make_json_serializable(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_make_json_serializable(v) for v in obj]
    if isinstance(obj, (datetime, date)):
        return obj.isoformat()
    if isinstance(obj, Decimal):
        try:
            return float(obj)
        except Exception:
            return str(obj)
    if isinstance(obj, uuid.UUID):
        return str(obj)
    return obj

class ReportViewSet(viewsets.ModelViewSet):
    serializer_class = ReportSerializer
    permission_classes = [CanGenerateReports, CanViewOwnReports]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['report_type', 'format', 'is_success']
    search_fields = ['name', 'description']
    ordering_fields = ['generated_at']
    
    def get_serializer_class(self):
        if self.action == 'create':
            return ReportCreateSerializer
        return ReportSerializer
    
    def get_queryset(self):
        user = self.request.user
        
        # Administradores ven todos los reportes
        if user.role == 'admin':
            return Report.objects.all()
        
        # Otros usuarios solo ven sus propios reportes
        return Report.objects.filter(generated_by=user)
    
    def perform_create(self, serializer):
        serializer.save(generated_by=self.request.user)
    
    @action(detail=False, methods=['post'])
    def generate_inventory_report(self, request):
        """Generar reporte de inventario"""
        serializer = ReportDataSerializer(data=request.data)
        
        if serializer.is_valid():
            data = serializer.validated_data
            start_date = data.get('start_date')
            end_date = data.get('end_date')
            
            # Lógica para generar reporte de inventario
            # (En una implementación real, esto generaría un archivo)
            
            safe_params = _make_json_serializable(data)
            report = Report.objects.create(
                name=f"Reporte de Inventario - {timezone.now().strftime('%Y-%m-%d')}",
                report_type='inventario',
                description='Reporte de movimientos de inventario',
                parameters=safe_params,
                generated_by=request.user
            )
            
            return Response(
                ReportSerializer(report).data,
                status=status.HTTP_201_CREATED
            )
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=False, methods=['post'])
    def generate_supplier_report(self, request):
        """Generar reporte de proveedores"""
        serializer = ReportDataSerializer(data=request.data)
        
        if serializer.is_valid():
            data = serializer.validated_data
            
            safe_params = _make_json_serializable(data)
            report = Report.objects.create(
                name=f"Reporte de Proveedores - {timezone.now().strftime('%Y-%m-%d')}",
                report_type='proveedores',
                description='Reporte de desempeño de proveedores',
                parameters=safe_params,
                generated_by=request.user
            )
            
            return Response(
                ReportSerializer(report).data,
                status=status.HTTP_201_CREATED
            )
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class DashboardConfigurationViewSet(viewsets.ModelViewSet):
    queryset = DashboardConfiguration.objects.all()
    permission_classes = [CanGenerateReports]
    
    def get_serializer_class(self):
        if self.action in ['update', 'partial_update']:
            return DashboardConfigurationUpdateSerializer
        return DashboardConfigurationSerializer

class DashboardViewSet(viewsets.ViewSet):
    """ViewSet para endpoints del dashboard"""
    permission_classes = [CanGenerateReports]
    
    @action(detail=False, methods=['get'])
    def metrics(self, request):
        """Obtener métricas para el dashboard"""
        
        # Métricas básicas
        total_products = Product.objects.count()
        total_suppliers = Supplier.objects.filter(is_active=True).count()
        
        # Alertas de stock bajo
        low_stock_alerts = Product.objects.filter(
            expiry_type='normal',
            current_stock__lte=models.F('min_stock')
        ).count()
        
        # Inspecciones pendientes
        pending_inspections = QualityInspection.objects.filter(
            result='condicional'
        ).count()
        
        # Métricas de calidad
        total_inspections = QualityInspection.objects.count()
        if total_inspections > 0:
            conforming_inspections = QualityInspection.objects.filter(result='conforme').count()
            quality_compliance_rate = (conforming_inspections / total_inspections) * 100
        else:
            quality_compliance_rate = 0
        
        # Rating promedio de proveedores
        supplier_ratings = SupplierRating.objects.all()
        if supplier_ratings.exists():
            avg_supplier_rating = supplier_ratings.aggregate(
                avg_rating=Avg('product_quality') + Avg('service') + Avg('punctuality') + Avg('price_quality_ratio') / 4
            )['avg_rating']
        else:
            avg_supplier_rating = 0
        
        # Métricas de productos ultra rápidos
        ultra_fast_movements = UltraFastMovement.objects.filter(
            reception_datetime__gte=timezone.now() - timedelta(days=30)
        )
        
        if ultra_fast_movements.exists():
            total_received = ultra_fast_movements.aggregate(
                total=Sum('quantity_received')
            )['total'] or 0
            
            total_used = ultra_fast_movements.aggregate(
                total=Sum('quantity_received') - Sum('current_quantity')
            )['total'] or 0
            
            if total_received > 0:
                ultra_fast_utilization_rate = (total_used / total_received) * 100
            else:
                ultra_fast_utilization_rate = 0
            
            # Tasa de desperdicio
            expired_records = UltraFastExpiryRecord.objects.filter(
                registered_at__gte=timezone.now() - timedelta(days=30)
            )
            total_expired = expired_records.aggregate(
                total=Sum('expired_quantity')
            )['total'] or 0
            
            if total_received > 0:
                ultra_fast_waste_rate = (total_expired / total_received) * 100
            else:
                ultra_fast_waste_rate = 0
        else:
            ultra_fast_utilization_rate = 0
            ultra_fast_waste_rate = 0
        
        metrics_data = {
            'total_products': total_products,
            'total_suppliers': total_suppliers,
            'low_stock_alerts': low_stock_alerts,
            'pending_inspections': pending_inspections,
            'quality_compliance_rate': round(quality_compliance_rate, 2),
            'avg_supplier_rating': round(avg_supplier_rating, 2),
            'ultra_fast_utilization_rate': round(ultra_fast_utilization_rate, 2),
            'ultra_fast_waste_rate': round(ultra_fast_waste_rate, 2),
        }
        
        serializer = MetricsSerializer(metrics_data)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def role_metrics(self, request):
        """Obtener métricas específicas por rol"""
        user = request.user
        role = user.role
        
        metrics = {}
        
        if role in ['admin', 'gerente']:
            # Métricas para administradores y gerentes
            metrics.update(self._get_manager_metrics())
        
        if role in ['admin', 'gerente', 'bodega']:
            # Métricas para operaciones
            metrics.update(self._get_operations_metrics())
        
        if role in ['admin', 'gerente', 'compras']:
            # Métricas para compras
            metrics.update(self._get_purchasing_metrics())
        
        if role in ['admin', 'gerente', 'calidad']:
            # Métricas para calidad
            metrics.update(self._get_quality_metrics())
        
        return Response(metrics)
    
    def _get_manager_metrics(self):
        """Métricas para gerentes"""
        return {
            'manager_specific_metric': 'valor_ejemplo'
        }
    
    def _get_operations_metrics(self):
        """Métricas para operaciones"""
        return {
            'operations_specific_metric': 'valor_ejemplo'
        }
    
    def _get_purchasing_metrics(self):
        """Métricas para compras"""
        return {
            'purchasing_specific_metric': 'valor_ejemplo'
        }
    
    def _get_quality_metrics(self):
        """Métricas para calidad"""
        return {
            'quality_specific_metric': 'valor_ejemplo'
        }