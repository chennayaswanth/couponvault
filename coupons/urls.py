from django.urls import path
from . import views

urlpatterns = [
    path('', views.CouponListCreateView.as_view(), name='coupon-list-create'),
    path('<int:pk>/', views.CouponDetailView.as_view(), name='coupon-detail'),
    path('scan/', views.CouponScanView.as_view(), name='coupon-scan'),
    path('expiring/', views.ExpiringCouponsView.as_view(), name='expiring-coupons'),

    # Public coupon discovery
    path('public/', views.PublicCouponListView.as_view(), name='public-coupon-list'),
    path('public/<int:pk>/add/', views.PublicCouponAddToWalletView.as_view(), name='public-coupon-add'),
    path('public/<int:pk>/upvote/', views.PublicCouponUpvoteView.as_view(), name='public-coupon-upvote'),
]