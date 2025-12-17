from django.db import models
from apps.users.models import User
from apps.products.models import Product
from apps.suppliers.models import Supplier

class Alert(models.Model):
    ALERT_TYPE_CHOICES = [
        ('stock_minimo', 'Stock en Mínimo'),
        ('stock_bajo', 'Stock Bajo'),
        ('merma', 'Merma'),
        ('caducidad_proxima', 'Caducidad Próxima'),
        ('caducidad_ultra_rapida', 'Caducidad Ultra Rápida'),
        ('calidad_baja', 'Calidad Baja'),
        ('proveedor_bajo_rendimiento', 'Proveedor Bajo Rendimiento'),
        ('alta_tasa_caducidad', 'Alta Tasa de Caducidad'),
        ('proveedor_agregado', 'Proveedor Agregado'),
        ('proveedor_eliminado', 'Proveedor Eliminado'),
        ('usuario_agregado', 'Usuario Agregado'),
        ('usuario_eliminado', 'Usuario Eliminado'),
        ('accion_sistema', 'Acción del Sistema')
    ]
    
    PRIORITY_CHOICES = [
        ('baja', 'Baja'),
        ('media', 'Media'),
        ('alta', 'Alta'),
        ('critica', 'Crítica'),
    ]
    
    # Información de la alerta
    alert_type = models.CharField(
        max_length=50,
        choices=ALERT_TYPE_CHOICES,
        verbose_name='Tipo de alerta'
    )
    
    priority = models.CharField(
        max_length=20,
        choices=PRIORITY_CHOICES,
        default='media',
        verbose_name='Prioridad'
    )
    
    title = models.CharField(
        max_length=200,
        verbose_name='Título'
    )
    
    message = models.TextField(
        verbose_name='Mensaje'
    )
    
    # Destinatario y entidad relacionada
    recipient = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='alerts',
        verbose_name='Usuario destinatario'
    )
    
    # Entidad relacionada (opcional)
    related_product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='alerts',
        verbose_name='Producto relacionado'
    )
    
    related_supplier = models.ForeignKey(
        Supplier,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='alerts',
        verbose_name='Proveedor relacionado'
    )
    
    # Estado
    is_read = models.BooleanField(
        default=False,
        verbose_name='Leída'
    )
    
    is_resolved = models.BooleanField(
        default=False,
        verbose_name='Resuelta'
    )
    
    # Metadata
    created_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha de creación'
    )
    
    read_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name='Fecha de lectura'
    )
    
    resolved_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name='Fecha de resolución'
    )

    class Meta:
        verbose_name = 'Alerta'
        verbose_name_plural = 'Alertas'
        db_table = 'alerts'
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.get_alert_type_display()} - {self.title}"
    
    def mark_as_read(self):
        """Marca la alerta como leída"""
        from django.utils import timezone
        if not self.is_read:
            self.is_read = True
            self.read_at = timezone.now()
            self.save()
    
    def mark_as_resolved(self):
        """Marca la alerta como resuelta"""
        from django.utils import timezone
        if not self.is_resolved:
            self.is_resolved = True
            self.resolved_at = timezone.now()
            self.save()

class AlertConfiguration(models.Model):
    """Configuración de alertas del sistema"""
    
    alert_type = models.CharField(
        max_length=50,
        choices=Alert.ALERT_TYPE_CHOICES,
        unique=True,
        verbose_name='Tipo de alerta'
    )
    
    is_active = models.BooleanField(
        default=True,
        verbose_name='Activa'
    )
    
    # Configuraciones específicas por tipo de alerta
    config_data = models.JSONField(
        default=dict,
        verbose_name='Configuración'
    )
    
    # Roles que deben recibir esta alerta
    recipient_roles = models.JSONField(
        default=list,
        verbose_name='Roles destinatarios'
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
        verbose_name = 'Configuración de Alerta'
        verbose_name_plural = 'Configuraciones de Alertas'
        db_table = 'alert_configurations'
    
    def __str__(self):
        return f"Configuración - {self.get_alert_type_display()}"