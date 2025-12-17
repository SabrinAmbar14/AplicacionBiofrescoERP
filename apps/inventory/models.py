from django.db import models
from django.db.models import Q
from apps.products.models import Product
from apps.users.models import User
from apps.alerts.api import AlertService

class InventoryMovement(models.Model):
    MOVEMENT_TYPE_CHOICES = [
        ('entrada', 'Entrada'),
        ('salida', 'Salida'),
        ('ajuste', 'Ajuste'),
        ('merma', 'Merma'),
    ]
    
    ADJUSTMENT_REASON_CHOICES = [
        ('merma', 'Merma'),
        ('donacion', 'Donación'),
        ('error', 'Error de registro'),
        ('otros', 'Otros'),
    ]
    
    # Relaciones
    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        limit_choices_to=Q(expiry_type__in=['normal', 'ultra_rapida']),
        related_name='inventory_movements',
        verbose_name='Producto'
    )
    
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        verbose_name='Usuario responsable'
    )
    
    # Información del movimiento
    movement_type = models.CharField(
        max_length=20,
        choices=MOVEMENT_TYPE_CHOICES,
        verbose_name='Tipo de movimiento'
    )
    
    quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        verbose_name='Cantidad'
    )
    
    # Solo para ajustes
    adjustment_reason = models.CharField(
        max_length=20,
        choices=ADJUSTMENT_REASON_CHOICES,
        blank=True,
        null=True,
        verbose_name='Motivo del ajuste'
    )
    
    adjustment_description = models.TextField(
        blank=True,
        verbose_name='Descripción del ajuste'
    )
    
    # Metadata
    comments = models.TextField(blank=True, verbose_name='Comentarios')
    resulting_stock = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        verbose_name='Stock resultante'
    )
    
    movement_date = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha y hora del movimiento'
    )

    class Meta:
        verbose_name = 'Movimiento de Inventario'
        verbose_name_plural = 'Movimientos de Inventario'
        db_table = 'inventory_movements'
        ordering = ['-movement_date']
    
    def __str__(self):
        return f"{self.get_movement_type_display()} - {self.product.name} - {self.quantity}"
    
    def save(self, *args, **kwargs):
        # Calcular el stock resultante antes de guardar
        if not self.pk:  # Solo para nuevos registros
            prev_stock = self.product.current_stock or 0
            if self.movement_type == 'entrada':
                self.resulting_stock = prev_stock + self.quantity
            elif self.movement_type in ['salida', 'ajuste', 'merma']:
                self.resulting_stock = prev_stock - self.quantity

            # Actualizar el stock del producto
            self.product.current_stock = self.resulting_stock
            self.product.save()

            # Generar alertas: si se alcanza exactamente el stock mínimo, o si cae por debajo
            try:
                min_stock = self.product.min_stock or 0
                managers = User.objects.filter(role__in=['admin', 'manager'])

                # Llegó al stock mínimo (prev > min && resulting == min)
                if prev_stock > min_stock and self.resulting_stock == min_stock:
                    for m in managers:
                        AlertService.create_alert(
                            alert_type='stock_minimo',
                            title=f'Stock en mínimo: {self.product.name}',
                            message=f'El producto {self.product.name} alcanzó el stock mínimo ({min_stock}). Stock actual: {self.resulting_stock}.',
                            recipient=m,
                            related_product=self.product,
                            priority='alta'
                        )

                # Cayó por debajo del stock mínimo (prev >= min && resulting < min)
                if prev_stock >= min_stock and self.resulting_stock < min_stock:
                    for m in managers:
                        AlertService.create_alert(
                            alert_type='stock_bajo',
                            title=f'Stock bajo: {self.product.name}',
                            message=f'El producto {self.product.name} está por debajo del stock mínimo. Actual: {self.resulting_stock}, Mínimo: {min_stock}',
                            recipient=m,
                            related_product=self.product,
                            priority='critica'
                        )
                # Si el movimiento es merma, generar alerta de merma para managers
                if self.movement_type == 'merma':
                    for m in managers:
                        AlertService.create_alert(
                            alert_type='merma',
                            title=f'Merma registrada: {self.product.name}',
                            message=f'Se registró una merma de {self.quantity} en {self.product.name}. Stock resultante: {self.resulting_stock}.',
                            recipient=m,
                            related_product=self.product,
                            priority='alta'
                        )
            except Exception:
                # No bloquear el guardado por errores en la creación de alertas
                pass
        
        super().save(*args, **kwargs)