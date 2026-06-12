from django.contrib import admin
from .models import Coupon, CouponScan, PublicCoupon


@admin.register(Coupon)
class CouponAdmin(admin.ModelAdmin):
    list_display = ['brand', 'code', 'owner', 'discount_value', 'expiry_date', 'status']
    list_filter = ['category', 'status', 'brand']
    search_fields = ['code', 'brand', 'owner__name']


@admin.register(PublicCoupon)
class PublicCouponAdmin(admin.ModelAdmin):
    list_display = ['brand', 'code', 'discount_value', 'expiry_date', 'upvotes', 'times_added', 'is_verified']
    list_filter = ['category', 'is_verified']
    search_fields = ['brand', 'code']
    list_editable = ['is_verified']