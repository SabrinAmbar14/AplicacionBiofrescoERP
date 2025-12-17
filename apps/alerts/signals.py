from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver
from django.utils import timezone
from .models import Alert
from .api import AlertService
from apps.products.models import Product
from apps.suppliers.models import Supplier
from apps.users.models import User
from apps.quality.models import QualityInspection

@receiver(post_save, sender=Product)
def product_post_save(sender, instance, created, **kwargs):
    # Low stock alert
    try:
        # If product was created, notify admins
        if created:
            recipients = User.objects.filter(role__in=['admin', 'manager'])
            for r in recipients:
                AlertService.create_alert(
                    alert_type='accion_sistema',
                    title=f'Producto agregado: {instance.name}',
                    message=f'Se agregó el producto {instance.name} ({instance.code}).',
                    recipient=r,
                    related_product=instance,
                    priority='media'
                )

        if instance.needs_replenishment:
            # send to admins and managers
            recipients = User.objects.filter(role__in=['admin', 'manager'])
            for r in recipients:
                AlertService.create_alert(
                    alert_type='stock_bajo',
                    title=f'Stock bajo: {instance.name}',
                    message=f'El producto {instance.name} ({instance.code}) está por debajo del mínimo. Stock actual: {instance.current_stock}',
                    recipient=r,
                    related_product=instance,
                    priority='alta'
                )
    except Exception:
        pass

@receiver(post_save, sender=Supplier)
def supplier_post_save(sender, instance, created, **kwargs):
    try:
        recipients = User.objects.filter(role__in=['admin', 'purchasing', 'manager'])
        if created:
            for r in recipients:
                AlertService.create_alert(
                    alert_type='proveedor_agregado',
                    title=f'Proveedor agregado: {instance.name}',
                    message=f'Se agregó el proveedor {instance.name}.',
                    recipient=r,
                    priority='media'
                )
    except Exception:
        pass


@receiver(post_delete, sender=Product)
def product_post_delete(sender, instance, **kwargs):
    try:
        recipients = User.objects.filter(role__in=['admin', 'manager'])
        for r in recipients:
            AlertService.create_alert(
                alert_type='accion_sistema',
                title=f'Producto eliminado: {instance.name}',
                message=f'Se eliminó el producto {instance.name} ({instance.code}).',
                recipient=r,
                related_product=instance,
                priority='media'
            )
    except Exception:
        pass

@receiver(post_delete, sender=Supplier)
def supplier_post_delete(sender, instance, **kwargs):
    try:
        recipients = User.objects.filter(role__in=['admin', 'purchasing', 'manager'])
        for r in recipients:
            AlertService.create_alert(
                alert_type='proveedor_eliminado',
                title=f'Proveedor eliminado: {instance.name}',
                message=f'Se eliminó el proveedor {instance.name}.',
                recipient=r,
                priority='media'
            )
    except Exception:
        pass

@receiver(post_save, sender=User)
def user_post_save(sender, instance, created, **kwargs):
    try:
        if created:
            recipients = User.objects.filter(role='admin')
            for r in recipients:
                AlertService.create_alert(
                    alert_type='usuario_agregado',
                    title=f'Usuario agregado: {instance.username}',
                    message=f'Se creó el usuario {instance.username} con rol {instance.role}.',
                    recipient=r,
                    priority='media'
                )
    except Exception:
        pass

@receiver(post_delete, sender=User)
def user_post_delete(sender, instance, **kwargs):
    try:
        recipients = User.objects.filter(role='admin')
        for r in recipients:
            AlertService.create_alert(
                alert_type='usuario_eliminado',
                title=f'Usuario eliminado: {instance.username}',
                message=f'Se eliminó el usuario {instance.username}.',
                recipient=r,
                priority='media'
            )
    except Exception:
        pass

@receiver(post_save, sender=QualityInspection)
def quality_inspection_post_save(sender, instance, created, **kwargs):
    try:
        # If inspection is conditional or no_conforme, create quality alert
        if instance.result in ['condicional', 'no_conforme']:
            recipients = User.objects.filter(role__in=['admin', 'quality', 'manager'])
            for r in recipients:
                AlertService.create_alert(
                    alert_type='calidad_baja',
                    title=f'Inspección: {instance.product.name} - {instance.get_result_display()}',
                    message=f'Inspección de calidad para {instance.product.name} resultó: {instance.get_result_display()}. Observaciones: {instance.observations}',
                    recipient=r,
                    related_product=instance.product,
                    related_supplier=instance.supplier,
                    priority='alta' if instance.result == 'no_conforme' else 'media'
                )

        # If inspection has expiration date soon, create caducidad_proxima
        if instance.expiration_date:
            days_left = (instance.expiration_date - timezone.now().date()).days
            if days_left <= 7 and days_left >= 0:
                recipients = User.objects.filter(role__in=['admin', 'manager', 'warehouse'])
                for r in recipients:
                    AlertService.create_alert(
                        alert_type='caducidad_proxima',
                        title=f'Producto por vencer: {instance.product.name}',
                        message=f'El lote {instance.batch_number} vence en {days_left} días (fecha: {instance.expiration_date}).',
                        recipient=r,
                        related_product=instance.product,
                        priority='alta' if days_left <= 2 else 'media'
                    )
    except Exception:
        pass
