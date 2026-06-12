import os
import logging
from celery import Celery

logger = logging.getLogger(__name__)

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

app = Celery('couponvault')
app.config_from_object('django.conf:settings', namespace='CELERY')

try:
    app.autodiscover_tasks()
except Exception as e:
    logger.warning(f'Celery task autodiscovery failed (Redis likely unavailable): {e}')