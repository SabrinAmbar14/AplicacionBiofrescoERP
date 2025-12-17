from rest_framework import serializers
from .models import QualityInspection, InspectionPhoto, QualityCertificate

class InspectionPhotoSerializer(serializers.ModelSerializer):
    class Meta:
        model = InspectionPhoto
        fields = '__all__'
        read_only_fields = ('uploaded_at',)

class QualityInspectionSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    supplier_name = serializers.CharField(source='supplier.name', read_only=True)
    inspector_name = serializers.CharField(source='inspector.get_full_name', read_only=True)
    has_certificate = serializers.BooleanField(read_only=True)
    photos = InspectionPhotoSerializer(many=True, read_only=True)
    
    class Meta:
        model = QualityInspection
        fields = '__all__'
        read_only_fields = ('inspection_date', 'created_at', 'inspector')

class QualityInspectionCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = QualityInspection
        fields = ('product', 'supplier', 'result', 'evaluation_criteria', 
                 'observations', 'batch_number', 'expiration_date')
    
    def validate_evaluation_criteria(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError('Los criterios de evaluación deben ser un objeto JSON.')
        return value

    def validate_result(self, value):
        """Normalizar diferentes variantes enviadas desde el frontend.
        Acepta 'no_conforme', 'no conforme', 'No Conforme' (case-insensitive) y las normaliza a 'no_conforme'.
        """
        if isinstance(value, str):
            val = value.strip().lower().replace(' ', '_')
            # Aceptar también la forma en español con mayúsculas o espacios
            if val == 'no_conforme' or val == 'no-conforme':
                return 'no_conforme'
            if val == 'conforme':
                return 'conforme'
            if val == 'condicional':
                return 'condicional'
        return value

class QualityInspectionUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = QualityInspection
        fields = ('result', 'evaluation_criteria', 'observations', 'batch_number', 'expiration_date')

    def validate_result(self, value):
        # Reuse the same normalization as create serializer
        if isinstance(value, str):
            val = value.strip().lower().replace(' ', '_')
            if val == 'no_conforme' or val == 'no-conforme':
                return 'no_conforme'
            if val == 'conforme':
                return 'conforme'
            if val == 'condicional':
                return 'condicional'
        return value

class QualityCertificateSerializer(serializers.ModelSerializer):
    inspection_details = serializers.CharField(source='inspection.__str__', read_only=True)
    product_name = serializers.CharField(source='inspection.product.name', read_only=True)
    
    class Meta:
        model = QualityCertificate
        fields = '__all__'
        read_only_fields = ('certificate_number', 'issued_date')

class QualityCertificateCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = QualityCertificate
        fields = ('inspection', 'valid_until', 'certificate_data')
    
    def validate(self, data):
        inspection = data.get('inspection')
        
        # Validar que la inspección tenga resultado conforme
        if inspection.result != 'conforme':
            raise serializers.ValidationError({
                'inspection': 'Solo se pueden generar certificados para inspecciones con resultado "Conforme".'
            })
        
        # Validar que no exista ya un certificado para esta inspección
        if hasattr(inspection, 'quality_certificate'):
            raise serializers.ValidationError({
                'inspection': 'Ya existe un certificado para esta inspección.'
            })
        
        return data

class InspectionPhotoCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = InspectionPhoto
        fields = ('inspection', 'photo', 'description')