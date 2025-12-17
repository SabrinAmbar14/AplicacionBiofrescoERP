from django.contrib import admin
from .models import UltraFastMovement, UltraFastExpiryRecord

@admin.register(UltraFastMovement)
class UltraFastMovementAdmin(admin.ModelAdmin):
    list_display = ('product', 'supplier', 'quantity_received', 'current_quantity', 
                   'initial_freshness_rating', 'status', 'reception_datetime', 'time_remaining_display')
    list_filter = ('status', 'supplier', 'reception_datetime', 'product')
    search_fields = ('product__name', 'supplier__name', 'comments')
    readonly_fields = ('reception_datetime', 'current_quantity', 'time_remaining', 'alert_level')
    
    fieldsets = (
        ('Información del Producto', {
            'fields': ('product', 'supplier', 'initial_freshness_rating')
        }),
        ('Cantidades', {
            'fields': ('quantity_received', 'current_quantity')
        }),
        ('Fechas y Tiempos', {
            'fields': ('reception_datetime', 'expiry_datetime', 'time_remaining', 'alert_level')
        }),
        ('Estado', {
            'fields': ('status', 'comments')
        }),
    )
    
    def time_remaining_display(self, obj):
        return f"{obj.time_remaining} horas"
    time_remaining_display.short_description = 'Tiempo Restante'
    time_remaining_display.admin_order_field = 'expiry_datetime'

@admin.register(UltraFastExpiryRecord)
class UltraFastExpiryRecordAdmin(admin.ModelAdmin):
    list_display = ('movement', 'expired_quantity', 'motive', 'was_avoidable', 'registered_at')
    list_filter = ('motive', 'was_avoidable', 'registered_at')
    search_fields = ('movement__product__name', 'avoidance_suggestions')
    readonly_fields = ('registered_at',)
    
    fieldsets = (
        ('Información de Caducidad', {
            'fields': ('movement', 'expired_quantity', 'motive')
        }),
        ('Análisis', {
            'fields': ('was_avoidable', 'avoidance_suggestions')
        }),
        ('Metadata', {
            'fields': ('registered_by', 'registered_at')
        }),
    )