from django.db import models

class Category(models.Model):
    name = models.CharField(max_length=100, verbose_name='Nombre')
    description = models.TextField(blank=True, verbose_name='Descripción')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Fecha de creación')
    
    class Meta:
        verbose_name = 'Categoría'
        verbose_name_plural = 'Categorías'
        db_table = 'categories'
    
    def __str__(self):
        return self.name

class Product(models.Model):
    EXPIRY_TYPE_CHOICES = [
        ('normal', 'Normal'),
        ('ultra_rapida', 'Ultra Rápida'),
    ]
    
    UNIT_CHOICES = [
        ('kg', 'Kilogramos'),
        ('g', 'Gramos'),
        ('lb', 'Libras'),
        ('unidad', 'Unidad'),
        ('caja', 'Caja'),
        ('pack', 'Pack'),
    ]
    
    # Datos básicos
    code = models.CharField(max_length=50, unique=True, verbose_name='Código')
    name = models.CharField(max_length=200, verbose_name='Nombre')
    category = models.ForeignKey(
        Category, 
        on_delete=models.PROTECT, 
        related_name='products',
        verbose_name='Categoría'
    )
    
    # Tipo de caducidad
    expiry_type = models.CharField(
        max_length=20,
        choices=EXPIRY_TYPE_CHOICES,
        default='normal',
        verbose_name='Tipo de caducidad'
    )
    
    # Unidad de medida
    unit = models.CharField(
        max_length=20,
        choices=UNIT_CHOICES,
        default='kg',
        verbose_name='Unidad de medida'
    )
    
    # Para productos normales
    current_stock = models.DecimalField(
        max_digits=10, 
        decimal_places=2, 
        default=0,
        verbose_name='Stock actual'
    )
    
    min_stock = models.DecimalField(
        max_digits=10, 
        decimal_places=2, 
        default=0,
        verbose_name='Stock mínimo'
    )

    # Precio de venta
    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        verbose_name='Precio'
    )
    
    # Para productos ultra-rápidos
    shelf_life_hours = models.IntegerField(
        null=True, 
        blank=True,
        verbose_name='Horas de vida útil'
    )
    
    # Información adicional
    description = models.TextField(blank=True, verbose_name='Descripción')
    is_active = models.BooleanField(default=True, verbose_name='Activo')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Fecha de creación')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='Fecha de actualización')

    class Meta:
        verbose_name = 'Producto'
        verbose_name_plural = 'Productos'
        db_table = 'products'
        ordering = ['name']
    
    def __str__(self):
        return f"{self.code} - {self.name}"
    
    @property
    def is_normal_product(self):
        return self.expiry_type == 'normal'
    
    @property
    def is_ultra_fast_product(self):
        return self.expiry_type == 'ultra_rapida'
    
    @property
    def needs_replenishment(self):
        """Verifica si el producto necesita reposición (solo para productos normales)"""
        if self.is_normal_product:
            return self.current_stock <= self.min_stock
        return False