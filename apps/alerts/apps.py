from django.apps import AppConfig

class AlertsConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.alerts'

    def ready(self):
        # import signals to connect handlers
        try:
            from . import signals  # noqa: F401
        except Exception:
            pass
    verbose_name = 'Alertas'