import re
from datetime import datetime
import logging

logger = logging.getLogger(__name__)

# Try to load EasyOCR — may fail on low-memory hosts
try:
    import easyocr
    import numpy as np
    reader = easyocr.Reader(['en'], verbose=False)
    OCR_AVAILABLE = True
except Exception as e:
    logger.warning(f'EasyOCR not available: {e}. OCR features will be disabled.')
    reader = None
    OCR_AVAILABLE = False


def extract_coupon_data(image_path):
    if not OCR_AVAILABLE:
        return {'error': 'OCR service is not available on this server. Please enter coupon details manually.'}

    try:
        results = reader.readtext(image_path, detail=0)
        text_lines = [line.strip() for line in results if line.strip()]
        full_text = ' '.join(text_lines)

        extracted = {
            'raw_text': text_lines,
            'code': extract_code(text_lines, full_text),
            'brand': extract_brand(text_lines),
            'discount': extract_discount(full_text),
            'expiry_date': extract_expiry(full_text),
        }
        return extracted

    except Exception as e:
        return {'error': str(e)}


def extract_code(lines, full_text):
    # Pattern 1: Look for code on the line AFTER a label
    label_keywords = ['voucher code', 'coupon code', 'promo code', 'code', 'use code']
    for i, line in enumerate(lines):
        if any(keyword in line.lower() for keyword in label_keywords):
            # Check next line for the actual code
            if i + 1 < len(lines):
                next_line = lines[i + 1].strip()
                # Skip "Copy Code" type lines
                if len(next_line) >= 4 and not any(w in next_line.lower() for w in ['copy', 'click', 'tap', 'apply']):
                    return next_line.upper()

    # Pattern 2: Labelled inline (e.g. "Code: SAVE20")
    label_pattern = re.compile(
        r'(?:code|coupon|promo|voucher|offer)\s*[:\-]?\s*([A-Z0-9]{4,20})',
        re.IGNORECASE
    )
    match = label_pattern.search(full_text)
    if match:
        candidate = match.group(1).upper()
        if candidate not in ['CODE', 'COPY']:
            return candidate

    # Pattern 3: Standalone alphanumeric code (mix of letters and numbers, 6+ chars)
    code_pattern = re.compile(r'\b([A-Z0-9]{6,20})\b')
    skip_words = {'VOUCHER', 'COUPON', 'DISCOUNT', 'EXPIRES', 'MINIMUM', 'MAXIMUM', 'PAYMENT', 'METHOD'}
    for line in lines:
        matches = code_pattern.findall(line.upper())
        for candidate in matches:
            # Strong indicator: mix of letters AND numbers
            has_letters = any(c.isalpha() for c in candidate)
            has_numbers = any(c.isdigit() for c in candidate)
            if has_letters and has_numbers and candidate not in skip_words:
                return candidate

    return ''


def extract_brand(lines):
    # Common Indian brands
    known_brands = [
        'swiggy', 'zomato', 'amazon', 'flipkart', 'myntra', 'meesho',
        'bigbasket', 'blinkit', 'zepto', 'nykaa', 'ajio', 'snapdeal',
        'paytm', 'phonepe', 'gpay', 'uber', 'ola', 'rapido',
        'bookmyshow', 'makemytrip', 'cleartrip', 'irctc',
        'dominos', 'mcdonalds', 'kfc', 'subway', 'pizzahut'
    ]

    for line in lines:
        line_lower = line.lower()
        for brand in known_brands:
            if brand in line_lower:
                return brand.capitalize()

    # Return first line as brand if nothing matched
    if lines:
        return lines[0].strip()
    return ''


def extract_discount(full_text):
    # Match patterns like "20% off", "flat ₹100", "₹500 off", "50% discount"
    patterns = [
        r'(\d+)\s*%\s*(?:off|discount|cashback)',
        r'(?:flat|upto|up to)?\s*(?:rs\.?|₹|inr)?\s*(\d+)\s*(?:off|discount|cashback)',
        r'(?:rs\.?|₹|inr)\s*(\d+)',
        r'(\d+)\s*%',
    ]

    for pattern in patterns:
        match = re.search(pattern, full_text, re.IGNORECASE)
        if match:
            return match.group(0).strip()

    return ''


def extract_expiry(full_text):
    # Match various date formats
    date_patterns = [
        # "valid till 15 Jun 2026", "expires 15/06/2026"
        r'(?:valid\s*(?:till|until|upto|through)|expires?(?:s|d)?(?:\s*on)?|expiry\s*(?:date)?)\s*[:\-]?\s*'
        r'(\d{1,2}[\s/\-\.]\w{2,9}[\s/\-\.]\d{2,4}|\d{1,2}[\s/\-]\d{1,2}[\s/\-]\d{2,4}|\w{3,9}[\s,]+\d{1,2}[\s,]+\d{4})',
        # Standalone dates
        r'\b(\d{1,2}[\-/]\d{1,2}[\-/]\d{2,4})\b',
        r'\b(\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+\d{4})\b',
        r'\b((?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+\d{1,2},?\s+\d{4})\b',
    ]

    for pattern in date_patterns:
        match = re.search(pattern, full_text, re.IGNORECASE)
        if match:
            date_str = match.group(1).strip()
            parsed = parse_date(date_str)
            if parsed:
                return parsed.isoformat()

    return None


def parse_date(date_str):
    formats = [
        '%d/%m/%Y', '%d-%m-%Y', '%d.%m.%Y',
        '%d %b %Y', '%d %B %Y',
        '%b %d, %Y', '%B %d, %Y',
        '%d/%m/%y', '%d-%m-%y',
        '%m/%d/%Y',
    ]

    date_str = re.sub(r'\s+', ' ', date_str).strip()

    for fmt in formats:
        try:
            return datetime.strptime(date_str, fmt)
        except ValueError:
            continue

    return None