import os
import tempfile
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser
from coupons.models import CouponScan, Coupon
from .ocr import extract_coupon_data


class OCRScanView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        image = request.FILES.get('image')
        if not image:
            return Response(
                {'error': 'No image provided'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Save to temp file for OCR processing
        suffix = os.path.splitext(image.name)[1]
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            for chunk in image.chunks():
                tmp.write(chunk)
            tmp_path = tmp.name

        try:
            # Run OCR
            result = extract_coupon_data(tmp_path)

            if 'error' in result:
                return Response(
                    {'error': result['error']},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR
                )

            # Save scan record
            scan = CouponScan.objects.create(
                user=request.user,
                image=image,
                extracted_code=result.get('code', ''),
                extracted_brand=result.get('brand', ''),
                extracted_discount=result.get('discount', ''),
                extracted_expiry=result.get('expiry_date'),
                is_processed=True
            )

            return Response({
                'message': 'Scan successful',
                'scan_id': scan.id,
                'extracted': {
                    'code': result.get('code', ''),
                    'brand': result.get('brand', ''),
                    'discount': result.get('discount', ''),
                    'expiry_date': result.get('expiry_date'),
                    'raw_text': result.get('raw_text', []),
                },
                'hint': 'Use these extracted values to create a coupon via POST /api/coupons/'
            }, status=status.HTTP_201_CREATED)

        finally:
            # Clean up temp file
            os.unlink(tmp_path)