from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import UserViewSet, MeAPIView

router = DefaultRouter()
router.register(r'users', UserViewSet, basename='users')

urlpatterns = [
    path('', include(router.urls)),
    path('me/', MeAPIView.as_view(), name='me'),
]