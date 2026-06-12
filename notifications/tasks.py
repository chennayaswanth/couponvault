from celery import shared_task
from django.utils import timezone
from datetime import timedelta
from coupons.models import Coupon
from .models import Notification


@shared_task
def check_expiring_coupons():
    now = timezone.now()
    notifications_created = 0

    # Check for coupons expiring in 1, 2, and 3 days
    for days in [1, 2, 3]:
        deadline_start = now + timedelta(days=days) - timedelta(hours=1)
        deadline_end = now + timedelta(days=days) + timedelta(hours=1)

        expiring_coupons = Coupon.objects.filter(
            expiry_date__gte=deadline_start,
            expiry_date__lte=deadline_end,
            status='active'
        )

        for coupon in expiring_coupons:
            # Avoid duplicate notifications
            already_notified = Notification.objects.filter(
                user=coupon.owner,
                notification_type='expiry_warning',
                message__contains=coupon.code,
            ).exists()

            if not already_notified:
                Notification.objects.create(
                    user=coupon.owner,
                    notification_type='expiry_warning',
                    title=f'Coupon expiring in {days} day{"s" if days > 1 else ""}!',
                    message=f'Your {coupon.brand} coupon "{coupon.code}" expires in {days} day{"s" if days > 1 else ""}. Use it or list it on the marketplace!'
                )
                notifications_created += 1

    return f'{notifications_created} expiry notifications created'


@shared_task
def mark_expired_coupons():
    now = timezone.now()
    expired = Coupon.objects.filter(
        expiry_date__lt=now,
        status='active'
    )
    count = expired.count()
    expired.update(status='expired')
    return f'{count} coupons marked as expired'


@shared_task
def send_flash_deal_alerts():
    now = timezone.now()
    deadline = now + timedelta(hours=24)

    from marketplace.models import Listing
    flash_listings = Listing.objects.filter(
        status='active',
        coupon__expiry_date__lte=deadline,
        coupon__expiry_date__gte=now
    )

    from accounts.models import User
    all_users = User.objects.filter(is_active=True)
    notifications_created = 0

    for listing in flash_listings:
        for user in all_users:
            if user != listing.seller:
                already_notified = Notification.objects.filter(
                    user=user,
                    notification_type='flash_deal',
                    message__contains=listing.coupon.code
                ).exists()

                if not already_notified:
                    Notification.objects.create(
                        user=user,
                        notification_type='flash_deal',
                        title='Flash Deal Alert!',
                        message=f'{listing.coupon.brand} coupon expiring soon — grab it for ₹{listing.asking_price}!'
                    )
                    notifications_created += 1

    return f'{notifications_created} flash deal alerts sent'