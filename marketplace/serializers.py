from rest_framework import serializers
from .models import Listing, Transaction, SwapRequest
from coupons.serializers import CouponSerializer
from accounts.serializers import UserSerializer


class ListingSerializer(serializers.ModelSerializer):
    coupon = serializers.SerializerMethodField()
    coupon_id = serializers.IntegerField(write_only=True)
    seller_name = serializers.CharField(source='seller.name', read_only=True)
    seller_trust_score = serializers.FloatField(source='seller.trust_score', read_only=True)

    class Meta:
        model = Listing
        fields = [
            'id', 'seller', 'seller_name', 'seller_trust_score',
            'coupon', 'coupon_id', 'listing_type', 'asking_price',
            'swap_for', 'original_value', 'views', 'status',
            'is_flash', 'created_at'
        ]
        read_only_fields = ['seller', 'views', 'is_flash', 'created_at']

    def get_coupon(self, obj):
        request = self.context.get('request')
        is_owner = request and request.user == obj.seller
        return {
            'id': obj.coupon.id,
            'brand': obj.coupon.brand,
            'title': obj.coupon.title,
            'category': obj.coupon.category,
            'discount_type': obj.coupon.discount_type,
            'discount_value': str(obj.coupon.discount_value),
            'description': obj.coupon.description,
            'expiry_date': obj.coupon.expiry_date,
            'days_until_expiry': max((obj.coupon.expiry_date - __import__('django.utils.timezone', fromlist=['timezone']).timezone.now()).days, 0),
            'code': obj.coupon.code if is_owner else '••••••••',
            'code_hidden': not is_owner,
        }

    def validate_coupon_id(self, value):
        from coupons.models import Coupon
        request = self.context['request']
        try:
            coupon = Coupon.objects.get(id=value, owner=request.user)
        except Coupon.DoesNotExist:
            raise serializers.ValidationError("Coupon not found or doesn't belong to you")
        if coupon.status != 'active':
            raise serializers.ValidationError("Only active coupons can be listed")
        return value


class TransactionSerializer(serializers.ModelSerializer):
    listing = ListingSerializer(read_only=True)
    buyer_name = serializers.CharField(source='buyer.name', read_only=True)
    seller_name = serializers.CharField(source='seller.name', read_only=True)

    class Meta:
        model = Transaction
        fields = [
            'id', 'buyer', 'buyer_name', 'seller', 'seller_name',
            'listing', 'amount', 'platform_fee', 'status', 'created_at'
        ]
        read_only_fields = ['buyer', 'seller', 'platform_fee', 'status', 'created_at']


class SwapRequestSerializer(serializers.ModelSerializer):
    requester_name = serializers.CharField(source='requester.name', read_only=True)
    offered_coupon_detail = CouponSerializer(source='offered_coupon', read_only=True)

    class Meta:
        model = SwapRequest
        fields = [
            'id', 'requester', 'requester_name', 'listing',
            'offered_coupon', 'offered_coupon_detail',
            'message', 'status', 'created_at'
        ]
        read_only_fields = ['requester', 'status', 'created_at']