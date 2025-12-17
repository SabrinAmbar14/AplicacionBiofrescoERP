from django.db import models
from apps.users.models import User

class Report(models.Model):
    REPORT_TYPE_CHOICES = [
        ('inventario', 'Reporte de Inventario'),
        ('calidad', 'Reporte de Calidad'),
        ('proveedores', 'Reporte de Proveedores'),
        ('mermas', 'Reporte de Mermas'),
        ('ultra_rapidos', 'Reporte de Productos Ultra Rápidos'),
        ('operativo', 'Reporte Operativo'),
        ('financiero', 'Reporte Financiero'),
    ]
    
    FORMAT_CHOICES = [
        ('pdf', 'PDF'),
        ('excel', 'Excel'),
        ('csv', 'CSV'),
    ]
    
    # Información del reporte
    name = models.CharField(max_length=200, verbose_name='Nombre del reporte')
    report_type = models.CharField(
        max_length=50,
        choices=REPORT_TYPE_CHOICES,
        verbose_name='Tipo de reporte'
    )
    
    description = models.TextField(blank=True, verbose_name='Descripción')
    
    # Parámetros del reporte (filtros, etc.)
    parameters = models.JSONField(
        default=dict,
        verbose_name='Parámetros'
    )
    
    # Configuración de salida
    format = models.CharField(
        max_length=10,
        choices=FORMAT_CHOICES,
        default='pdf',
        verbose_name='Formato'
    )
    
    # Archivo generado
    generated_file = models.FileField(
        upload_to='reports/%Y/%m/%d/',
        null=True,
        blank=True,
        verbose_name='Archivo generado'
    )
    
    # Metadata
    generated_by = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        verbose_name='Generado por'
    )
    
    generated_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha de generación'
    )
    
    is_success = models.BooleanField(
        default=True,
        verbose_name='Generado exitosamente'
    )
    
    error_message = models.TextField(
        blank=True,
        verbose_name='Mensaje de error'
    )

    class Meta:
        verbose_name = 'Reporte'
        verbose_name_plural = 'Reportes'
        db_table = 'reports'
        ordering = ['-generated_at']
    
    def __str__(self):
        return f"{self.name} - {self.generated_at.date()}"

class DashboardConfiguration(models.Model):
    """Configuración de dashboards por rol"""
    
    ROLE_CHOICES = [
        ('admin', 'Administrador'),
        ('gerente', 'Gerente de Operaciones'),
        ('bodega', 'Operador de Bodega'),
        ('compras', 'Encargado de Compras'),
        ('calidad', 'Inspector de Calidad'),
    ]
    
    role = models.CharField(
        max_length=20,
        choices=ROLE_CHOICES,
        unique=True,
        verbose_name='Rol'
    )
    
    # Configuración de widgets del dashboard
    widgets_config = models.JSONField(
        default=dict,
        verbose_name='Configuración de widgets'
    )
    
    # Métricas a mostrar
    metrics_config = models.JSONField(
        default=dict,
        verbose_name='Configuración de métricas'
    )
    
    created_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha de creación'
    )
    
    updated_at = models.DateTimeField(
        auto_now=True,
        verbose_name='Fecha de actualización'
    )

    class Meta:
        verbose_name = 'Configuración de Dashboard'
        verbose_name_plural = 'Configuraciones de Dashboards'
        db_table = 'dashboard_configurations'
    
    def __str__(self):
        return f"Dashboard - {self.get_role_display()}"