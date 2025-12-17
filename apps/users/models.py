from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models

class UserManager(BaseUserManager):
    """Manager personalizado para el modelo User"""
    
    def create_user(self, username, email=None, password=None, **extra_fields):
        """Crear usuario normal"""
        if not username:
            raise ValueError('El usuario debe tener un username')
        
        email = self.normalize_email(email) if email else None
        user = self.model(username=username, email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user
    
    def create_superuser(self, username, email=None, password=None, **extra_fields):
        """Crear superusuario con rol admin"""
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('role', 'admin')  # CRÍTICO: establecer rol admin
        
        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')
        
        return self.create_user(username, email, password, **extra_fields)

class User(AbstractUser):
    ROLE_CHOICES = [
        ('admin', 'Administrador'),
        ('manager', 'Gerente de Operaciones'),
        ('warehouse', 'Operador de Bodega'),
        ('purchasing', 'Encargado de Compras'),
        ('quality', 'Inspector de Calidad'),
    ]
    
    role = models.CharField(
        max_length=20,
        choices=ROLE_CHOICES,
        default='admin',
        verbose_name='Rol'
    )
    
    objects = UserManager()  # CRÍTICO: usar nuestro manager personalizado
    
    department = models.CharField(
        max_length=100,
        blank=True,
        verbose_name='Departamento'
    )
    
    phone = models.CharField(
        max_length=20,
        blank=True,
        verbose_name='Teléfono'
    )
    
    is_active = models.BooleanField(
        default=True,
        verbose_name='Activo'
    )
    
    created_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name='Fecha de creación'
    )
    
    updated_at = models.DateTimeField(
        auto_now=True,
        verbose_name='Fecha de actualización'
    )

    class Meta:
        verbose_name = 'Usuario'
        verbose_name_plural = 'Usuarios'
        db_table = 'users'
    
    def __str__(self):
        return f"{self.username} - {self.get_role_display()}"
    
    @property
    def is_administrator(self):
        return self.role == 'admin'
    
    @property
    def is_manager(self):
        return self.role == 'manager'
    
    @property
    def is_warehouse_operator(self):
        return self.role == 'warehouse'
    
    @property
    def is_purchasing_manager(self):
        return self.role == 'purchasing'
    
    @property
    def is_quality_inspector(self):
        return self.role == 'quality'