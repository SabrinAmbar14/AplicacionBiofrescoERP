from django.db import models
from django.core.validators import MinValueValidator, MaxValueValidator
from apps.products.models import Product

class Supplier(models.Model):
    name = models.CharField(max_length=200, verbose_name='Nombre')
    contact_person = models.CharField(max_length=100, blank=True, verbose_name='Persona de contacto')
    email = models.EmailField(blank=True, verbose_name='Email')
    phone = models.CharField(max_length=20, blank=True, verbose_name='Teléfono')
    address = models.TextField(blank=True, verbose_name='Dirección')
    
    # Productos que abastece
    supplied_products = models.ManyToManyField(
        Product,
        related_name='suppliers',
        verbose_name='Productos que abastece'
    )
    
    # Estado
    is_active = models.BooleanField(default=True, verbose_name='Activo')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Fecha de creación')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='Fecha de actualización')

    class Meta:
        verbose_name = 'Proveedor'
        verbose_name_plural = 'Proveedores'
        db_table = 'suppliers'
        ordering = ['name']
    
    def __str__(self):
        return self.name
    
    @property
    def average_rating(self):
        """Calcula el promedio de calificaciones del proveedor"""
        ratings = self.ratings.all()
        if ratings:
            return sum([rating.overall_score for rating in ratings]) / len(ratings)
        return 0
    
    @property
    def total_transactions(self):
        """Número total de transacciones calificadas"""
        return self.ratings.count()

class SupplierRating(models.Model):
    supplier = models.ForeignKey(
        Supplier,
        on_delete=models.CASCADE,
        related_name='ratings',
        verbose_name='Proveedor'
    )
    
    user = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        verbose_name='Usuario que califica'
    )
    
    # Calificaciones por estrellas (1-5)
    product_quality = models.IntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        verbose_name='Calidad de producto'
    )
    
    service = models.IntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        verbose_name='Atención y servicio'
    )
    
    punctuality = models.IntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        verbose_name='Puntualidad en entrega'
    )
    
    price_quality_ratio = models.IntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        verbose_name='Relación precio-calidad'
    )
    
    # Información adicional
    comments = models.TextField(blank=True, verbose_name='Comentarios internos')
    transaction_date = models.DateTimeField(verbose_name='Fecha de transacción')
    
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Fecha de creación')

    class Meta:
        verbose_name = 'Calificación de Proveedor'
        verbose_name_plural = 'Calificaciones de Proveedores'
        db_table = 'supplier_ratings'
        ordering = ['-created_at']
    
    def __str__(self):
        return f"Calificación de {self.supplier.name} - {self.created_at.date()}"
    
    @property
    def overall_score(self):
        """Calcula el puntaje general promedio"""
        scores = [self.product_quality, self.service, self.punctuality, self.price_quality_ratio]
        return sum(scores) / len(scores)