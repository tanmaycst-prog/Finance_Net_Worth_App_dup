from fastapi import FastAPI, APIRouter, HTTPException, Depends, File, UploadFile, Form
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict
import uuid
from datetime import datetime, timezone, timedelta
import jwt
from passlib.context import CryptContext
from emergentintegrations.llm.chat import LlmChat, UserMessage, FileContentWithMimeType
import base64
import io
from PIL import Image
import tempfile
import httpx
import asyncio
from decimal import Decimal
import random
import re
import secrets

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
security = HTTPBearer()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
JWT_SECRET = os.environ.get('JWT_SECRET', 'fallback-secret-for-dev')
ALGORITHM = "HS256"

# LLM Integration
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')

# Supported currencies
SUPPORTED_CURRENCIES = {
    "USD": {"name": "US Dollar", "symbol": "$"},
    "EUR": {"name": "Euro", "symbol": "€"},
    "GBP": {"name": "British Pound", "symbol": "£"},
    "JPY": {"name": "Japanese Yen", "symbol": "¥"},
    "CAD": {"name": "Canadian Dollar", "symbol": "C$"},
    "AUD": {"name": "Australian Dollar", "symbol": "A$"},
    "CHF": {"name": "Swiss Franc", "symbol": "CHF"},
    "CNY": {"name": "Chinese Yuan", "symbol": "¥"},
    "INR": {"name": "Indian Rupee", "symbol": "₹"},
    "KRW": {"name": "South Korean Won", "symbol": "₩"},
    "SGD": {"name": "Singapore Dollar", "symbol": "S$"},
    "NZD": {"name": "New Zealand Dollar", "symbol": "NZ$"},
    "MXN": {"name": "Mexican Peso", "symbol": "$"},
    "BRL": {"name": "Brazilian Real", "symbol": "R$"},
    "ZAR": {"name": "South African Rand", "symbol": "R"},
}

# Exchange rate cache
exchange_rate_cache = {}
cache_timestamp = None
CACHE_DURATION = 3600  # 1 hour in seconds

# Asset and Liability Categories
ASSET_CATEGORIES = {
    "cash": {"name": "Cash & Cash Equivalents", "description": "Physical cash, checking accounts, savings accounts"},
    "real_estate": {"name": "Real Estate", "description": "Primary residence, investment properties, land"},
    "investments": {"name": "Investments", "description": "Stocks, bonds, mutual funds, ETFs"},
    "retirement": {"name": "Retirement Accounts", "description": "401(k), IRA, pension funds"},
    "vehicles": {"name": "Vehicles", "description": "Cars, motorcycles, boats, aircraft"},
    "valuables": {"name": "Valuables & Collectibles", "description": "Jewelry, art, antiques, collectibles"},
    "business": {"name": "Business Interests", "description": "Business equity, partnerships"},
    "other_assets": {"name": "Other Assets", "description": "Personal property, equipment, other valuable items"}
}

LIABILITY_CATEGORIES = {
    "mortgage": {"name": "Mortgages", "description": "Home mortgages, property loans"},
    "auto_loan": {"name": "Auto Loans", "description": "Car loans, vehicle financing"},
    "credit_cards": {"name": "Credit Card Debt", "description": "Credit card balances, revolving credit"},
    "student_loans": {"name": "Student Loans", "description": "Education loans, student debt"},
    "personal_loans": {"name": "Personal Loans", "description": "Personal loans, lines of credit"},
    "business_debt": {"name": "Business Debt", "description": "Business loans, commercial debt"},
    "other_debt": {"name": "Other Debt", "description": "Medical debt, taxes owed, other liabilities"}
}

# OTP Configuration
OTP_EXPIRY_MINUTES = 5
OTP_MAX_ATTEMPTS = 3
OTP_RATE_LIMIT_WINDOW = 3600  # 1 hour
OTP_MAX_REQUESTS_PER_WINDOW = 3

# SMS Configuration (Using a mock service for demo)
SMS_SERVICE_URL = "https://api.example-sms.com/send"  # Replace with actual SMS service
SMS_API_KEY = os.environ.get('SMS_API_KEY', 'demo-key')

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Pydantic Models
class UserCreate(BaseModel):
    email: str
    password: str
    name: str

class UserLogin(BaseModel):
    email: str
    password: str

class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: Optional[str] = None
    phone_number: Optional[str] = None
    name: str
    base_currency: str = "USD"
    is_phone_verified: bool = False
    is_email_verified: bool = False
    auth_method: str = "email"  # "email" or "phone"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class TransactionCreate(BaseModel):
    amount: float
    category: str
    description: str
    type: str  # 'income' or 'expense'
    date: str  # ISO format date
    currency: str = "USD"

class Transaction(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    amount: float
    currency: str
    amount_base: float  # Amount converted to user's base currency
    category: str
    description: str
    type: str
    date: str
    exchange_rate: float = 1.0  # Rate used for conversion
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class BudgetCreate(BaseModel):
    category: str
    limit: float
    month: str  # YYYY-MM format
    currency: str = "USD"

class Budget(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    category: str
    limit: float
    currency: str
    limit_base: float  # Limit converted to user's base currency
    month: str
    exchange_rate: float = 1.0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ReceiptScanResult(BaseModel):
    amount: Optional[float]
    merchant: Optional[str]
    date: Optional[str]
    category: Optional[str]
    currency: Optional[str]
    raw_text: str

class CurrencyRate(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    base_currency: str
    target_currency: str
    rate: float
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserPreferencesUpdate(BaseModel):
    base_currency: str

class PasswordResetRequest(BaseModel):
    email: str

class PasswordResetConfirm(BaseModel):
    email: str
    reset_code: str
    new_password: str

class PhoneAuthRequest(BaseModel):
    phone_number: str
    country_code: str = "+1"

class OTPVerificationRequest(BaseModel):
    phone_number: str
    otp_code: str
    country_code: str = "+1"

class OTPRecord(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    phone_number: str
    otp_code: str
    expires_at: datetime
    attempts: int = 0
    is_used: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PasswordResetRecord(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: str
    reset_code: str
    expires_at: datetime
    attempts: int = 0
    is_used: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class AssetCreate(BaseModel):
    name: str
    category: str
    value: float
    currency: str = "USD"
    description: Optional[str] = None
    acquisition_date: Optional[str] = None
    financial_year: int = Field(default_factory=lambda: datetime.now().year)

class Asset(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    category: str
    value: float
    currency: str
    value_base: float  # Value in user's base currency
    description: Optional[str] = None
    acquisition_date: Optional[str] = None
    financial_year: int
    exchange_rate: float = 1.0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class LiabilityCreate(BaseModel):
    name: str
    category: str
    amount: float
    currency: str = "USD"
    description: Optional[str] = None
    due_date: Optional[str] = None
    interest_rate: Optional[float] = None
    financial_year: int = Field(default_factory=lambda: datetime.now().year)

class Liability(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    category: str
    amount: float
    currency: str
    amount_base: float  # Amount in user's base currency
    description: Optional[str] = None
    due_date: Optional[str] = None
    interest_rate: Optional[float] = None
    financial_year: int
    exchange_rate: float = 1.0
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# Helper functions
def create_access_token(user_id: str) -> str:
    payload = {"user_id": user_id, "exp": datetime.now(timezone.utc).timestamp() + 86400}
    return jwt.encode(payload, JWT_SECRET, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[ALGORITHM])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await db.users.find_one({"id": user_id})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        
        return User(**user)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except (jwt.InvalidTokenError, jwt.DecodeError, jwt.PyJWTError, Exception) as e:
        raise HTTPException(status_code=401, detail="Invalid token")

def prepare_for_mongo(data):
    """Prepare data for MongoDB storage"""
    if isinstance(data, dict):
        for key, value in data.items():
            if isinstance(value, datetime):
                data[key] = value.isoformat()
    return data

async def fetch_exchange_rates(base_currency: str = "USD") -> Dict[str, float]:
    """Fetch current exchange rates from external API"""
    global exchange_rate_cache, cache_timestamp
    
    # Check if cache is still valid
    if (cache_timestamp and 
        (datetime.now(timezone.utc) - cache_timestamp).total_seconds() < CACHE_DURATION and
        f"{base_currency}_rates" in exchange_rate_cache):
        return exchange_rate_cache[f"{base_currency}_rates"]
    
    try:
        # Using exchangerate-api.io (free tier allows 1500 requests/month)
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(f"https://api.exchangerate-api.io/v4/latest/{base_currency}")
            if response.status_code == 200:
                data = response.json()
                rates = data.get("rates", {})
                
                # Ensure all supported currencies have rates
                for currency in SUPPORTED_CURRENCIES.keys():
                    if currency not in rates:
                        rates[currency] = 1.0 if currency == base_currency else 1.0
                
                # Cache the rates
                exchange_rate_cache[f"{base_currency}_rates"] = rates
                cache_timestamp = datetime.now(timezone.utc)
                
                # Store in database for historical reference (non-blocking)
                try:
                    for currency, rate in rates.items():
                        if currency in SUPPORTED_CURRENCIES:
                            rate_record = CurrencyRate(
                                base_currency=base_currency,
                                target_currency=currency,
                                rate=rate
                            )
                            await db.exchange_rates.insert_one(prepare_for_mongo(rate_record.dict()))
                except Exception as db_error:
                    logging.warning(f"Failed to store rates in database: {str(db_error)}")
                
                return rates
    except Exception as e:
        logging.warning(f"Failed to fetch live exchange rates: {str(e)}")
    
    # Fallback to database if API fails
    try:
        latest_rates = {}
        for currency in SUPPORTED_CURRENCIES.keys():
            rate_doc = await db.exchange_rates.find_one(
                {"base_currency": base_currency, "target_currency": currency},
                sort=[("timestamp", -1)]
            )
            if rate_doc:
                latest_rates[currency] = rate_doc["rate"]
        
        if latest_rates and len(latest_rates) > 0:
            # Fill missing currencies with 1.0
            for currency in SUPPORTED_CURRENCIES.keys():
                if currency not in latest_rates:
                    latest_rates[currency] = 1.0
            return latest_rates
    except Exception as e:
        logging.warning(f"Failed to fetch rates from database: {str(e)}")
    
    # Final fallback - return reasonable default rates for all supported currencies
    default_rates = {}
    for currency in SUPPORTED_CURRENCIES.keys():
        if currency == base_currency:
            default_rates[currency] = 1.0
        else:
            # Use approximate rates as fallback (these should be updated with real rates when API works)
            fallback_rates = {
                "USD": 1.0, "EUR": 0.85, "GBP": 0.73, "JPY": 110.0, "CAD": 1.25,
                "AUD": 1.35, "CHF": 0.92, "CNY": 6.45, "INR": 75.0, "KRW": 1200.0,
                "SGD": 1.35, "NZD": 1.45, "MXN": 20.0, "BRL": 5.0, "ZAR": 15.0
            }
            default_rates[currency] = fallback_rates.get(currency, 1.0)
    
    return default_rates

async def convert_currency(amount: float, from_currency: str, to_currency: str) -> tuple[float, float]:
    """Convert amount from one currency to another. Returns (converted_amount, exchange_rate)"""
    if from_currency == to_currency:
        return amount, 1.0
    
    rates = await fetch_exchange_rates(from_currency)
    
    if to_currency in rates:
        rate = rates[to_currency]
        converted_amount = amount * rate
        return converted_amount, rate
    
    # If direct conversion not available, convert through USD
    if from_currency != "USD":
        usd_rates = await fetch_exchange_rates("USD")
        if from_currency in usd_rates and to_currency in usd_rates:
            # Convert to USD first, then to target currency
            usd_amount = amount / usd_rates[from_currency]
            target_amount = usd_amount * usd_rates[to_currency]
            rate = usd_rates[to_currency] / usd_rates[from_currency]
            return target_amount, rate
    
    # Fallback: return original amount if conversion fails
    logging.warning(f"Could not convert {from_currency} to {to_currency}")
    return amount, 1.0

def generate_otp() -> str:
    """Generate a 6-digit OTP"""
    return f"{random.randint(100000, 999999)}"

def normalize_phone_number(phone: str, country_code: str = "+1") -> str:
    """Normalize phone number format"""
    # Remove all non-digit characters
    digits_only = re.sub(r'[^\d]', '', phone)
    
    # Add country code if not present
    if not phone.startswith('+'):
        if country_code.startswith('+'):
            return f"{country_code}{digits_only}"
        else:
            return f"+{country_code}{digits_only}"
    
    return phone

def validate_phone_number(phone: str) -> bool:
    """Validate phone number format"""
    # Basic validation for international phone numbers
    pattern = r'^\+[1-9]\d{1,14}$'
    return bool(re.match(pattern, phone))

async def send_sms(phone_number: str, message: str) -> bool:
    """Send SMS using external SMS service"""
    try:
        # For demo purposes, we'll log the OTP instead of sending real SMS
        # In production, integrate with Twilio, AWS SNS, or similar service
        
        logging.info(f"SMS to {phone_number}: {message}")
        
        # Mock SMS sending - in production, replace with actual SMS service
        if SMS_API_KEY == 'demo-key':
            print(f"🔐 DEMO SMS - Phone: {phone_number}, Message: {message}")
            return True
        
        # Example Twilio integration (commented out for demo)
        # async with httpx.AsyncClient() as client:
        #     response = await client.post(
        #         f"https://api.twilio.com/2010-04-01/Accounts/{TWILIO_SID}/Messages.json",
        #         auth=(TWILIO_SID, TWILIO_TOKEN),
        #         data={
        #             "From": TWILIO_PHONE,
        #             "To": phone_number,
        #             "Body": message
        #         }
        #     )
        #     return response.status_code == 201
        
        return True
    except Exception as e:
        logging.error(f"Failed to send SMS: {str(e)}")
        return False

async def send_email(to_email: str, subject: str, message: str) -> bool:
    """Send email using external email service"""
    try:
        # For demo purposes, we'll log the email instead of sending real email
        # In production, integrate with SendGrid, AWS SES, or similar service
        
        logging.info(f"Email to {to_email}: {subject}")
        
        # Mock email sending - in production, replace with actual email service
        print(f"📧 DEMO EMAIL - To: {to_email}")
        print(f"    Subject: {subject}")
        print(f"    Message: {message}")
        return True
        
    except Exception as e:
        logging.error(f"Failed to send email: {str(e)}")
        return False

def generate_reset_code() -> str:
    """Generate a 6-digit reset code"""
    return f"{random.randint(100000, 999999)}"

async def cleanup_expired_otps():
    """Clean up expired OTP records"""
    try:
        cutoff_time = datetime.now(timezone.utc) - timedelta(hours=24)
        await db.otp_records.delete_many({
            "$or": [
                {"expires_at": {"$lt": datetime.now(timezone.utc)}},
                {"created_at": {"$lt": cutoff_time}}
            ]
        })
    except Exception as e:
        logging.error(f"Failed to cleanup expired OTPs: {str(e)}")

async def check_otp_rate_limit(phone_number: str) -> bool:
    """Check if phone number has exceeded OTP request rate limit"""
    try:
        cutoff_time = datetime.now(timezone.utc) - timedelta(seconds=OTP_RATE_LIMIT_WINDOW)
        count = await db.otp_records.count_documents({
            "phone_number": phone_number,
            "created_at": {"$gt": cutoff_time}
        })
        return count < OTP_MAX_REQUESTS_PER_WINDOW
    except Exception as e:
        logging.error(f"Failed to check OTP rate limit: {str(e)}")
        return False

# Routes
@api_router.post("/auth/register")
async def register(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Hash password
    hashed_password = pwd_context.hash(user_data.password)
    
    # Create user
    user = User(
        email=user_data.email,
        name=user_data.name,
        is_email_verified=False,
        auth_method="email"
    )
    
    user_dict = user.dict()
    user_dict["hashed_password"] = hashed_password
    user_dict = prepare_for_mongo(user_dict)
    
    await db.users.insert_one(user_dict)
    
    token = create_access_token(user.id)
    return {"access_token": token, "user": user}

@api_router.post("/auth/login")
async def login(login_data: UserLogin):
    user = await db.users.find_one({"email": login_data.email})
    if not user or not pwd_context.verify(login_data.password, user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    user_obj = User(**user)
    token = create_access_token(user_obj.id)
    return {"access_token": token, "user": user_obj}

@api_router.post("/auth/send-otp")
async def send_otp_to_phone(phone_request: PhoneAuthRequest):
    # Normalize and validate phone number
    normalized_phone = normalize_phone_number(phone_request.phone_number, phone_request.country_code)
    
    if not validate_phone_number(normalized_phone):
        raise HTTPException(status_code=400, detail="Invalid phone number format")
    
    # Check rate limiting
    if not await check_otp_rate_limit(normalized_phone):
        raise HTTPException(status_code=429, detail="Too many OTP requests. Please try again later.")
    
    # Clean up any existing OTPs for this phone number
    await db.otp_records.delete_many({"phone_number": normalized_phone})
    
    # Generate new OTP
    otp_code = generate_otp()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=OTP_EXPIRY_MINUTES)
    
    # Save OTP record
    otp_record = OTPRecord(
        phone_number=normalized_phone,
        otp_code=otp_code,
        expires_at=expires_at
    )
    
    await db.otp_records.insert_one(prepare_for_mongo(otp_record.dict()))
    
    # Send SMS
    message = f"Your FinanceAI verification code is: {otp_code}. Valid for {OTP_EXPIRY_MINUTES} minutes."
    sms_sent = await send_sms(normalized_phone, message)
    
    if not sms_sent:
        raise HTTPException(status_code=500, detail="Failed to send OTP. Please try again.")
    
    response_data = {
        "message": "OTP sent successfully",
        "phone_number": normalized_phone,
        "expires_in": OTP_EXPIRY_MINUTES * 60  # seconds
    }
    
    # In demo mode, include the OTP in the response for easier testing
    if SMS_API_KEY == 'demo-key':
        response_data["demo_otp"] = otp_code
        response_data["demo_notice"] = "This is demo mode - OTP included in response"
    
    return response_data

@api_router.post("/auth/verify-otp")
async def verify_otp_and_authenticate(verification_request: OTPVerificationRequest):
    # Normalize phone number
    normalized_phone = normalize_phone_number(
        verification_request.phone_number, 
        verification_request.country_code
    )
    
    # Find OTP record
    otp_record = await db.otp_records.find_one({
        "phone_number": normalized_phone,
        "is_used": False
    })
    
    if not otp_record:
        raise HTTPException(status_code=404, detail="No valid OTP found for this phone number")
    
    # Check if OTP has expired
    expires_at = otp_record["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at.replace('Z', '+00:00'))
    
    if datetime.now(timezone.utc) > expires_at:
        await db.otp_records.delete_one({"id": otp_record["id"]})
        raise HTTPException(status_code=400, detail="OTP has expired")
    
    # Check attempt limit
    if otp_record["attempts"] >= OTP_MAX_ATTEMPTS:
        await db.otp_records.delete_one({"id": otp_record["id"]})
        raise HTTPException(status_code=400, detail="Too many failed attempts")
    
    # Verify OTP code
    if otp_record["otp_code"] != verification_request.otp_code:
        # Increment attempts
        await db.otp_records.update_one(
            {"id": otp_record["id"]},
            {"$inc": {"attempts": 1}}
        )
        raise HTTPException(status_code=400, detail="Invalid OTP code")
    
    # Mark OTP as used
    await db.otp_records.update_one(
        {"id": otp_record["id"]},
        {"$set": {"is_used": True}}
    )
    
    # Check if user exists
    user = await db.users.find_one({"phone_number": normalized_phone})
    
    if user:
        # Existing user - update verification status
        await db.users.update_one(
            {"id": user["id"]},
            {"$set": {"is_phone_verified": True}}
        )
        user_obj = User(**user)
    else:
        # New user - create account
        user_obj = User(
            phone_number=normalized_phone,
            name=f"User {normalized_phone[-4:]}",  # Default name with last 4 digits
            is_phone_verified=True,
            auth_method="phone"
        )
        
        user_dict = prepare_for_mongo(user_obj.dict())
        await db.users.insert_one(user_dict)
    
    # Generate access token
    token = create_access_token(user_obj.id)
    
    # Clean up used OTP
    await db.otp_records.delete_one({"id": otp_record["id"]})
    
    return {
        "access_token": token,
        "user": user_obj,
        "message": "Authentication successful"
    }

@api_router.post("/auth/resend-otp")
async def resend_otp(phone_request: PhoneAuthRequest):
    # Reuse the send-otp logic
    return await send_otp_to_phone(phone_request)

@api_router.post("/auth/forgot-password")
async def forgot_password(reset_request: PasswordResetRequest):
    # Check if user exists
    user = await db.users.find_one({"email": reset_request.email})
    if not user:
        # Don't reveal if email exists or not for security
        return {"message": "If your email is registered, you will receive a password reset code"}
    
    # Clean up any existing reset codes for this email
    await db.password_resets.delete_many({"email": reset_request.email})
    
    # Generate new reset code
    reset_code = generate_reset_code()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=15)  # 15 minute expiry
    
    # Save reset record
    reset_record = PasswordResetRecord(
        email=reset_request.email,
        reset_code=reset_code,
        expires_at=expires_at
    )
    
    await db.password_resets.insert_one(prepare_for_mongo(reset_record.dict()))
    
    # Send email with reset code
    subject = "FinanceAI - Password Reset Code"
    message = f"""
    Your password reset code is: {reset_code}
    
    This code will expire in 15 minutes.
    
    If you didn't request this reset, please ignore this email.
    
    Best regards,
    FinanceAI Team
    """
    
    email_sent = await send_email(reset_request.email, subject, message)
    
    if not email_sent:
        raise HTTPException(status_code=500, detail="Failed to send reset email. Please try again.")
    
    return {
        "message": "If your email is registered, you will receive a password reset code",
        "expires_in": 900  # 15 minutes in seconds
    }

@api_router.post("/auth/reset-password")
async def reset_password(reset_confirm: PasswordResetConfirm):
    # Find reset record
    reset_record = await db.password_resets.find_one({
        "email": reset_confirm.email,
        "is_used": False
    })
    
    if not reset_record:
        raise HTTPException(status_code=404, detail="Invalid or expired reset code")
    
    # Check if reset code has expired
    expires_at = reset_record["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at.replace('Z', '+00:00'))
    
    if datetime.now(timezone.utc) > expires_at:
        await db.password_resets.delete_one({"id": reset_record["id"]})
        raise HTTPException(status_code=400, detail="Reset code has expired")
    
    # Check attempt limit
    if reset_record["attempts"] >= 3:
        await db.password_resets.delete_one({"id": reset_record["id"]})
        raise HTTPException(status_code=400, detail="Too many failed attempts")
    
    # Verify reset code
    if reset_record["reset_code"] != reset_confirm.reset_code:
        # Increment attempts
        await db.password_resets.update_one(
            {"id": reset_record["id"]},
            {"$inc": {"attempts": 1}}
        )
        raise HTTPException(status_code=400, detail="Invalid reset code")
    
    # Mark reset code as used
    await db.password_resets.update_one(
        {"id": reset_record["id"]},
        {"$set": {"is_used": True}}
    )
    
    # Update user password
    user = await db.users.find_one({"email": reset_confirm.email})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    hashed_password = pwd_context.hash(reset_confirm.new_password)
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"hashed_password": hashed_password}}
    )
    
    # Clean up used reset code
    await db.password_resets.delete_one({"id": reset_record["id"]})
    
    return {"message": "Password reset successful"}

@api_router.get("/auth/me", response_model=User)
async def get_current_user_info(current_user: User = Depends(get_current_user)):
    return current_user

@api_router.post("/transactions", response_model=Transaction)
async def create_transaction(transaction_data: TransactionCreate, current_user: User = Depends(get_current_user)):
    # Convert amount to user's base currency
    amount_base, exchange_rate = await convert_currency(
        transaction_data.amount,
        transaction_data.currency,
        current_user.base_currency
    )
    
    transaction = Transaction(
        user_id=current_user.id,
        amount=transaction_data.amount,
        currency=transaction_data.currency,
        amount_base=amount_base,
        category=transaction_data.category,
        description=transaction_data.description,
        type=transaction_data.type,
        date=transaction_data.date,
        exchange_rate=exchange_rate
    )
    
    transaction_dict = prepare_for_mongo(transaction.dict())
    await db.transactions.insert_one(transaction_dict)
    return transaction

@api_router.get("/transactions", response_model=List[Transaction])
async def get_transactions(current_user: User = Depends(get_current_user)):
    transactions = await db.transactions.find({"user_id": current_user.id}).to_list(1000)
    return [Transaction(**t) for t in transactions]

@api_router.delete("/transactions/{transaction_id}")
async def delete_transaction(transaction_id: str, current_user: User = Depends(get_current_user)):
    result = await db.transactions.delete_one({"id": transaction_id, "user_id": current_user.id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return {"message": "Transaction deleted"}

@api_router.post("/budgets", response_model=Budget)
async def create_budget(budget_data: BudgetCreate, current_user: User = Depends(get_current_user)):
    # Convert budget limit to user's base currency
    limit_base, exchange_rate = await convert_currency(
        budget_data.limit,
        budget_data.currency,
        current_user.base_currency
    )
    
    # Check if budget already exists for this category and month
    existing_budget = await db.budgets.find_one({
        "user_id": current_user.id,
        "category": budget_data.category,
        "month": budget_data.month
    })
    
    if existing_budget:
        # Update existing budget
        await db.budgets.update_one(
            {"id": existing_budget["id"]},
            {"$set": {
                "limit": budget_data.limit,
                "currency": budget_data.currency,
                "limit_base": limit_base,
                "exchange_rate": exchange_rate
            }}
        )
        updated_budget = await db.budgets.find_one({"id": existing_budget["id"]})
        return Budget(**updated_budget)
    
    budget = Budget(
        user_id=current_user.id,
        category=budget_data.category,
        limit=budget_data.limit,
        currency=budget_data.currency,
        limit_base=limit_base,
        month=budget_data.month,
        exchange_rate=exchange_rate
    )
    
    budget_dict = prepare_for_mongo(budget.dict())
    await db.budgets.insert_one(budget_dict)
    return budget

@api_router.get("/budgets", response_model=List[Budget])
async def get_budgets(current_user: User = Depends(get_current_user)):
    budgets = await db.budgets.find({"user_id": current_user.id}).to_list(1000)
    return [Budget(**b) for b in budgets]

@api_router.get("/dashboard")
async def get_dashboard_data(current_user: User = Depends(get_current_user)):
    transactions = await db.transactions.find({"user_id": current_user.id}).to_list(1000)
    budgets = await db.budgets.find({"user_id": current_user.id}).to_list(1000)
    
    # Calculate totals using base currency amounts
    total_income = sum(t.get("amount_base", t.get("amount", 0)) for t in transactions if t["type"] == "income")
    total_expenses = sum(t.get("amount_base", t.get("amount", 0)) for t in transactions if t["type"] == "expense")
    balance = total_income - total_expenses
    
    # Category spending in base currency
    category_spending = {}
    for t in transactions:
        if t["type"] == "expense":
            category = t["category"]
            amount = t.get("amount_base", t.get("amount", 0))
            category_spending[category] = category_spending.get(category, 0) + amount
    
    # Current month (YYYY-MM)
    current_month = datetime.now(timezone.utc).strftime("%Y-%m")
    
    # Budget analysis for current month
    budget_analysis = []
    for budget in budgets:
        if budget["month"] == current_month:
            spent = category_spending.get(budget["category"], 0)
            limit_base = budget.get("limit_base", budget.get("limit", 0))
            remaining = limit_base - spent
            percentage = (spent / limit_base) * 100 if limit_base > 0 else 0
            
            budget_analysis.append({
                "category": budget["category"],
                "limit": limit_base,
                "limit_original": budget.get("limit", 0),
                "currency": budget.get("currency", current_user.base_currency),
                "spent": spent,
                "remaining": remaining,
                "percentage": percentage
            })
    
    return {
        "balance": balance,
        "total_income": total_income,
        "total_expenses": total_expenses,
        "category_spending": category_spending,
        "budget_analysis": budget_analysis,
        "base_currency": current_user.base_currency,
        "currency_symbol": SUPPORTED_CURRENCIES.get(current_user.base_currency, {}).get("symbol", "$")
    }

@api_router.post("/receipts/scan", response_model=ReceiptScanResult)
async def scan_receipt(file: UploadFile = File(...), current_user: User = Depends(get_current_user)):
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="AI service not configured")
    
    try:
        # Read and validate image
        contents = await file.read()
        image = Image.open(io.BytesIO(contents))
        
        # Save to temporary file for processing
        with tempfile.NamedTemporaryFile(delete=False, suffix=".jpg") as tmp_file:
            image.save(tmp_file.name, "JPEG")
            temp_path = tmp_file.name
        
        try:
            # Initialize LLM chat for receipt analysis
            chat = LlmChat(
                api_key=EMERGENT_LLM_KEY,
                session_id=f"receipt-scan-{uuid.uuid4()}",
                system_message="You are a financial assistant that analyzes receipt images to extract transaction information."
            ).with_model("gemini", "gemini-2.0-flash")
            
            # Create file content for analysis
            image_file = FileContentWithMimeType(
                file_path=temp_path,
                mime_type="image/jpeg"
            )
            
            # Analyze receipt
            prompt = """Analyze this receipt image and extract the following information in JSON format:
{
  "amount": <total amount as number>,
  "merchant": "<merchant/store name>",
  "date": "<date in YYYY-MM-DD format>",
  "category": "<suggested category: groceries, dining, shopping, transportation, utilities, healthcare, entertainment, or other>",
  "currency": "<currency code like USD, EUR, GBP based on receipt location/currency symbols>",
  "raw_text": "<all text visible in the image>"
}

If any information is not clearly visible, use null for that field. Focus on accuracy over guessing. For currency, look for currency symbols ($, €, £, ¥, etc.) or country context to determine the likely currency."""
            
            message = UserMessage(
                text=prompt,
                file_contents=[image_file]
            )
            
            response = await chat.send_message(message)
            
            # Parse AI response
            try:
                import json
                # Extract JSON from response
                response_text = response.strip()
                if '```json' in response_text:
                    json_start = response_text.find('```json') + 7
                    json_end = response_text.find('```', json_start)
                    json_text = response_text[json_start:json_end]
                elif '{' in response_text:
                    json_start = response_text.find('{')
                    json_end = response_text.rfind('}') + 1
                    json_text = response_text[json_start:json_end]
                else:
                    json_text = response_text
                
                result = json.loads(json_text)
                return ReceiptScanResult(**result)
                
            except json.JSONDecodeError:
                # Fallback if JSON parsing fails
                return ReceiptScanResult(
                    amount=None,
                    merchant=None,
                    date=None,
                    category=None,
                    raw_text=response
                )
        
        finally:
            # Clean up temp file
            os.unlink(temp_path)
    
    except Exception as e:
        logging.error(f"Receipt scanning error: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to process receipt")

@api_router.get("/categories")
async def get_categories():
    return {
        "income": ["salary", "freelance", "investments", "business", "other_income"],
        "expense": ["groceries", "dining", "shopping", "transportation", "utilities", "healthcare", "entertainment", "other"]
    }

@api_router.get("/currencies")
async def get_currencies():
    return SUPPORTED_CURRENCIES

@api_router.get("/exchange-rates/{base_currency}")
async def get_exchange_rates(base_currency: str):
    if base_currency not in SUPPORTED_CURRENCIES:
        raise HTTPException(status_code=400, detail="Unsupported currency")
    
    rates = await fetch_exchange_rates(base_currency)
    return {
        "base_currency": base_currency,
        "rates": rates,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

@api_router.put("/user/preferences")
async def update_user_preferences(preferences: UserPreferencesUpdate, current_user: User = Depends(get_current_user)):
    if preferences.base_currency not in SUPPORTED_CURRENCIES:
        raise HTTPException(status_code=400, detail="Unsupported currency")
    
    try:
        # Update user's base currency
        await db.users.update_one(
            {"id": current_user.id},
            {"$set": {"base_currency": preferences.base_currency}}
        )
        
        # Recalculate all transaction amounts in new base currency
        transactions = await db.transactions.find({"user_id": current_user.id}).to_list(1000)
        transactions_updated = 0
        
        for transaction in transactions:
            try:
                new_amount_base, new_rate = await convert_currency(
                    transaction.get("amount", 0),
                    transaction.get("currency", "USD"),
                    preferences.base_currency
                )
                
                await db.transactions.update_one(
                    {"id": transaction["id"]},
                    {"$set": {
                        "amount_base": new_amount_base,
                        "exchange_rate": new_rate
                    }}
                )
                transactions_updated += 1
                
            except Exception as e:
                logging.warning(f"Failed to update transaction {transaction.get('id')}: {str(e)}")
                # Continue with other transactions even if one fails
                continue
        
        # Recalculate all budget limits in new base currency
        budgets = await db.budgets.find({"user_id": current_user.id}).to_list(1000)
        budgets_updated = 0
        
        for budget in budgets:
            try:
                new_limit_base, new_rate = await convert_currency(
                    budget.get("limit", 0),
                    budget.get("currency", "USD"),
                    preferences.base_currency
                )
                
                await db.budgets.update_one(
                    {"id": budget["id"]},
                    {"$set": {
                        "limit_base": new_limit_base,
                        "exchange_rate": new_rate
                    }}
                )
                budgets_updated += 1
                
            except Exception as e:
                logging.warning(f"Failed to update budget {budget.get('id')}: {str(e)}")
                # Continue with other budgets even if one fails
                continue
        
        return {
            "message": "Base currency updated successfully", 
            "base_currency": preferences.base_currency,
            "transactions_updated": transactions_updated,
            "budgets_updated": budgets_updated
        }
        
    except Exception as e:
        logging.error(f"Failed to update user preferences: {str(e)}")
        # Rollback user currency change if updates failed
        await db.users.update_one(
            {"id": current_user.id},
            {"$set": {"base_currency": current_user.base_currency}}
        )
        raise HTTPException(status_code=500, detail="Failed to update currency preferences")

@api_router.get("/auth/methods")
async def get_auth_methods():
    return {
        "supported_methods": ["email", "phone"],
        "phone_auth": {
            "supported_countries": [
                {"code": "+1", "name": "United States/Canada"},
                {"code": "+44", "name": "United Kingdom"},
                {"code": "+91", "name": "India"},
                {"code": "+86", "name": "China"},
                {"code": "+81", "name": "Japan"},
                {"code": "+49", "name": "Germany"},
                {"code": "+33", "name": "France"},
                {"code": "+61", "name": "Australia"},
                {"code": "+55", "name": "Brazil"},
                {"code": "+27", "name": "South Africa"}
            ],
            "otp_expiry_minutes": OTP_EXPIRY_MINUTES,
            "max_attempts": OTP_MAX_ATTEMPTS
        }
    }

# Assets Management
@api_router.post("/assets", response_model=Asset)
async def create_asset(asset_data: AssetCreate, current_user: User = Depends(get_current_user)):
    # Convert value to user's base currency
    value_base, exchange_rate = await convert_currency(
        asset_data.value,
        asset_data.currency,
        current_user.base_currency
    )
    
    asset = Asset(
        user_id=current_user.id,
        name=asset_data.name,
        category=asset_data.category,
        value=asset_data.value,
        currency=asset_data.currency,
        value_base=value_base,
        description=asset_data.description,
        acquisition_date=asset_data.acquisition_date,
        financial_year=asset_data.financial_year,
        exchange_rate=exchange_rate
    )
    
    asset_dict = prepare_for_mongo(asset.dict())
    await db.assets.insert_one(asset_dict)
    return asset

@api_router.get("/assets", response_model=List[Asset])
async def get_assets(current_user: User = Depends(get_current_user), year: Optional[int] = None):
    query = {"user_id": current_user.id}
    if year:
        query["financial_year"] = year
    
    assets = await db.assets.find(query).to_list(1000)
    return [Asset(**a) for a in assets]

@api_router.put("/assets/{asset_id}", response_model=Asset)
async def update_asset(asset_id: str, asset_data: AssetCreate, current_user: User = Depends(get_current_user)):
    # Check if asset exists and belongs to user
    existing_asset = await db.assets.find_one({"id": asset_id, "user_id": current_user.id})
    if not existing_asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    
    # Convert value to user's base currency
    value_base, exchange_rate = await convert_currency(
        asset_data.value,
        asset_data.currency,
        current_user.base_currency
    )
    
    # Update asset
    update_data = {
        "name": asset_data.name,
        "category": asset_data.category,
        "value": asset_data.value,
        "currency": asset_data.currency,
        "value_base": value_base,
        "description": asset_data.description,
        "acquisition_date": asset_data.acquisition_date,
        "financial_year": asset_data.financial_year,
        "exchange_rate": exchange_rate,
        "updated_at": datetime.now(timezone.utc)
    }
    
    await db.assets.update_one(
        {"id": asset_id},
        {"$set": prepare_for_mongo(update_data)}
    )
    
    updated_asset = await db.assets.find_one({"id": asset_id})
    return Asset(**updated_asset)

@api_router.delete("/assets/{asset_id}")
async def delete_asset(asset_id: str, current_user: User = Depends(get_current_user)):
    result = await db.assets.delete_one({"id": asset_id, "user_id": current_user.id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Asset not found")
    return {"message": "Asset deleted successfully"}

# Liabilities Management
@api_router.post("/liabilities", response_model=Liability)
async def create_liability(liability_data: LiabilityCreate, current_user: User = Depends(get_current_user)):
    # Convert amount to user's base currency
    amount_base, exchange_rate = await convert_currency(
        liability_data.amount,
        liability_data.currency,
        current_user.base_currency
    )
    
    liability = Liability(
        user_id=current_user.id,
        name=liability_data.name,
        category=liability_data.category,
        amount=liability_data.amount,
        currency=liability_data.currency,
        amount_base=amount_base,
        description=liability_data.description,
        due_date=liability_data.due_date,
        interest_rate=liability_data.interest_rate,
        financial_year=liability_data.financial_year,
        exchange_rate=exchange_rate
    )
    
    liability_dict = prepare_for_mongo(liability.dict())
    await db.liabilities.insert_one(liability_dict)
    return liability

@api_router.get("/liabilities", response_model=List[Liability])
async def get_liabilities(current_user: User = Depends(get_current_user), year: Optional[int] = None):
    query = {"user_id": current_user.id}
    if year:
        query["financial_year"] = year
    
    liabilities = await db.liabilities.find(query).to_list(1000)
    return [Liability(**liability) for liability in liabilities]

@api_router.put("/liabilities/{liability_id}", response_model=Liability)
async def update_liability(liability_id: str, liability_data: LiabilityCreate, current_user: User = Depends(get_current_user)):
    # Check if liability exists and belongs to user
    existing_liability = await db.liabilities.find_one({"id": liability_id, "user_id": current_user.id})
    if not existing_liability:
        raise HTTPException(status_code=404, detail="Liability not found")
    
    # Convert amount to user's base currency
    amount_base, exchange_rate = await convert_currency(
        liability_data.amount,
        liability_data.currency,
        current_user.base_currency
    )
    
    # Update liability
    update_data = {
        "name": liability_data.name,
        "category": liability_data.category,
        "amount": liability_data.amount,
        "currency": liability_data.currency,
        "amount_base": amount_base,
        "description": liability_data.description,
        "due_date": liability_data.due_date,
        "interest_rate": liability_data.interest_rate,
        "financial_year": liability_data.financial_year,
        "exchange_rate": exchange_rate,
        "updated_at": datetime.now(timezone.utc)
    }
    
    await db.liabilities.update_one(
        {"id": liability_id},
        {"$set": prepare_for_mongo(update_data)}
    )
    
    updated_liability = await db.liabilities.find_one({"id": liability_id})
    return Liability(**updated_liability)

@api_router.delete("/liabilities/{liability_id}")
async def delete_liability(liability_id: str, current_user: User = Depends(get_current_user)):
    result = await db.liabilities.delete_one({"id": liability_id, "user_id": current_user.id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Liability not found")
    return {"message": "Liability deleted successfully"}

# Net Worth Analytics
@api_router.get("/net-worth")
async def get_net_worth_data(current_user: User = Depends(get_current_user), year: Optional[int] = None):
    # Get assets and liabilities
    assets_query = {"user_id": current_user.id}
    liabilities_query = {"user_id": current_user.id}
    
    if year:
        assets_query["financial_year"] = year
        liabilities_query["financial_year"] = year
    
    assets = await db.assets.find(assets_query).to_list(1000)
    liabilities = await db.liabilities.find(liabilities_query).to_list(1000)
    
    # Calculate totals in base currency
    total_assets = sum(asset.get("value_base", asset.get("value", 0)) for asset in assets)
    total_liabilities = sum(liability.get("amount_base", liability.get("amount", 0)) for liability in liabilities)
    net_worth = total_assets - total_liabilities
    
    # Calculate by category
    assets_by_category = {}
    for asset in assets:
        category = asset["category"]
        value = asset.get("value_base", asset.get("value", 0))
        assets_by_category[category] = assets_by_category.get(category, 0) + value
    
    liabilities_by_category = {}
    for liability in liabilities:
        category = liability["category"]
        amount = liability.get("amount_base", liability.get("amount", 0))
        liabilities_by_category[category] = liabilities_by_category.get(category, 0) + amount
    
    # Get historical data for trends (last 5 years)
    current_year = datetime.now().year
    historical_data = []
    
    for y in range(current_year - 4, current_year + 1):
        year_assets = await db.assets.find({"user_id": current_user.id, "financial_year": y}).to_list(1000)
        year_liabilities = await db.liabilities.find({"user_id": current_user.id, "financial_year": y}).to_list(1000)
        
        year_total_assets = sum(asset.get("value_base", asset.get("value", 0)) for asset in year_assets)
        year_total_liabilities = sum(liability.get("amount_base", liability.get("amount", 0)) for liability in year_liabilities)
        year_net_worth = year_total_assets - year_total_liabilities
        
        historical_data.append({
            "year": y,
            "assets": year_total_assets,
            "liabilities": year_total_liabilities,
            "net_worth": year_net_worth
        })
    
    return {
        "total_assets": total_assets,
        "total_liabilities": total_liabilities,
        "net_worth": net_worth,
        "assets_by_category": assets_by_category,
        "liabilities_by_category": liabilities_by_category,
        "historical_data": historical_data,
        "base_currency": current_user.base_currency,
        "currency_symbol": SUPPORTED_CURRENCIES.get(current_user.base_currency, {}).get("symbol", "$"),
        "year": year or current_year
    }

@api_router.get("/asset-categories")
async def get_asset_categories():
    return ASSET_CATEGORIES

@api_router.get("/liability-categories")
async def get_liability_categories():
    return LIABILITY_CATEGORIES

# Include the router
app.include_router(api_router)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    # Schedule periodic OTP cleanup
    asyncio.create_task(periodic_otp_cleanup())

async def periodic_otp_cleanup():
    """Periodically clean up expired OTPs"""
    while True:
        try:
            await cleanup_expired_otps()
            await asyncio.sleep(3600)  # Run every hour
        except Exception as e:
            logging.error(f"Error in periodic OTP cleanup: {str(e)}")
            await asyncio.sleep(3600)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
