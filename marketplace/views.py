from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.utils import timezone
from decimal import Decimal
from .models import Listing, Transaction, SwapRequest
from .serializers import ListingSerializer, TransactionSerializer, SwapRequestSerializer
from coupons.models import Coupon
from notifications.models import Notification


class ListingListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        listings = Listing.objects.filter(status='active')

        category = request.query_params.get('category')
        if category:
            listings = listings.filter(coupon__category=category)

        brand = request.query_params.get('brand')
        if brand:
            listings = listings.filter(coupon__brand__icontains=brand)

        listing_type = request.query_params.get('type')
        if listing_type:
            listings = listings.filter(listing_type=listing_type)

        max_price = request.query_params.get('max_price')
        if max_price:
            listings = listings.filter(asking_price__lte=max_price)

        serializer = ListingSerializer(listings, many=True, context={'request': request})
        return Response({
            'count': listings.count(),
            'listings': serializer.data
        })

    def post(self, request):
        serializer = ListingSerializer(data=request.data, context={'request': request})
        if serializer.is_valid():
            coupon_id = serializer.validated_data.pop('coupon_id')
            coupon = Coupon.objects.get(id=coupon_id, owner=request.user)

            coupon.status = 'listed'
            coupon.save()

            listing = serializer.save(seller=request.user, coupon=coupon)
            return Response(
                ListingSerializer(listing, context={'request': request}).data,
                status=status.HTTP_201_CREATED
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class ListingDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        try:
            listing = Listing.objects.get(pk=pk)
            listing.views += 1
            listing.save()
            serializer = ListingSerializer(listing, context={'request': request})
            return Response(serializer.data)
        except Listing.DoesNotExist:
            return Response({'error': 'Listing not found'}, status=status.HTTP_404_NOT_FOUND)

    def delete(self, request, pk):
        try:
            listing = Listing.objects.get(pk=pk, seller=request.user)
            listing.coupon.status = 'active'
            listing.coupon.save()
            listing.delete()
            return Response({'message': 'Listing removed'}, status=status.HTTP_204_NO_CONTENT)
        except Listing.DoesNotExist:
            return Response({'error': 'Listing not found'}, status=status.HTTP_404_NOT_FOUND)


class FlashListingsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from datetime import timedelta
        deadline = timezone.now() + timedelta(hours=24)
        listings = Listing.objects.filter(
            status='active',
            coupon__expiry_date__lte=deadline,
            coupon__expiry_date__gte=timezone.now()
        )
        serializer = ListingSerializer(listings, many=True, context={'request': request})
        return Response({
            'count': listings.count(),
            'flash_listings': serializer.data
        })


class TransactionListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        transactions = (
            Transaction.objects.filter(buyer=request.user) |
            Transaction.objects.filter(seller=request.user)
        ).order_by('-created_at')

        serializer = TransactionSerializer(transactions, many=True)
        return Response({
            'count': transactions.count(),
            'transactions': serializer.data
        })

    def post(self, request):
        listing_id = request.data.get('listing_id')
        try:
            listing = Listing.objects.get(id=listing_id, status='active')
        except Listing.DoesNotExist:
            return Response(
                {'error': 'Listing not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        if listing.seller == request.user:
            return Response(
                {'error': 'You cannot buy your own listing'},
                status=status.HTTP_400_BAD_REQUEST
            )

        platform_fee = round(float(listing.asking_price) * 0.05, 2)

        # Create transaction
        transaction = Transaction.objects.create(
            buyer=request.user,
            seller=listing.seller,
            listing=listing,
            amount=listing.asking_price,
            platform_fee=platform_fee,
            status='completed'
        )

        # Update listing and coupon status
        listing.status = 'sold'
        listing.save()
        listing.coupon.status = 'used'
        listing.coupon.save()

        # Add money to seller wallet
        seller_earnings = Decimal(str(listing.asking_price)) - Decimal(str(platform_fee))
        listing.seller.wallet_balance += seller_earnings
        listing.seller.save()

        # Notify seller
        Notification.objects.create(
            user=listing.seller,
            notification_type='coupon_sold',
            title='Your coupon was sold!',
            message=f'Your {listing.coupon.brand} coupon "{listing.coupon.code}" sold for ₹{listing.asking_price}. ₹{seller_earnings:.2f} added to your wallet after platform fee.'
        )

        # Notify buyer
        Notification.objects.create(
            user=request.user,
            notification_type='payment_received',
            title='Purchase successful!',
            message=f'You bought {listing.coupon.brand} coupon "{listing.coupon.code}" for ₹{listing.asking_price}. Check your wallet for the code.'
        )

        serializer = TransactionSerializer(transaction)
        return Response({
            'message': 'Purchase successful! Coupon is now yours.',
            'transaction': serializer.data
        }, status=status.HTTP_201_CREATED)


class SwapRequestView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        swap_requests = SwapRequest.objects.filter(
            listing__seller=request.user,
            status='pending'
        )
        serializer = SwapRequestSerializer(swap_requests, many=True)
        return Response({
            'count': swap_requests.count(),
            'swap_requests': serializer.data
        })

    def post(self, request):
        serializer = SwapRequestSerializer(data=request.data)
        if serializer.is_valid():
            listing = serializer.validated_data['listing']
            offered_coupon = serializer.validated_data['offered_coupon']

            if listing.seller == request.user:
                return Response(
                    {'error': 'Cannot swap with your own listing'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if offered_coupon.owner != request.user:
                return Response(
                    {'error': 'Offered coupon does not belong to you'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            swap = serializer.save(requester=request.user)
            return Response({
                'message': 'Swap request sent!',
                'swap': SwapRequestSerializer(swap).data
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)