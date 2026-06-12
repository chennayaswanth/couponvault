from django.db import models
from accounts.models import User


class Coupon(models.Model):
    CATEGORY_CHOICES = [
        ('food', 'Food & Dining'),
        ('shopping', 'Shopping'),
        ('electronics', 'Electronics'),
        ('fashion', 'Fashion'),
        ('travel', 'Travel'),
        ('entertainment', 'Entertainment'),
        ('grocery', 'Grocery'),
        ('other', 'Other'),
    ]

    STATUS_CHOICES = [
        ('active', 'Active'),
        ('used', 'Used'),
        ('expired', 'Expired'),
        ('listed', 'Listed for Sale'),
        ('swapped', 'Swapped'),
    ]

    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name='coupons')
    title = models.CharField(max_length=200)
    brand = models.CharField(max_length=100)
    code = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='other')
    discount_type = models.CharField(max_length=20, choices=[('percent', 'Percentage'), ('flat', 'Flat Amount')], default='percent')
    discount_value = models.DecimalField(max_digits=10, decimal_places=2)
    min_order_value = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    max_discount = models.DecimalField(max_digits=10, decimal_places=2, blank=True, null=True)
    expiry_date = models.DateTimeField()
    image = models.ImageField(upload_to='coupons/', blank=True, null=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active')
    is_verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'coupons'
        ordering = ['expiry_date']
        constraints = [
            models.UniqueConstraint(
                fields=['owner', 'code'],
                name='unique_coupon_code_per_user'
            )
        ]

    def __str__(self):
        return f"{self.brand} - {self.code}"


class CouponScan(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    image = models.ImageField(upload_to='scans/')
    extracted_code = models.CharField(max_length=100, blank=True)
    extracted_expiry = models.DateTimeField(blank=True, null=True)
    extracted_brand = models.CharField(max_length=100, blank=True)
    extracted_discount = models.CharField(max_length=50, blank=True)
    is_processed = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'coupon_scans'

    def __str__(self):
        return f"Scan by {self.user.name} - {self.created_at}"
class PublicCoupon(models.Model):
    CATEGORY_CHOICES = [
        ('food', 'Food & Dining'),
        ('shopping', 'Shopping'),
        ('electronics', 'Electronics'),
        ('fashion', 'Fashion'),
        ('travel', 'Travel'),
        ('entertainment', 'Entertainment'),
        ('grocery', 'Grocery'),
        ('other', 'Other'),
    ]

    title = models.CharField(max_length=200)
    brand = models.CharField(max_length=100)
    code = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='other')
    discount_type = models.CharField(
        max_length=20,
        choices=[('percent', 'Percentage'), ('flat', 'Flat Amount')],
        default='percent'
    )
    discount_value = models.DecimalField(max_digits=10, decimal_places=2)
    min_order_value = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    expiry_date = models.DateTimeField()
    submitted_by = models.ForeignKey(
        User, on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='submitted_coupons'
    )
    is_verified = models.BooleanField(default=False)
    upvotes = models.IntegerField(default=0)
    times_added = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'public_coupons'
        ordering = ['-upvotes', 'expiry_date']

    def __str__(self):
        return f"{self.brand} - {self.code} (public)"    