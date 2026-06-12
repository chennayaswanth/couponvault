from django.db import models
from accounts.models import User
from coupons.models import Coupon


class Listing(models.Model):
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('sold', 'Sold'),
        ('swapped', 'Swapped'),
        ('cancelled', 'Cancelled'),
        ('expired', 'Expired'),
    ]

    TYPE_CHOICES = [
        ('sell', 'Sell'),
        ('swap', 'Swap'),
        ('gift', 'Gift'),
    ]

    seller = models.ForeignKey(User, on_delete=models.CASCADE, related_name='listings')
    coupon = models.OneToOneField(Coupon, on_delete=models.CASCADE, related_name='listing')
    listing_type = models.CharField(max_length=10, choices=TYPE_CHOICES, default='sell')
    asking_price = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    swap_for = models.CharField(max_length=200, blank=True, help_text="What brand/category they want in return")
    original_value = models.DecimalField(max_digits=10, decimal_places=2)
    views = models.IntegerField(default=0)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active')
    is_flash = models.BooleanField(default=False, help_text="Last-hour auction listing")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'listings'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.seller.name} - {self.coupon.brand} ({self.listing_type})"


class Transaction(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('escrow', 'In Escrow'),
        ('completed', 'Completed'),
        ('refunded', 'Refunded'),
        ('disputed', 'Disputed'),
    ]

    buyer = models.ForeignKey(User, on_delete=models.CASCADE, related_name='purchases')
    seller = models.ForeignKey(User, on_delete=models.CASCADE, related_name='sales')
    listing = models.ForeignKey(Listing, on_delete=models.CASCADE)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    platform_fee = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    razorpay_order_id = models.CharField(max_length=100, blank=True)
    razorpay_payment_id = models.CharField(max_length=100, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'transactions'

    def __str__(self):
        return f"{self.buyer.name} bought from {self.seller.name} - ₹{self.amount}"


class SwapRequest(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('accepted', 'Accepted'),
        ('rejected', 'Rejected'),
        ('completed', 'Completed'),
    ]

    requester = models.ForeignKey(User, on_delete=models.CASCADE, related_name='swap_requests_sent')
    listing = models.ForeignKey(Listing, on_delete=models.CASCADE, related_name='swap_requests')
    offered_coupon = models.ForeignKey(Coupon, on_delete=models.CASCADE)
    message = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'swap_requests'

    def __str__(self):
        return f"Swap request by {self.requester.name}"