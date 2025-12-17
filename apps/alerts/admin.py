from django.contrib import admin
from .models import Alert, AlertConfiguration

@admin.register(Alert)
class AlertAdmin(admin.ModelAdmin):
    list_display = ('title', 'alert_type', 'priority', 'recipient', 'is_read', 'is_resolved', 'created_at')
    list_filter = ('alert_type', 'priority', 'is_read', 'is_resolved', 'created_at')
    search_fields = ('title', 'message', 'recipient__username')
    readonly_fields = ('created_at', 'read_at', 'resolved_at')
    
    fieldsets = (
        ('Información de la Alerta', {
            'fields': ('alert_type', 'priority', 'title', 'message')
        }),
        ('Destinatario y Entidades', {
            'fields': ('recipient', 'related_product', 'related_supplier')
        }),
        ('Estado', {
            'fields': ('is_read', 'is_resolved', 'read_at', 'resolved_at')
        }),
        ('Metadata', {
            'fields': ('created_at',)
        }),
    )
    
    actions = ['mark_as_read', 'mark_as_resolved']
    
    def mark_as_read(self, request, queryset):
        updated = queryset.update(is_read=True)
        self.message_user(request, f'{updated} alertas marcadas como leídas.')
    mark_as_read.short_description = 'Marcar como leídas'
    
    def mark_as_resolved(self, request, queryset):
        updated = queryset.update(is_resolved=True)
        self.message_user(request, f'{updated} alertas marcadas como resueltas.')
    mark_as_resolved.short_description = 'Marcar como resueltas'

@admin.register(AlertConfiguration)
class AlertConfigurationAdmin(admin.ModelAdmin):
    list_display = ('alert_type', 'is_active', 'created_at', 'updated_at')
    list_filter = ('is_active', 'alert_type')
    search_fields = ('alert_type',)
    readonly_fields = ('created_at', 'updated_at')
    
    fieldsets = (
        ('Configuración General', {
            'fields': ('alert_type', 'is_active', 'recipient_roles')
        }),
        ('Configuración Específica', {
            'fields': ('config_data',)
        }),
        ('Metadata', {
            'fields': ('created_at', 'updated_at')
        }),
    )