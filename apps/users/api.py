from rest_framework import viewsets, status, mixins
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from django.contrib.auth import login, logout
from rest_framework_simplejwt.tokens import RefreshToken
from drf_spectacular.utils import extend_schema, extend_schema_view, OpenApiParameter, OpenApiExample
from drf_spectacular.types import OpenApiTypes
from .models import User
from .serializers import (
    UserSerializer, UserCreateSerializer, 
    UserUpdateSerializer, LoginSerializer
)
from .permissions import IsAdministrator, IsOwnerOrAdministrator
from rest_framework.views import APIView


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
    retrieve=extend_schema(
        summary="Obtener usuario",
        description="Obtener información de un usuario específico"
    ),
    create=extend_schema(
        summary="Crear usuario",
        description="Crear un nuevo usuario en el sistema"
    ),
    update=extend_schema(
        summary="Actualizar usuario",
        description="Actualizar completamente un usuario"
    ),
    partial_update=extend_schema(
        summary="Actualización parcial de usuario",
        description="Actualizar parcialmente un usuario"
    ),
    destroy=extend_schema(
        summary="Eliminar usuario",
        description="Eliminar un usuario del sistema"
    ),
)
class UserViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdministrator]
    serializer_class = UserSerializer
    lookup_field = 'id'
    
    def get_queryset(self):
        # ✅ SOLUCIÓN: Verificar si es una vista fake de Swagger
        if getattr(self, 'swagger_fake_view', False):
            return User.objects.none()
        return User.objects.all().order_by('-created_at')
    
    def get_serializer_class(self):
        if self.action == 'create':
            return UserCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return UserUpdateSerializer
        return UserSerializer

    @extend_schema(
        summary="Obtener usuario actual",
        description="Retorna la información del usuario autenticado",
        responses=UserSerializer
    )
    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def me(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)
    
    @extend_schema(
        summary="Actualizar usuario actual",
        description="Actualizar la información del usuario autenticado",
        request=UserUpdateSerializer,
        responses=UserSerializer
    )
    @action(detail=False, methods=['put', 'patch'], permission_classes=[IsAuthenticated])
    def update_me(self, request):
        serializer = UserUpdateSerializer(
            request.user, 
            data=request.data, 
            partial=True
        )
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @extend_schema(
        summary="Listar roles disponibles",
        description="Devuelve la lista de roles disponibles en el sistema",
        responses={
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
        }
    )
    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def roles(self, request):
        """Devuelve la lista de roles disponibles (clave, etiqueta en español)."""
        choices = [{'key': k, 'label': v} for k, v in User.ROLE_CHOICES]
        return Response(choices)


# ✅ SOLUCIÓN: AuthViewSet CORREGIDO - Usando GenericViewSet con mixins
@extend_schema_view(
    login=extend_schema(
        summary="Iniciar sesión",
        description="Autenticar usuario y obtener sesión",
        request=LoginSerializer,
        responses={
            200: OpenApiTypes.OBJECT
        }
    ),
    logout=extend_schema(
        summary="Cerrar sesión",
        description="Cerrar la sesión del usuario actual",
        responses={
            200: OpenApiTypes.OBJECT
        }
    )
)
class AuthViewSet(viewsets.GenericViewSet):  # ✅ CAMBIADO: ViewSet → GenericViewSet
    permission_classes = [AllowAny]
    serializer_class = LoginSerializer  # ✅ AGREGADO: serializer_class obligatorio
    
    @extend_schema(
        request=LoginSerializer,
        responses={
            200: {
                'type': 'object',
                'properties': {
                    'user': UserSerializer,
                    'message': {'type': 'string'}
                }
            }
        }
    )
    @action(detail=False, methods=['post'])
    def login(self, request):
        serializer = self.get_serializer(data=request.data)
        if serializer.is_valid():
            user = serializer.validated_data['user']
            login(request, user)
            user_serializer = UserSerializer(user)
            return Response({
                'user': user_serializer.data,
                'message': 'Login exitoso'
            })
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @extend_schema(
        responses={
            200: {
                'type': 'object',
                'properties': {
                    'message': {'type': 'string'}
                }
            }
        }
    )
    @action(detail=False, methods=['post'], permission_classes=[IsAuthenticated])
    def logout(self, request):
        # Si el cliente envía el refresh token, lo invalida (blacklist).
        refresh_token = request.data.get('refresh')
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except Exception:
                return Response({'message': 'Refresh token inválido o ya invalidado.'}, status=status.HTTP_400_BAD_REQUEST)
        # También llamar a logout del framework por si hay sesiones activas.
        logout(request)
        return Response({'message': 'Logout exitoso'})