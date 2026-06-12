from django.urls import path
from . import views

urlpatterns = [
    path('listings/', views.ListingListCreateView.as_view(), name='listing-list-create'),
    path('listings/<int:pk>/', views.ListingDetailView.as_view(), name='listing-detail'),
    path('listings/flash/', views.FlashListingsView.as_view(), name='flash-listings'),
    path('transactions/', views.TransactionListView.as_view(), name='transaction-list'),
    path('swap/', views.SwapRequestView.as_view(), name='swap-request'),
]