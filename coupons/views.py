from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from django.utils import timezone
from datetime import timedelta
from .models import Coupon, CouponScan, PublicCoupon
from .serializers import CouponSerializer, CouponScanSerializer, PublicCouponSerializer


class CouponListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        coupons = Coupon.objects.filter(owner=request.user)

        category = request.query_params.get('category')
        if category:
            coupons = coupons.filter(category=category)

        status_filter = request.query_params.get('status')
        if status_filter:
            coupons = coupons.filter(status=status_filter)

        brand = request.query_params.get('brand')
        if brand:
            coupons = coupons.filter(brand__icontains=brand)

        serializer = CouponSerializer(coupons, many=True)
        return Response({
            'count': coupons.count(),
            'coupons': serializer.data
        })

    def post(self, request):
        serializer = CouponSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(owner=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class CouponDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get_object(self, pk, user):
        try:
            return Coupon.objects.get(pk=pk, owner=user)
        except Coupon.DoesNotExist:
            return None

    def get(self, request, pk):
        coupon = self.get_object(pk, request.user)
        if not coupon:
            return Response({'error': 'Coupon not found'}, status=status.HTTP_404_NOT_FOUND)
        serializer = CouponSerializer(coupon)
        return Response(serializer.data)

    def put(self, request, pk):
        coupon = self.get_object(pk, request.user)
        if not coupon:
            return Response({'error': 'Coupon not found'}, status=status.HTTP_404_NOT_FOUND)
        serializer = CouponSerializer(coupon, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        coupon = self.get_object(pk, request.user)
        if not coupon:
            return Response({'error': 'Coupon not found'}, status=status.HTTP_404_NOT_FOUND)
        coupon.delete()
        return Response({'message': 'Coupon deleted'}, status=status.HTTP_204_NO_CONTENT)


class ExpiringCouponsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        days = int(request.query_params.get('days', 3))
        deadline = timezone.now() + timedelta(days=days)
        coupons = Coupon.objects.filter(
            owner=request.user,
            expiry_date__lte=deadline,
            expiry_date__gte=timezone.now(),
            status='active'
        )
        serializer = CouponSerializer(coupons, many=True)
        return Response({
            'count': coupons.count(),
            'expiring_within_days': days,
            'coupons': serializer.data
        })


class CouponScanView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = CouponScanSerializer(data=request.data)
        if serializer.is_valid():
            scan = serializer.save(user=request.user)
            return Response({
                'message': 'Image uploaded. OCR processing will begin shortly.',
                'scan_id': scan.id
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


# ── PUBLIC COUPON DISCOVERY ──

class PublicCouponListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        now = timezone.now()
        coupons = PublicCoupon.objects.filter(expiry_date__gte=now)

        # Search by brand or keyword
        search = request.query_params.get('search')
        if search:
            coupons = coupons.filter(brand__icontains=search) | \
                      coupons.filter(title__icontains=search) | \
                      coupons.filter(description__icontains=search)

        # Filter by category
        category = request.query_params.get('category')
        if category:
            coupons = coupons.filter(category=category)

        # Filter by brand
        brand = request.query_params.get('brand')
        if brand:
            coupons = coupons.filter(brand__icontains=brand)

        serializer = PublicCouponSerializer(coupons, many=True)
        return Response({
            'count': coupons.count(),
            'coupons': serializer.data
        })

    def post(self, request):
        serializer = PublicCouponSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(submitted_by=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class PublicCouponAddToWalletView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            public_coupon = PublicCoupon.objects.get(pk=pk)
        except PublicCoupon.DoesNotExist:
            return Response({'error': 'Coupon not found'}, status=status.HTTP_404_NOT_FOUND)

        # Check if user already has this coupon
        already_exists = Coupon.objects.filter(
            owner=request.user,
            code=public_coupon.code
        ).exists()

        if already_exists:
            return Response(
                {'error': 'This coupon is already in your wallet'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Add to wallet
        coupon = Coupon.objects.create(
            owner=request.user,
            title=public_coupon.title,
            brand=public_coupon.brand,
            code=public_coupon.code,
            description=public_coupon.description,
            category=public_coupon.category,
            discount_type=public_coupon.discount_type,
            discount_value=public_coupon.discount_value,
            min_order_value=public_coupon.min_order_value,
            expiry_date=public_coupon.expiry_date,
        )

        # Increment times_added
        public_coupon.times_added += 1
        public_coupon.save()

        serializer = CouponSerializer(coupon)
        return Response({
            'message': f'{public_coupon.brand} coupon added to your wallet!',
            'coupon': serializer.data
        }, status=status.HTTP_201_CREATED)


class PublicCouponUpvoteView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            coupon = PublicCoupon.objects.get(pk=pk)
            coupon.upvotes += 1
            coupon.save()
            return Response({'upvotes': coupon.upvotes})
        except PublicCoupon.DoesNotExist:
            return Response({'error': 'Coupon not found'}, status=status.HTTP_404_NOT_FOUND)