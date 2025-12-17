from django.contrib import admin
from .models import Notification, NotificationTemplate, EmailLog

@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ('title', 'notification_type', 'priority', 'recipient', 'is_read', 'is_sent', 'created_at')
    list_filter = ('notification_type', 'priority', 'is_read', 'is_sent', 'created_at')
    search_fields = ('title', 'message', 'recipient__username')
    readonly_fields = ('created_at', 'sent_at', 'read_at')
    
    fieldsets = (
        ('Información de la Notificación', {
            'fields': ('notification_type', 'priority', 'title', 'message')
        }),
        ('Acción', {
            'fields': ('action_url', 'action_text', 'additional_data')
        }),
        ('Destinatario', {
            'fields': ('recipient',)
        }),
        ('Programación', {
            'fields': ('scheduled_for',)
        }),
        ('Estado', {
            'fields': ('is_read', 'is_sent', 'read_at', 'sent_at')
        }),
        ('Metadata', {
            'fields': ('created_at',)
        }),
    )
    
    actions = ['mark_as_read', 'mark_as_sent']
    
    def mark_as_read(self, request, queryset):
        updated = queryset.update(is_read=True)
        self.message_user(request, f'{updated} notificaciones marcadas como leídas.')
    mark_as_read.short_description = 'Marcar como leídas'
    
    def mark_as_sent(self, request, queryset):
        updated = queryset.update(is_sent=True)
        self.message_user(request, f'{updated} notificaciones marcadas como enviadas.')
    mark_as_sent.short_description = 'Marcar como enviadas'

@admin.register(NotificationTemplate)
class NotificationTemplateAdmin(admin.ModelAdmin):
    list_display = ('name', 'template_type', 'is_active', 'send_email', 'send_in_app', 'updated_at')
    list_filter = ('is_active', 'template_type', 'send_email', 'send_in_app')
    search_fields = ('name', 'subject', 'template_type')
    readonly_fields = ('created_at', 'updated_at')
    
    fieldsets = (
        ('Información de la Plantilla', {
            'fields': ('name', 'template_type', 'is_active')
        }),
        ('Contenido', {
            'fields': ('subject', 'message_template', 'available_variables')
        }),
        ('Configuración de Envío', {
            'fields': ('send_email', 'send_in_app')
        }),
        ('Metadata', {
            'fields': ('created_at', 'updated_at')
        }),
    )

@admin.register(EmailLog)
class EmailLogAdmin(admin.ModelAdmin):
    list_display = ('to_email', 'subject', 'status', 'sent_at', 'created_at')
    list_filter = ('status', 'sent_at', 'created_at')
    search_fields = ('to_email', 'subject', 'error_message')
    readonly_fields = ('created_at', 'sent_at', 'delivered_at')
    
    fieldsets = (
        ('Información del Email', {
            'fields': ('to_email', 'subject', 'body')
        }),
        ('Estado y Tracking', {
            'fields': ('status', 'error_message', 'sent_at', 'delivered_at')
        }),
        ('Relaciones', {
            'fields': ('notification',)
        }),
        ('Metadata', {
            'fields': ('created_at',)
        }),
    )