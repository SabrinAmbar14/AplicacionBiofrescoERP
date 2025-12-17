from django.contrib import admin
from .models import Report, DashboardConfiguration

@admin.register(Report)
class ReportAdmin(admin.ModelAdmin):
    list_display = ('name', 'report_type', 'format', 'generated_by', 'generated_at', 'is_success')
    list_filter = ('report_type', 'format', 'is_success', 'generated_at')
    search_fields = ('name', 'description', 'generated_by__username')
    readonly_fields = ('generated_at',)
    
    fieldsets = (
        ('Información del Reporte', {
            'fields': ('name', 'report_type', 'description')
        }),
        ('Configuración', {
            'fields': ('parameters', 'format')
        }),
        ('Resultado', {
            'fields': ('generated_file', 'is_success', 'error_message')
        }),
        ('Metadata', {
            'fields': ('generated_by', 'generated_at')
        }),
    )

@admin.register(DashboardConfiguration)
class DashboardConfigurationAdmin(admin.ModelAdmin):
    list_display = ('role', 'created_at', 'updated_at')
    list_filter = ('role',)
    readonly_fields = ('created_at', 'updated_at')
    
    fieldsets = (
        ('Configuración General', {
            'fields': ('role',)
        }),
        ('Configuración de Widgets', {
            'fields': ('widgets_config',)
        }),
        ('Configuración de Métricas', {
            'fields': ('metrics_config',)
        }),
        ('Metadata', {
            'fields': ('created_at', 'updated_at')
        }),
    )