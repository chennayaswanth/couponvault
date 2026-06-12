from rest_framework import serializers
from django.utils import timezone
from .models import Coupon, CouponScan, PublicCoupon


class CouponSerializer(serializers.ModelSerializer):
    owner_name = serializers.CharField(source='owner.name', read_only=True)
    is_expired = serializers.SerializerMethodField()
    days_until_expiry = serializers.SerializerMethodField()

    class Meta:
        model = Coupon
        fields = [
            'id', 'owner', 'owner_name', 'title', 'brand', 'code',
            'description', 'category', 'discount_type', 'discount_value',
            'min_order_value', 'max_discount', 'expiry_date', 'image',
            'status', 'is_verified', 'is_expired', 'days_until_expiry',
            'created_at'
        ]
        read_only_fields = ['owner', 'is_verified', 'created_at']

    def get_is_expired(self, obj):
        return obj.expiry_date < timezone.now()

    def get_days_until_expiry(self, obj):
        delta = obj.expiry_date - timezone.now()
        return max(delta.days, 0)


class CouponScanSerializer(serializers.ModelSerializer):
    class Meta:
        model = CouponScan
        fields = ['id', 'image', 'extracted_code', 'extracted_expiry',
                  'extracted_brand', 'extracted_discount', 'is_processed', 'created_at']
        read_only_fields = ['extracted_code', 'extracted_expiry',
                           'extracted_brand', 'extracted_discount', 'is_processed']


class PublicCouponSerializer(serializers.ModelSerializer):
    submitted_by_name = serializers.CharField(source='submitted_by.name', read_only=True)
    is_expired = serializers.SerializerMethodField()
    days_until_expiry = serializers.SerializerMethodField()

    class Meta:
        model = PublicCoupon
        fields = [
            'id', 'title', 'brand', 'code', 'description',
            'category', 'discount_type', 'discount_value',
            'min_order_value', 'expiry_date', 'submitted_by_name',
            'is_verified', 'upvotes', 'times_added',
            'is_expired', 'days_until_expiry', 'created_at'
        ]
        read_only_fields = ['submitted_by', 'upvotes', 'times_added', 'created_at']

    def get_is_expired(self, obj):
        return obj.expiry_date < timezone.now()

    def get_days_until_expiry(self, obj):
        delta = obj.expiry_date - timezone.now()
        return max(delta.days, 0)