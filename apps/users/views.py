from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView
from drf_spectacular.utils import extend_schema, extend_schema_view, OpenApiParameter

from .models import User
from .serializers import (
    UserSerializer, UserCreateSerializer, 
    UserUpdateSerializer, CustomTokenObtainPairSerializer
)
from .permissions import IsAdministrator


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer


class MeAPIView(APIView):
    permission_classes = [IsAuthenticated]
    
    @extend_schema(
        summary="Obtener información del usuario actual",
        description="Retorna la información del usuario autenticado",
        responses=UserSerializer
    )
    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)


@extend_schema_view(
    list=extend_schema(
        summary="Listar usuarios",
        description="Obtener lista de todos los usuarios (solo administradores)",
        parameters=[
            OpenApiParameter(name='ordering', description='Ordenar por campo', required=False),
        ]
    ),
    retrieve=extend_schema(summary="Obtener usuario"),
    create=extend_schema(summary="Crear usuario"),
    update=extend_schema(summary="Actualizar usuario"),
    partial_update=extend_schema(summary="Actualización parcial de usuario"),
    destroy=extend_schema(summary="Eliminar usuario"),
)
class UserViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdministrator]
    serializer_class = UserSerializer
    lookup_field = 'id'
    
    def get_queryset(self):
        if getattr(self, 'swagger_fake_view', False):
            return User.objects.none()
        return User.objects.all().order_by('-created_at')
    
    def get_serializer_class(self):
        if self.action == 'create':
            return UserCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return UserUpdateSerializer
        return UserSerializer

    @extend_schema(responses=UserSerializer)
    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def me(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)
    
    @extend_schema(request=UserUpdateSerializer, responses=UserSerializer)
    @action(detail=False, methods=['put', 'patch'], permission_classes=[IsAuthenticated])
    def update_me(self, request):
        serializer = UserUpdateSerializer(request.user, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @extend_schema(responses={
        200: {
            'type': 'array',
            'items': {
                'type': 'object',
                'properties': {
                    'key': {'type': 'string'},
                    'label': {'type': 'string'}
                }
            }
        }
    })
    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def roles(self, request):
        choices = [{'key': k, 'label': v} for k, v in User.ROLE_CHOICES]
        return Response(choices)


# ✅ ELIMINAR AuthViewSet - Ya no es necesario con JWT
# El login/logout se maneja con los endpoints de JWT