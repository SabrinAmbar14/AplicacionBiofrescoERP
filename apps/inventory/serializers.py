from rest_framework import serializers
from .models import InventoryMovement
from apps.products.serializers import ProductSerializer

class InventoryMovementSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='product.name', read_only=True)
    product_code = serializers.CharField(source='product.code', read_only=True)
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)
    
    class Meta:
        model = InventoryMovement
        fields = '__all__'
        read_only_fields = ('movement_date', 'resulting_stock', 'user')

class InventoryMovementCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = InventoryMovement
        fields = ('product', 'movement_type', 'quantity', 'adjustment_reason', 
                 'adjustment_description', 'comments')
    
    def validate(self, data):
        product = data.get('product')
        movement_type = data.get('movement_type')
        quantity = data.get('quantity')
        
        # Validar que el producto sea normal o ultra-rápido
        if product.expiry_type not in ['normal', 'ultra_rapida', 'ultra_fast', None]:
            raise serializers.ValidationError({
                'product': 'Solo se permiten movimientos para productos normales o ultra-rápidos.'
            })
        
        # Validar que no haya salidas mayores al stock disponible
        if movement_type in ['salida', 'ajuste', 'merma'] and quantity > product.current_stock:
            raise serializers.ValidationError({
                'quantity': f'No hay suficiente stock. Stock disponible: {product.current_stock}'
            })
        
        # Validar que los ajustes tengan motivo
        if movement_type == 'ajuste' and not data.get('adjustment_reason'):
            raise serializers.ValidationError({
                'adjustment_reason': 'Los ajustes deben tener un motivo.'
            })
        
        return data

class InventoryMovementUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = InventoryMovement
        fields = ('comments',)
        # Solo permitir actualizar comentarios