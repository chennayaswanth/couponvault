from django.db import models
from accounts.models import User


class Notification(models.Model):
    TYPE_CHOICES = [
        ('expiry_warning', 'Expiry Warning'),
        ('coupon_sold', 'Coupon Sold'),
        ('swap_request', 'Swap Request'),
        ('swap_accepted', 'Swap Accepted'),
        ('payment_received', 'Payment Received'),
        ('flash_deal', 'Flash Deal Alert'),
        ('system', 'System'),
    ]

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notifications')
    notification_type = models.CharField(max_length=30, choices=TYPE_CHOICES)
    title = models.CharField(max_length=200)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'notifications'
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.name} - {self.title}"