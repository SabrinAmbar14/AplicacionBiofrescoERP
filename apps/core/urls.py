from django.urls import path
from . import views

urlpatterns = [
    # Authentication
    path('', views.login_view, name='login'),
    path('dashboard.html', views.dashboard_view, name='dashboard'),
    
    # Module pages
    path('users.html', views.users_view, name='users'),
    path('products.html', views.products_view, name='products'),
    path('categories.html', views.categories_view, name='categories'),
    path('inventory.html', views.inventory_view, name='inventory'),
    path('suppliers.html', views.suppliers_view, name='suppliers'),
    path('ultra-fast.html', views.ultra_fast_view, name='ultra_fast'),
    path('quality.html', views.quality_view, name='quality'),
    path('reports.html', views.reports_view, name='reports'),
    path('alerts.html', views.alerts_view, name='alerts'),
]
