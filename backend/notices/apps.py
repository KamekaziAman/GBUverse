from django.apps import AppConfig


class NoticesConfig(AppConfig):
    name = 'notices'

    def ready(self):
        from .sync import start_periodic_sync_scheduler
        start_periodic_sync_scheduler()
