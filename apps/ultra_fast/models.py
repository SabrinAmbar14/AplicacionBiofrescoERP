from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator
from apps.products.models import Product
from apps.suppliers.models import Supplier
from apps.users.models import User

class UltraFastMovement(models.Model):
    STATUS_CHOICES = [
        ('activo', 'Activo'),
        ('utilizado', 'Utilizado'),
        ('merma', 'Merma'),
        ('caducado', 'Caducado'),
    ]
    
    # Relaciones
    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        limit_choices_to={'expiry_type': 'ultra_rapida'},
        related_name='ultra_fast_movements',
        verbose_name='Producto Ultra Rápido'
    )
    
    supplier = models.ForeignKey(
        Supplier,
        on_delete=models.CASCADE,
        related_name='ultra_fast_deliveries',
        verbose_name='Proveedor'
    )
    
    # Cantidades
    quantity_received = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        verbose_name='Cantidad recibida'
    )
    
    current_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        verbose_name='Cantidad actual'
    )
    
    # Fechas y tiempos
    reception_datetime = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha-hora recepción'
    )
    
    expiry_datetime = models.DateTimeField(
        verbose_name='Fecha-hora caducidad'
    )
    
    # Calificación de frescura inicial
    initial_freshness_rating = models.IntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        verbose_name='Calificación frescura inicial (1-5 estrellas)'
    )
    
    # Estado
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='activo',
        verbose_name='Estado'
    )
    
    # Metadata
    comments = models.TextField(blank=True, verbose_name='Comentarios')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Fecha de creación')

    class Meta:
        verbose_name = 'Movimiento Ultra Rápido'
        verbose_name_plural = 'Movimientos Ultra Rápidos'
        db_table = 'ultra_fast_movements'
        ordering = ['-reception_datetime']
    
    def __str__(self):
        return f"{self.product.name} - {self.supplier.name} - {self.reception_datetime.date()}"
    
    @property
    def time_remaining(self):
        """Calcula el tiempo restante en horas"""
        from django.utils import timezone
        now = timezone.now()
        if now < self.expiry_datetime:
            remaining = self.expiry_datetime - now
            return round(remaining.total_seconds() / 3600, 1)  # Horas con 1 decimal
        return 0
    
    @property
    def is_expired(self):
        """Verifica si el producto ha caducado"""
        from django.utils import timezone
        return timezone.now() >= self.expiry_datetime
    
    @property
    def alert_level(self):
        """Nivel de alerta basado en el tiempo restante"""
        time_remaining = self.time_remaining
        
        if time_remaining <= 2:
            return 'critico'
        elif time_remaining <= 6:
            return 'urgente'
        elif time_remaining <= 12:
            return 'advertencia'
        else:
            return 'normal'
    
    def save(self, *args, **kwargs):
        # Si es nuevo, establecer la cantidad actual igual a la recibida
        if not self.pk:
            self.current_quantity = self.quantity_received
        
        # Calcular fecha de caducidad si no está establecida
        if not self.expiry_datetime and self.product.shelf_life_hours:
            from django.utils import timezone
            from datetime import timedelta
            self.expiry_datetime = timezone.now() + timedelta(hours=self.product.shelf_life_hours)
        
        # Actualizar estado basado en tiempo restante **solo si** aún está en estado activo
        final_states = ['utilizado', 'merma', 'caducado']
        if self.status not in final_states:
            if self.current_quantity <= 0:
                self.status = 'utilizado'
            elif self.is_expired:
                self.status = 'caducado'
        
        super().save(*args, **kwargs)

class UltraFastExpiryRecord(models.Model):
    MOTIVE_CHOICES = [
        ('no_usado', 'No usado'),
        ('mala_calidad', 'Mala calidad'),
        ('sobre_stock', 'Sobre stock'),
        ('danado', 'Dañado'),
    ]
    
    # Relación con el movimiento
    movement = models.OneToOneField(
        UltraFastMovement,
        on_delete=models.CASCADE,
        related_name='expiry_record',
        verbose_name='Movimiento relacionado'
    )
    
    # Información de caducidad
    expired_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        verbose_name='Cantidad caducada'
    )
    
    motive = models.CharField(
        max_length=20,
        choices=MOTIVE_CHOICES,
        verbose_name='Motivo'
    )
    
    was_avoidable = models.BooleanField(
        default=False,
        verbose_name='¿Era evitable?'
    )
    
    avoidance_suggestions = models.TextField(
        blank=True,
        verbose_name='Sugerencias para evitar'
    )
    
    # Metadata
    registered_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha registro'
    )
    
    registered_by = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        verbose_name='Registrado por'
    )

    class Meta:
        verbose_name = 'Registro de Caducidad Ultra Rápida'
        verbose_name_plural = 'Registros de Caducidad Ultra Rápida'
        db_table = 'ultra_fast_expiry_records'
        ordering = ['-registered_at']
    
    def __str__(self):
        return f"Caducidad - {self.movement.product.name} - {self.registered_at.date()}"