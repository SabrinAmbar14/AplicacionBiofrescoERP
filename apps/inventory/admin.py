from django.contrib import admin
from .models import InventoryMovement

@admin.register(InventoryMovement)
class InventoryMovementAdmin(admin.ModelAdmin):
    list_display = ('product', 'movement_type', 'quantity', 'resulting_stock', 'user', 'movement_date')
    list_filter = ('movement_type', 'adjustment_reason', 'movement_date')
    search_fields = ('product__name', 'product__code', 'user__username')
    readonly_fields = ('movement_date', 'resulting_stock')
    
    fieldsets = (
        ('Información del Movimiento', {
            'fields': ('product', 'user', 'movement_type', 'quantity')
        }),
        ('Información de Ajuste (solo para ajustes)', {
            'fields': ('adjustment_reason', 'adjustment_description'),
            'classes': ('collapse',)
        }),
        ('Comentarios', {
            'fields': ('comments',)
        }),
        ('Metadata', {
            'fields': ('resulting_stock', 'movement_date')
        }),
    )
    
    def get_fieldsets(self, request, obj=None):
        fieldsets = super().get_fieldsets(request, obj)
        # Ocultar campos de ajuste si no es un ajuste
        if obj and obj.movement_type != 'ajuste':
            fieldsets = [fieldsets[0], fieldsets[2], fieldsets[3]]
        return fieldsets