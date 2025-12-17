from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend
from .models import QualityInspection, InspectionPhoto, QualityCertificate
from .serializers import (
    QualityInspectionSerializer, QualityInspectionCreateSerializer,
    QualityInspectionUpdateSerializer, QualityCertificateSerializer,
    QualityCertificateCreateSerializer, InspectionPhotoSerializer,
    InspectionPhotoCreateSerializer
)
from .permissions import CanManageQuality

class QualityInspectionViewSet(viewsets.ModelViewSet):
    queryset = QualityInspection.objects.all().order_by('-inspection_date')
    permission_classes = [CanManageQuality]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['result', 'product', 'supplier', 'inspector']
    search_fields = ['product__name', 'supplier__name', 'batch_number', 'observations']
    ordering_fields = ['inspection_date', 'created_at']
    
    def get_serializer_class(self):
        if self.action == 'create':
            return QualityInspectionCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return QualityInspectionUpdateSerializer
        return QualityInspectionSerializer
    
    def perform_create(self, serializer):
        serializer.save(inspector=self.request.user)
    
    @action(detail=True, methods=['post'])
    def add_photo(self, request, pk=None):
        """Agregar foto a la inspección"""
        inspection = self.get_object()
        serializer = InspectionPhotoCreateSerializer(data=request.data)
        
        if serializer.is_valid():
            serializer.save(inspection=inspection)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=True, methods=['post'])
    def generate_certificate(self, request, pk=None):
        """Generar certificado de calidad"""
        inspection = self.get_object()
        serializer = QualityCertificateCreateSerializer(data=request.data)
        
        if serializer.is_valid():
            # Verificar que no exista ya un certificado
            if hasattr(inspection, 'quality_certificate'):
                return Response(
                    {'error': 'Ya existe un certificado para esta inspección.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            certificate = serializer.save(inspection=inspection)
            return Response(
                QualityCertificateSerializer(certificate).data,
                status=status.HTTP_201_CREATED
            )
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class InspectionPhotoViewSet(viewsets.ModelViewSet):
    queryset = InspectionPhoto.objects.all().order_by('-uploaded_at')
    serializer_class = InspectionPhotoSerializer
    permission_classes = [CanManageQuality]
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['inspection']
    ordering_fields = ['uploaded_at']

class QualityCertificateViewSet(viewsets.ModelViewSet):
    queryset = QualityCertificate.objects.all().order_by('-issued_date')
    serializer_class = QualityCertificateSerializer
    permission_classes = [CanManageQuality]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['is_active', 'inspection__product']
    search_fields = ['certificate_number', 'inspection__product__name']
    ordering_fields = ['issued_date', 'valid_until']
    
    def get_serializer_class(self):
        if self.action == 'create':
            return QualityCertificateCreateSerializer
        return QualityCertificateSerializer
    
    @action(detail=True, methods=['post'])
    def deactivate(self, request, pk=None):
        """Desactivar certificado"""
        certificate = self.get_object()
        certificate.is_active = False
        certificate.save()
        
        return Response({'message': 'Certificado desactivado correctamente.'})