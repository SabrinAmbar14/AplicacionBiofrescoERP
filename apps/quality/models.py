from django.db import models
from apps.products.models import Product
from apps.suppliers.models import Supplier
from apps.users.models import User

class QualityInspection(models.Model):
    RESULT_CHOICES = [
        ('conforme', 'Conforme'),
        ('no_conforme', 'No Conforme'),
        ('condicional', 'Condicional'),
    ]
    
    # Relaciones
    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name='quality_inspections',
        verbose_name='Producto'
    )
    
    supplier = models.ForeignKey(
        Supplier,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='quality_inspections',
        verbose_name='Proveedor (opcional)'
    )
    
    inspector = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        limit_choices_to={'role__in': ['admin', 'gerente', 'calidad']},
        verbose_name='Inspector'
    )
    
    # Resultados
    result = models.CharField(
        max_length=20,
        choices=RESULT_CHOICES,
        verbose_name='Resultado'
    )
    
    # Criterios de evaluación (almacenados como JSON)
    evaluation_criteria = models.JSONField(
        default=dict,
        verbose_name='Criterios de evaluación'
    )
    
    # Observaciones y evidencia
    observations = models.TextField(
        blank=True,
        verbose_name='Observaciones'
    )
    
    # Metadata
    inspection_date = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha de inspección'
    )
    
    batch_number = models.CharField(
        max_length=100,
        blank=True,
        verbose_name='Número de lote'
    )
    
    expiration_date = models.DateField(
        null=True,
        blank=True,
        verbose_name='Fecha de caducidad'
    )
    
    created_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha de creación'
    )

    class Meta:
        verbose_name = 'Inspección de Calidad'
        verbose_name_plural = 'Inspecciones de Calidad'
        db_table = 'quality_inspections'
        ordering = ['-inspection_date']
    
    def __str__(self):
        return f"Inspección {self.product.name} - {self.get_result_display()} - {self.inspection_date.date()}"
    
    @property
    def has_certificate(self):
        """Verifica si tiene certificado generado"""
        return hasattr(self, 'quality_certificate')

class InspectionPhoto(models.Model):
    inspection = models.ForeignKey(
        QualityInspection,
        on_delete=models.CASCADE,
        related_name='photos',
        verbose_name='Inspección'
    )
    
    photo = models.ImageField(
        upload_to='quality_inspections/%Y/%m/%d/',
        verbose_name='Foto de evidencia'
    )
    
    description = models.CharField(
        max_length=200,
        blank=True,
        verbose_name='Descripción'
    )
    
    uploaded_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha de subida'
    )

    class Meta:
        verbose_name = 'Foto de Inspección'
        verbose_name_plural = 'Fotos de Inspección'
        db_table = 'inspection_photos'
    
    def __str__(self):
        return f"Foto - {self.inspection.product.name} - {self.uploaded_at.date()}"

class QualityCertificate(models.Model):
    inspection = models.OneToOneField(
        QualityInspection,
        on_delete=models.CASCADE,
        related_name='quality_certificate',
        verbose_name='Inspección'
    )
    
    certificate_number = models.CharField(
        max_length=50,
        unique=True,
        verbose_name='Número de certificado'
    )
    
    issued_date = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha de emisión'
    )
    
    valid_until = models.DateField(
        verbose_name='Válido hasta'
    )
    
    certificate_data = models.JSONField(
        default=dict,
        verbose_name='Datos del certificado'
    )
    
    pdf_file = models.FileField(
        upload_to='quality_certificates/%Y/%m/%d/',
        null=True,
        blank=True,
        verbose_name='Archivo PDF'
    )
    
    is_active = models.BooleanField(
        default=True,
        verbose_name='Activo'
    )

    class Meta:
        verbose_name = 'Certificado de Calidad'
        verbose_name_plural = 'Certificados de Calidad'
        db_table = 'quality_certificates'
        ordering = ['-issued_date']
    
    def __str__(self):
        return f"Certificado {self.certificate_number} - {self.inspection.product.name}"
    
    def save(self, *args, **kwargs):
        # Generar número de certificado si no existe
        if not self.certificate_number:
            from django.utils import timezone
            date_str = timezone.now().strftime('%Y%m%d')
            last_cert = QualityCertificate.objects.filter(
                certificate_number__startswith=f'CERT-{date_str}'
            ).order_by('certificate_number').last()
            
            if last_cert:
                last_num = int(last_cert.certificate_number.split('-')[-1])
                new_num = last_num + 1
            else:
                new_num = 1
            
            self.certificate_number = f'CERT-{date_str}-{new_num:04d}'
        
        super().save(*args, **kwargs)