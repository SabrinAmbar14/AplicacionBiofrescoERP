from django.contrib import admin
from .models import Supplier, SupplierRating

@admin.register(Supplier)
class SupplierAdmin(admin.ModelAdmin):
    list_display = ('name', 'contact_person', 'email', 'phone', 'is_active', 'created_at')
    list_filter = ('is_active', 'created_at')
    search_fields = ('name', 'contact_person', 'email')
    filter_horizontal = ('supplied_products',)
    readonly_fields = ('created_at', 'updated_at')
    
    fieldsets = (
        ('Información de Contacto', {
            'fields': ('name', 'contact_person', 'email', 'phone', 'address')
        }),
        ('Productos', {
            'fields': ('supplied_products',)
        }),
        ('Estado', {
            'fields': ('is_active', 'created_at', 'updated_at')
        }),
    )

@admin.register(SupplierRating)
class SupplierRatingAdmin(admin.ModelAdmin):
    list_display = ('supplier', 'user', 'overall_score', 'transaction_date', 'created_at')
    list_filter = ('transaction_date', 'created_at')
    search_fields = ('supplier__name', 'user__username')
    readonly_fields = ('created_at', 'overall_score')
    
    fieldsets = (
        ('Información General', {
            'fields': ('supplier', 'user', 'transaction_date')
        }),
        ('Calificaciones', {
            'fields': ('product_quality', 'service', 'punctuality', 'price_quality_ratio')
        }),
        ('Comentarios', {
            'fields': ('comments',)
        }),
        ('Metadata', {
            'fields': ('overall_score', 'created_at')
        }),
    )