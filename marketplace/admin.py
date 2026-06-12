from django.contrib import admin
from .models import Listing, Transaction, SwapRequest

@admin.register(Listing)
class ListingAdmin(admin.ModelAdmin):
    list_display = ['coupon', 'seller', 'listing_type', 'asking_price', 'status']
    list_filter = ['listing_type', 'status']

@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = ['buyer', 'seller', 'amount', 'platform_fee', 'status', 'created_at']
    list_filter = ['status']

@admin.register(SwapRequest)
class SwapRequestAdmin(admin.ModelAdmin):
    list_display = ['requester', 'listing', 'status', 'created_at']