from django.shortcuts import render
from django.views.generic import TemplateView

# Authentication views
def login_view(request):
    """Login page view"""
    return render(request, 'login.html')

def dashboard_view(request):
    """Dashboard page view"""
    return render(request, 'dashboard.html')

# Module views
def users_view(request):
    """Users management page view"""
    return render(request, 'users.html')

def products_view(request):
    """Products page view"""
    return render(request, 'products.html')

def categories_view(request):
    """Categories management page view"""
    return render(request, 'categories.html')

def inventory_view(request):
    """Inventory page view"""
    return render(request, 'inventory.html')

def suppliers_view(request):
    """Suppliers page view"""
    return render(request, 'suppliers.html')

def ultra_fast_view(request):
    """Ultra fast products page view"""
    return render(request, 'ultra_fast.html')

def quality_view(request):
    """Quality control page view"""
    return render(request, 'quality.html')

def reports_view(request):
    """Reports page view"""
    return render(request, 'reports.html')

def alerts_view(request):
    """Alerts page view"""
    return render(request, 'alerts.html')
