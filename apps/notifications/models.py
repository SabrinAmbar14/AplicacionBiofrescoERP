from django.db import models
from apps.users.models import User

class Notification(models.Model):
    NOTIFICATION_TYPE_CHOICES = [
        ('sistema', 'Sistema'),
        ('alerta', 'Alerta'),
        ('recordatorio', 'Recordatorio'),
        ('actualizacion', 'Actualización'),
        ('tarea', 'Tarea'),
    ]
    
    PRIORITY_CHOICES = [
        ('baja', 'Baja'),
        ('normal', 'Normal'),
        ('alta', 'Alta'),
    ]
    
    # Información de la notificación
    notification_type = models.CharField(
        max_length=20,
        choices=NOTIFICATION_TYPE_CHOICES,
        default='sistema',
        verbose_name='Tipo de notificación'
    )
    
    priority = models.CharField(
        max_length=10,
        choices=PRIORITY_CHOICES,
        default='normal',
        verbose_name='Prioridad'
    )
    
    title = models.CharField(
        max_length=200,
        verbose_name='Título'
    )
    
    message = models.TextField(
        verbose_name='Mensaje'
    )
    
    # Acción y datos adicionales
    action_url = models.URLField(
        blank=True,
        verbose_name='URL de acción'
    )
    
    action_text = models.CharField(
        max_length=100,
        blank=True,
        verbose_name='Texto de acción'
    )
    
    additional_data = models.JSONField(
        default=dict,
        verbose_name='Datos adicionales'
    )
    
    # Destinatario
    recipient = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='notifications',
        verbose_name='Destinatario'
    )
    
    # Estado
    is_read = models.BooleanField(
        default=False,
        verbose_name='Leída'
    )
    
    is_sent = models.BooleanField(
        default=False,
        verbose_name='Enviada'
    )
    
    # Metadata
    created_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha de creación'
    )
    
    sent_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name='Fecha de envío'
    )
    
    read_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name='Fecha de lectura'
    )
    
    scheduled_for = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name='Programada para'
    )

    class Meta:
        verbose_name = 'Notificación'
        verbose_name_plural = 'Notificaciones'
        db_table = 'notifications'
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.title} - {self.recipient.username}"
    
    def mark_as_read(self):
        """Marca la notificación como leída"""
        from django.utils import timezone
        if not self.is_read:
            self.is_read = True
            self.read_at = timezone.now()
            self.save()
    
    def mark_as_sent(self):
        """Marca la notificación como enviada"""
        from django.utils import timezone
        if not self.is_sent:
            self.is_sent = True
            self.sent_at = timezone.now()
            self.save()

class NotificationTemplate(models.Model):
    """Plantillas para notificaciones automáticas"""
    
    TEMPLATE_TYPE_CHOICES = [
        ('stock_bajo', 'Stock Bajo'),
        ('caducidad_proxima', 'Caducidad Próxima'),
        ('nueva_inspeccion', 'Nueva Inspección'),
        ('proveedor_calificado', 'Proveedor Calificado'),
        ('alerta_sistema', 'Alerta de Sistema'),
    ]
    
    name = models.CharField(
        max_length=100,
        verbose_name='Nombre de la plantilla'
    )
    
    template_type = models.CharField(
        max_length=50,
        choices=TEMPLATE_TYPE_CHOICES,
        unique=True,
        verbose_name='Tipo de plantilla'
    )
    
    subject = models.CharField(
        max_length=200,
        verbose_name='Asunto'
    )
    
    message_template = models.TextField(
        verbose_name='Plantilla del mensaje'
    )
    
    # Variables disponibles en la plantilla
    available_variables = models.JSONField(
        default=list,
        verbose_name='Variables disponibles'
    )
    
    # Configuración
    is_active = models.BooleanField(
        default=True,
        verbose_name='Activa'
    )
    
    send_email = models.BooleanField(
        default=False,
        verbose_name='Enviar por email'
    )
    
    send_in_app = models.BooleanField(
        default=True,
        verbose_name='Enviar en la app'
    )
    
    # Metadata
    created_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha de creación'
    )
    
    updated_at = models.DateTimeField(
        auto_now=True,
        verbose_name='Fecha de actualización'
    )

    class Meta:
        verbose_name = 'Plantilla de Notificación'
        verbose_name_plural = 'Plantillas de Notificación'
        db_table = 'notification_templates'
    
    def __str__(self):
        return f"{self.name} ({self.get_template_type_display()})"

class EmailLog(models.Model):
    """Registro de emails enviados"""
    
    STATUS_CHOICES = [
        ('pending', 'Pendiente'),
        ('sent', 'Enviado'),
        ('failed', 'Fallido'),
        ('delivered', 'Entregado'),
    ]
    
    # Información del email
    to_email = models.EmailField(verbose_name='Para')
    subject = models.CharField(max_length=200, verbose_name='Asunto')
    body = models.TextField(verbose_name='Cuerpo del mensaje')
    
    # Estado y tracking
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='pending',
        verbose_name='Estado'
    )
    
    error_message = models.TextField(
        blank=True,
        verbose_name='Mensaje de error'
    )
    
    # Relación con notificación (opcional)
    notification = models.ForeignKey(
        Notification,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='email_logs',
        verbose_name='Notificación relacionada'
    )
    
    # Metadata
    sent_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name='Fecha de envío'
    )
    
    delivered_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name='Fecha de entrega'
    )
    
    created_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha de creación'
    )

    class Meta:
        verbose_name = 'Registro de Email'
        verbose_name_plural = 'Registros de Email'
        db_table = 'email_logs'
        ordering = ['-created_at']
    
    def __str__(self):
        return f"Email a {self.to_email} - {self.subject}"