from django.contrib import admin
from .models import QualityInspection, InspectionPhoto, QualityCertificate

class InspectionPhotoInline(admin.TabularInline):
    model = InspectionPhoto
    extra = 1
    readonly_fields = ('uploaded_at',)

@admin.register(QualityInspection)
class QualityInspectionAdmin(admin.ModelAdmin):
    list_display = ('product', 'supplier', 'inspector', 'result', 'inspection_date', 'has_certificate_display')
    list_filter = ('result', 'inspection_date', 'product', 'supplier')
    search_fields = ('product__name', 'supplier__name', 'batch_number', 'observations')
    readonly_fields = ('inspection_date', 'created_at')
    inlines = [InspectionPhotoInline]
    
    fieldsets = (
        ('Información General', {
            'fields': ('product', 'supplier', 'inspector', 'batch_number', 'expiration_date')
        }),
        ('Resultados de Inspección', {
            'fields': ('result', 'evaluation_criteria', 'observations')
        }),
        ('Metadata', {
            'fields': ('inspection_date', 'created_at')
        }),
    )
    
    def has_certificate_display(self, obj):
        return 'Sí' if obj.has_certificate else 'No'
    has_certificate_display.short_description = 'Tiene Certificado'
    has_certificate_display.admin_order_field = 'quality_certificate'

@admin.register(InspectionPhoto)
class InspectionPhotoAdmin(admin.ModelAdmin):
    list_display = ('inspection', 'description', 'uploaded_at')
    list_filter = ('uploaded_at',)
    search_fields = ('inspection__product__name', 'description')
    readonly_fields = ('uploaded_at',)

@admin.register(QualityCertificate)
class QualityCertificateAdmin(admin.ModelAdmin):
    list_display = ('certificate_number', 'inspection', 'issued_date', 'valid_until', 'is_active')
    list_filter = ('is_active', 'issued_date', 'valid_until')
    search_fields = ('certificate_number', 'inspection__product__name')
    readonly_fields = ('certificate_number', 'issued_date')
    
    fieldsets = (
        ('Información del Certificado', {
            'fields': ('inspection', 'certificate_number', 'issued_date', 'valid_until', 'is_active')
        }),
        ('Datos del Certificado', {
            'fields': ('certificate_data', 'pdf_file')
        }),
    )