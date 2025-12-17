from django.contrib import admin
from .models import Category, Product
from apps.suppliers.models import Supplier

@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'created_at')
    search_fields = ('name',)
    list_filter = ('created_at',)

@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ('code', 'name', 'category', 'expiry_type', 'unit', 'current_stock', 'suppliers_list', 'is_active')
    list_filter = ('expiry_type', 'category', 'is_active', 'unit')
    search_fields = ('code', 'name', 'description')
    readonly_fields = ('created_at', 'updated_at')
    
    fieldsets = (
        ('Información Básica', {
            'fields': ('code', 'name', 'category', 'description', 'unit', 'suppliers_list')
        }),
        ('Configuración de Caducidad', {
            'fields': ('expiry_type', 'shelf_life_hours')
        }),
        ('Control de Stock (Solo Productos Normales)', {
            'fields': ('current_stock', 'min_stock'),
            'classes': ('collapse',)
        }),
        ('Estado', {
            'fields': ('is_active', 'created_at', 'updated_at')
        }),
    )

    def suppliers_list(self, obj):
        return ', '.join([s.name for s in obj.suppliers.all()])
    suppliers_list.short_description = 'Proveedores'