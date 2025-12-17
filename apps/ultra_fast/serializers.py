from rest_framework import serializers
from django.utils import timezone
from datetime import timedelta
from .models import UltraFastMovement, UltraFastExpiryRecord

class UltraFastMovementSerializer(serializers.ModelSerializer):
    time_remaining = serializers.FloatField(read_only=True)
    alert_level = serializers.CharField(read_only=True)
    is_expired = serializers.BooleanField(read_only=True)
    product_name = serializers.CharField(source='product.name', read_only=True)
    supplier_name = serializers.CharField(source='supplier.name', read_only=True)
    
    class Meta:
        model = UltraFastMovement
        fields = '__all__'
        read_only_fields = ('reception_datetime', 'current_quantity', 'created_at')

class UltraFastMovementCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = UltraFastMovement
        fields = ('product', 'supplier', 'quantity_received', 'initial_freshness_rating', 
                 'expiry_datetime', 'comments')
    
    def validate(self, data):
        product = data.get('product')
        
        # Validar que el producto sea ultra rápido
        if product.expiry_type != 'ultra_rapida':
            raise serializers.ValidationError({
                'product': 'Solo se permiten productos ultra rápidos.'
            })
        
        # Validar calificación de frescura
        freshness = data.get('initial_freshness_rating')
        if freshness and (freshness < 1 or freshness > 5):
            raise serializers.ValidationError({
                'initial_freshness_rating': 'La calificación de frescura debe estar entre 1 y 5.'
            })
        
        return data
    
    def create(self, validated_data):
        # Establecer fecha de caducidad si no se proporciona
        if not validated_data.get('expiry_datetime'):
            product = validated_data['product']
            if product.shelf_life_hours:
                validated_data['expiry_datetime'] = timezone.now() + timedelta(hours=product.shelf_life_hours)
        
        return super().create(validated_data)

class UltraFastMovementUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = UltraFastMovement
        fields = ('current_quantity', 'status', 'comments')
    
    def validate_current_quantity(self, value):
        if value < 0:
            raise serializers.ValidationError('La cantidad no puede ser negativa.')
        return value

class UltraFastExpiryRecordSerializer(serializers.ModelSerializer):
    movement_details = serializers.CharField(source='movement.__str__', read_only=True)
    
    class Meta:
        model = UltraFastExpiryRecord
        fields = '__all__'
        read_only_fields = ('registered_at',)

class UltraFastExpiryRecordCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = UltraFastExpiryRecord
        fields = ('movement', 'expired_quantity', 'motive', 'was_avoidable', 'avoidance_suggestions')
    
    def validate(self, data):
        movement = data.get('movement')
        expired_quantity = data.get('expired_quantity')
        
        # Validar que la cantidad caducada no sea mayor a la cantidad actual
        if expired_quantity > movement.current_quantity:
            raise serializers.ValidationError({
                'expired_quantity': f'La cantidad caducada no puede ser mayor a la cantidad actual ({movement.current_quantity}).'
            })
        
        return data
    
    def create(self, validated_data):
        # Actualizar el movimiento relacionado
        movement = validated_data['movement']
        expired_quantity = validated_data['expired_quantity']
        
        movement.current_quantity -= expired_quantity
        if movement.current_quantity <= 0:
            movement.status = 'caducado'
        movement.save()
        
        return super().create(validated_data)