from django.urls import path
from . import views

urlpatterns = [
    path('scan/', views.OCRScanView.as_view(), name='ocr-scan'),
]