from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Avg, Count
from .models import Supplier, SupplierRating
from .serializers import (
    SupplierSerializer, SupplierCreateSerializer,
    SupplierUpdateSerializer, SupplierDetailSerializer,
    SupplierRatingSerializer
)
from .permissions import CanManageSuppliers
from django.db import transaction
import traceback

class SupplierViewSet(viewsets.ModelViewSet):
    queryset = Supplier.objects.all().order_by('name')
    permission_classes = [CanManageSuppliers]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['is_active']
    search_fields = ['name', 'contact_person', 'email']
    ordering_fields = ['name', 'created_at', 'average_rating']
    
    def get_serializer_class(self):
        if self.action == 'create':
            return SupplierCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return SupplierUpdateSerializer
        elif self.action == 'retrieve':
            return SupplierDetailSerializer
        return SupplierSerializer
    
    def get_queryset(self):
        queryset = super().get_queryset()
        
        # Anotar con promedio de calificaciones y contar transacciones
        queryset = queryset.annotate(
            avg_rating=(Avg('ratings__product_quality') + 
                        Avg('ratings__service') + 
                        Avg('ratings__punctuality') + 
                        Avg('ratings__price_quality_ratio')) / 4,
            total_ratings=Count('ratings')
        )
        
        # Filtrar por rating mínimo
        min_rating = self.request.query_params.get('min_rating')
        if min_rating:
            try:
                min_rating = float(min_rating)
                queryset = queryset.filter(avg_rating__gte=min_rating)
            except ValueError:
                pass
        
        return queryset

    def create(self, request, *args, **kwargs):
        """Override create to capture and return detailed errors during create.
        This helps debugging server-side exceptions (e.g. JSON serialization issues)
        while creating related objects. Uses a transaction savepoint and rolls back
        on error to avoid partial writes.
        """
        import logging
        logger = logging.getLogger(__name__)
        
        logger.info(f"[SupplierViewSet.create] Received data: {request.data}")
        
        serializer = self.get_serializer(data=request.data)
        if not serializer.is_valid():
            logger.error(f"[SupplierViewSet.create] Validation errors: {serializer.errors}")
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        
        try:
            with transaction.atomic():
                self.perform_create(serializer)
                logger.info(f"[SupplierViewSet.create] Supplier created successfully: {serializer.data}")
        except Exception as e:
            tb = traceback.format_exc()
            logger.error(f"[SupplierViewSet.create] Exception: {str(e)}\n{tb}")
            # Return condensed traceback to help debugging in development
            return Response({
                "detail": "Error al crear Supplier en el servidor",
                "error": str(e),
                "traceback": tb.splitlines()[-60:]
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        headers = self.get_success_headers(serializer.data)
        return Response(serializer.data, status=status.HTTP_201_CREATED, headers=headers)
    
    @action(detail=True, methods=['get'])
    def ratings(self, request, pk=None):
        """Obtener todas las calificaciones de un proveedor"""
        supplier = self.get_object()
        ratings = supplier.ratings.all().order_by('-created_at')
        page = self.paginate_queryset(ratings)
        
        if page is not None:
            serializer = SupplierRatingSerializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = SupplierRatingSerializer(ratings, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def add_rating(self, request, pk=None):
        """Agregar una nueva calificación al proveedor"""
        supplier = self.get_object()
        serializer = SupplierRatingSerializer(data=request.data)
        
        if serializer.is_valid():
            serializer.save(supplier=supplier, user=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class SupplierRatingViewSet(viewsets.ModelViewSet):
    queryset = SupplierRating.objects.all().order_by('-created_at')
    serializer_class = SupplierRatingSerializer
    permission_classes = [CanManageSuppliers]
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['supplier', 'user']
    ordering_fields = ['created_at', 'overall_score']
    
    def perform_create(self, serializer):
        serializer.save(user=self.request.user)