from rest_framework import serializers
from .models import Category, Product
from apps.suppliers.models import Supplier
from rest_framework.fields import SkipField
from rest_framework.relations import PrimaryKeyRelatedField

class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = '__all__'

class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    needs_replenishment = serializers.BooleanField(read_only=True)
    suppliers = serializers.SerializerMethodField()
    
    class Meta:
        model = Product
        fields = '__all__'
        read_only_fields = ('created_at', 'updated_at')

    def get_suppliers(self, obj):
        # Retornar lista simple de proveedores asociados: id y name
        return [{'id': s.id, 'name': s.name} for s in obj.suppliers.all()]

class ProductCreateSerializer(serializers.ModelSerializer):
    # Permitir asociar proveedores al crear/actualizar un producto
    suppliers = serializers.PrimaryKeyRelatedField(queryset=Supplier.objects.all(), many=True, required=False)

    class Meta:
        model = Product
        fields = '__all__'
    
    def validate(self, data):
        expiry_type = data.get('expiry_type')
        shelf_life_hours = data.get('shelf_life_hours')
        
        # Validar que productos ultra-rápidos tengan horas de vida útil
        if expiry_type == 'ultra_rapida' and not shelf_life_hours:
            raise serializers.ValidationError({
                'shelf_life_hours': 'Los productos ultra-rápidos deben tener horas de vida útil definidas.'
            })
        
        # Validar que productos normales no tengan horas de vida útil
        if expiry_type == 'normal' and shelf_life_hours:
            raise serializers.ValidationError({
                'shelf_life_hours': 'Los productos normales no deben tener horas de vida útil.'
            })
        
        return data

    def create(self, validated_data):
        suppliers = validated_data.pop('suppliers', None)
        # Crear producto
        product = super().create(validated_data)
        # Asignar proveedores si vienen
        if suppliers is not None:
            try:
                product.suppliers.set(suppliers)
            except Exception:
                pass
        return product

class ProductUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        exclude = ('created_at',)
        read_only_fields = ('code', 'expiry_type')
    # Aceptar proveedores en update
    suppliers = serializers.PrimaryKeyRelatedField(queryset=Supplier.objects.all(), many=True, required=False)

    def update(self, instance, validated_data):
        suppliers = validated_data.pop('suppliers', None)
        product = super().update(instance, validated_data)
        if suppliers is not None:
            try:
                product.suppliers.set(suppliers)
            except Exception:
                pass
        return product