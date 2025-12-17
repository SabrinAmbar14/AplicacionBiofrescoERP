from rest_framework import serializers
from .models import Supplier, SupplierRating

class SupplierRatingSerializer(serializers.ModelSerializer):
    overall_score = serializers.FloatField(read_only=True)
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)
    
    class Meta:
        model = SupplierRating
        fields = '__all__'
        read_only_fields = ('created_at', 'overall_score', 'user')

class SupplierSerializer(serializers.ModelSerializer):
    average_rating = serializers.FloatField(read_only=True)
    total_transactions = serializers.IntegerField(read_only=True)
    supplied_products_names = serializers.SerializerMethodField()
    
    class Meta:
        model = Supplier
        fields = '__all__'
        read_only_fields = ('created_at', 'updated_at')
    
    def get_supplied_products_names(self, obj):
        return [product.name for product in obj.supplied_products.all()]

class SupplierCreateSerializer(serializers.ModelSerializer):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Import here to avoid circular dependency
        from apps.products.models import Product
        # Make supplied_products optional
        self.fields['supplied_products'].required = False
        self.fields['supplied_products'].queryset = Product.objects.all()
    
    class Meta:
        model = Supplier
        fields = '__all__'

class SupplierUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Supplier
        exclude = ('created_at',)

class SupplierDetailSerializer(SupplierSerializer):
    recent_ratings = serializers.SerializerMethodField()
    
    def get_recent_ratings(self, obj):
        recent_ratings = obj.ratings.all()[:5]  # Últimas 5 calificaciones
        return SupplierRatingSerializer(recent_ratings, many=True).data