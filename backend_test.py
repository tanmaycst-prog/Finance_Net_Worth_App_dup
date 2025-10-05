import requests
import sys
import json
from datetime import datetime
import tempfile
import os
from PIL import Image
import io

class PersonalFinanceAPITester:
    def __init__(self, base_url="https://aifinance-1.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details
        })

    def run_test(self, name, method, endpoint, expected_status, data=None, files=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if self.token:
            headers['Authorization'] = f'Bearer {self.token}'
        
        if files:
            # Remove Content-Type for file uploads
            headers.pop('Content-Type', None)

        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                if files:
                    response = requests.post(url, data=data, files=files, headers=headers)
                else:
                    response = requests.post(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            
            if success:
                self.log_test(name, True)
                try:
                    return True, response.json() if response.content else {}
                except:
                    return True, {}
            else:
                error_msg = f"Expected {expected_status}, got {response.status_code}"
                try:
                    error_detail = response.json()
                    error_msg += f" - {error_detail}"
                except:
                    error_msg += f" - {response.text[:200]}"
                
                self.log_test(name, False, error_msg)
                return False, {}

        except Exception as e:
            self.log_test(name, False, f"Exception: {str(e)}")
            return False, {}

    def test_user_registration(self):
        """Test user registration"""
        test_user_data = {
            "email": f"test_user_{datetime.now().strftime('%H%M%S')}@example.com",
            "password": "TestPass123!",
            "name": "Test User"
        }
        
        success, response = self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data=test_user_data
        )
        
        if success and 'access_token' in response:
            self.token = response['access_token']
            self.user_id = response['user']['id']
            self.test_email = test_user_data['email']
            self.test_password = test_user_data['password']
            return True
        return False

    def test_user_login(self):
        """Test user login"""
        if not hasattr(self, 'test_email'):
            self.log_test("User Login", False, "No test user created")
            return False
            
        login_data = {
            "email": self.test_email,
            "password": self.test_password
        }
        
        success, response = self.run_test(
            "User Login",
            "POST",
            "auth/login",
            200,
            data=login_data
        )
        
        if success and 'access_token' in response:
            self.token = response['access_token']
            return True
        return False

    def test_get_current_user(self):
        """Test get current user info"""
        success, response = self.run_test(
            "Get Current User",
            "GET",
            "auth/me",
            200
        )
        return success

    def test_get_categories(self):
        """Test get categories"""
        success, response = self.run_test(
            "Get Categories",
            "GET",
            "categories",
            200
        )
        
        if success:
            if 'income' in response and 'expense' in response:
                return True
            else:
                self.log_test("Categories Structure", False, "Missing income or expense categories")
        return False

    def test_create_transaction(self):
        """Test create transaction"""
        transaction_data = {
            "amount": 25.50,
            "category": "groceries",
            "description": "Test grocery purchase",
            "type": "expense",
            "date": "2024-01-15"
        }
        
        success, response = self.run_test(
            "Create Transaction",
            "POST",
            "transactions",
            200,
            data=transaction_data
        )
        
        if success and 'id' in response:
            self.test_transaction_id = response['id']
            return True
        return False

    def test_get_transactions(self):
        """Test get transactions"""
        success, response = self.run_test(
            "Get Transactions",
            "GET",
            "transactions",
            200
        )
        
        if success and isinstance(response, list):
            return True
        return False

    def test_delete_transaction(self):
        """Test delete transaction"""
        if not hasattr(self, 'test_transaction_id'):
            self.log_test("Delete Transaction", False, "No test transaction created")
            return False
            
        success, response = self.run_test(
            "Delete Transaction",
            "DELETE",
            f"transactions/{self.test_transaction_id}",
            200
        )
        return success

    def test_create_budget(self):
        """Test create budget"""
        budget_data = {
            "category": "groceries",
            "limit": 500.00,
            "month": "2024-01"
        }
        
        success, response = self.run_test(
            "Create Budget",
            "POST",
            "budgets",
            200,
            data=budget_data
        )
        
        if success and 'id' in response:
            self.test_budget_id = response['id']
            return True
        return False

    def test_get_budgets(self):
        """Test get budgets"""
        success, response = self.run_test(
            "Get Budgets",
            "GET",
            "budgets",
            200
        )
        
        if success and isinstance(response, list):
            return True
        return False

    def test_get_dashboard(self):
        """Test get dashboard data"""
        success, response = self.run_test(
            "Get Dashboard Data",
            "GET",
            "dashboard",
            200
        )
        
        if success:
            required_fields = ['balance', 'total_income', 'total_expenses', 'category_spending', 'budget_analysis']
            missing_fields = [field for field in required_fields if field not in response]
            
            if missing_fields:
                self.log_test("Dashboard Data Structure", False, f"Missing fields: {missing_fields}")
                return False
            return True
        return False

    def test_receipt_scanning(self):
        """Test receipt scanning with a simple test image"""
        try:
            # Create a simple test image
            img = Image.new('RGB', (300, 400), color='white')
            
            # Save to temporary file
            with tempfile.NamedTemporaryFile(delete=False, suffix='.jpg') as tmp_file:
                img.save(tmp_file.name, 'JPEG')
                temp_path = tmp_file.name
            
            try:
                with open(temp_path, 'rb') as f:
                    files = {'file': ('test_receipt.jpg', f, 'image/jpeg')}
                    
                    success, response = self.run_test(
                        "Receipt Scanning",
                        "POST",
                        "receipts/scan",
                        200,
                        files=files
                    )
                
                if success:
                    required_fields = ['amount', 'merchant', 'date', 'category', 'raw_text']
                    missing_fields = [field for field in required_fields if field not in response]
                    
                    if missing_fields:
                        self.log_test("Receipt Scan Response Structure", False, f"Missing fields: {missing_fields}")
                        return False
                    return True
                return False
                
            finally:
                os.unlink(temp_path)
                
        except Exception as e:
            self.log_test("Receipt Scanning", False, f"Exception: {str(e)}")
            return False

    def test_existing_user_login(self):
        """Test login with existing user debug@example.com"""
        login_data = {
            "email": "debug@example.com",
            "password": "debugpass123"
        }
        
        success, response = self.run_test(
            "Existing User Login (debug@example.com)",
            "POST",
            "auth/login",
            200,
            data=login_data
        )
        
        if success and 'access_token' in response:
            self.debug_token = response['access_token']
            return True
        return False

    def test_token_expiry_structure(self):
        """Test JWT token structure and expiry"""
        if not hasattr(self, 'token') or not self.token:
            self.log_test("Token Structure Test", False, "No valid token available")
            return False
            
        # Decode token to check structure (without verification for testing)
        import jwt
        try:
            # Decode without verification to check structure
            decoded = jwt.decode(self.token, options={"verify_signature": False})
            
            required_fields = ['user_id', 'exp']
            missing_fields = [field for field in required_fields if field not in decoded]
            
            if missing_fields:
                self.log_test("JWT Token Structure", False, f"Missing fields: {missing_fields}")
                return False
            else:
                self.log_test("JWT Token Structure", True, "Token contains required fields")
                return True
                
        except Exception as e:
            self.log_test("JWT Token Structure", False, f"Failed to decode token: {str(e)}")
            return False

    def test_auth_endpoints_without_token(self):
        """Test protected endpoints without authentication token"""
        old_token = self.token
        self.token = None
        
        success, response = self.run_test(
            "Protected Endpoint Without Token",
            "GET",
            "auth/me",
            403,  # Should return 403 Forbidden
        )
        
        self.token = old_token
        return success

    def test_invalid_login(self):
        """Test login with invalid credentials"""
        login_data = {
            "email": "nonexistent@example.com",
            "password": "wrongpassword"
        }
        
        success, response = self.run_test(
            "Invalid Login Credentials",
            "POST",
            "auth/login",
            401,
            data=login_data
        )
        return success

    def test_jwt_token_validation(self):
        """Test JWT token validation with /auth/me endpoint"""
        if not hasattr(self, 'token') or not self.token:
            self.log_test("JWT Token Validation", False, "No valid token available")
            return False
            
        # Test with valid token
        success, response = self.run_test(
            "JWT Token Validation (Valid Token)",
            "GET",
            "auth/me",
            200
        )
        
        if not success:
            return False
            
        # Test with invalid token
        old_token = self.token
        self.token = "invalid_token_12345"
        
        success, response = self.run_test(
            "JWT Token Validation (Invalid Token)",
            "GET",
            "auth/me",
            401
        )
        
        # Restore valid token
        self.token = old_token
        return success

    def test_phone_auth_send_otp(self):
        """Test phone authentication - send OTP"""
        phone_data = {
            "phone_number": "1234567890",
            "country_code": "+1"
        }
        
        success, response = self.run_test(
            "Phone Auth - Send OTP",
            "POST",
            "auth/send-otp",
            200,
            data=phone_data
        )
        
        if success and 'demo_otp' in response:
            self.demo_otp = response['demo_otp']
            self.test_phone = response['phone_number']
            return True
        return success

    def test_phone_auth_verify_otp(self):
        """Test phone authentication - verify OTP"""
        if not hasattr(self, 'demo_otp') or not hasattr(self, 'test_phone'):
            self.log_test("Phone Auth - Verify OTP", False, "No OTP or phone number available")
            return False
            
        verification_data = {
            "phone_number": self.test_phone,
            "otp_code": self.demo_otp,
            "country_code": "+1"
        }
        
        success, response = self.run_test(
            "Phone Auth - Verify OTP",
            "POST",
            "auth/verify-otp",
            200,
            data=verification_data
        )
        
        if success and 'access_token' in response:
            self.phone_token = response['access_token']
            return True
        return success

    def test_phone_auth_invalid_otp(self):
        """Test phone authentication with invalid OTP"""
        if not hasattr(self, 'test_phone'):
            self.log_test("Phone Auth - Invalid OTP", False, "No phone number available")
            return False
            
        verification_data = {
            "phone_number": self.test_phone,
            "otp_code": "000000",  # Invalid OTP
            "country_code": "+1"
        }
        
        success, response = self.run_test(
            "Phone Auth - Invalid OTP",
            "POST",
            "auth/verify-otp",
            400,
            data=verification_data
        )
        return success

    def test_auth_methods_endpoint(self):
        """Test auth methods endpoint"""
        success, response = self.run_test(
            "Get Auth Methods",
            "GET",
            "auth/methods",
            200
        )
        
        if success:
            required_fields = ['supported_methods', 'phone_auth']
            missing_fields = [field for field in required_fields if field not in response]
            
            if missing_fields:
                self.log_test("Auth Methods Structure", False, f"Missing fields: {missing_fields}")
                return False
            return True
        return False

    def test_registration_duplicate_email(self):
        """Test registration with duplicate email"""
        if not hasattr(self, 'test_email'):
            self.log_test("Duplicate Email Registration", False, "No test email available")
            return False
            
        duplicate_user_data = {
            "email": self.test_email,
            "password": "AnotherPass123!",
            "name": "Another User"
        }
        
        success, response = self.run_test(
            "Registration with Duplicate Email",
            "POST",
            "auth/register",
            400,
            data=duplicate_user_data
        )
        return success

    def test_authentication_flow(self):
        """Test complete authentication flow"""
        print("\n🔐 Testing Authentication Flow...")
        
        # Test registration
        if not self.test_user_registration():
            return False
            
        # Test duplicate registration
        self.test_registration_duplicate_email()
            
        # Clear token to test login
        old_token = self.token
        self.token = None
        
        # Test login
        if not self.test_user_login():
            return False
            
        # Test invalid login
        self.test_invalid_login()
            
        # Test protected endpoint
        if not self.test_get_current_user():
            return False
            
        # Test JWT token validation
        if not self.test_jwt_token_validation():
            return False
            
        # Test existing user login
        self.test_existing_user_login()
        
        # Test auth methods endpoint
        self.test_auth_methods_endpoint()
        
        # Test token structure
        self.test_token_expiry_structure()
        
        # Test endpoints without token
        self.test_auth_endpoints_without_token()
        
        return True

    def test_phone_authentication_flow(self):
        """Test complete phone authentication flow"""
        print("\n📱 Testing Phone Authentication Flow...")
        
        # Test send OTP
        if not self.test_phone_auth_send_otp():
            return False
            
        # Test invalid OTP
        self.test_phone_auth_invalid_otp()
            
        # Test valid OTP verification
        if not self.test_phone_auth_verify_otp():
            return False
            
        # Test protected endpoint with phone token
        if hasattr(self, 'phone_token'):
            old_token = self.token
            self.token = self.phone_token
            
            success, response = self.run_test(
                "Protected Endpoint with Phone Token",
                "GET",
                "auth/me",
                200
            )
            
            self.token = old_token
            return success
            
        return True

    def test_transaction_flow(self):
        """Test complete transaction flow"""
        print("\n💰 Testing Transaction Flow...")
        
        if not self.test_get_categories():
            return False
            
        if not self.test_create_transaction():
            return False
            
        if not self.test_get_transactions():
            return False
            
        if not self.test_delete_transaction():
            return False
            
        return True

    def test_budget_flow(self):
        """Test complete budget flow"""
        print("\n🎯 Testing Budget Flow...")
        
        if not self.test_create_budget():
            return False
            
        if not self.test_get_budgets():
            return False
            
        return True

    def test_dashboard_flow(self):
        """Test dashboard functionality"""
        print("\n📊 Testing Dashboard Flow...")
        
        return self.test_get_dashboard()

    def test_ai_features(self):
        """Test AI-powered features"""
        print("\n🤖 Testing AI Features...")
        
        return self.test_receipt_scanning()

    def run_authentication_tests_only(self):
        """Run only authentication tests as requested"""
        print("🚀 Starting Personal Finance API Authentication Tests...")
        print(f"   Base URL: {self.base_url}")
        print("=" * 60)
        
        # Test email/password authentication flow
        auth_success = self.test_authentication_flow()
        
        # Test phone authentication flow
        phone_auth_success = self.test_phone_authentication_flow()
        
        return self.generate_report()

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting Personal Finance API Tests...")
        print(f"   Base URL: {self.base_url}")
        print("=" * 60)
        
        # Test authentication flow
        auth_success = self.test_authentication_flow()
        
        if not auth_success:
            print("\n❌ Authentication failed - stopping tests")
            return self.generate_report()
        
        # Test phone authentication flow
        self.test_phone_authentication_flow()
        
        # Test other flows
        self.test_transaction_flow()
        self.test_budget_flow()
        self.test_dashboard_flow()
        self.test_ai_features()
        
        return self.generate_report()

    def generate_report(self):
        """Generate test report"""
        print("\n" + "=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        print(f"Tests Run: {self.tests_run}")
        print(f"Tests Passed: {self.tests_passed}")
        print(f"Tests Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run)*100:.1f}%")
        
        # Detailed results
        print("\n📋 DETAILED RESULTS:")
        for result in self.test_results:
            status = "✅" if result['success'] else "❌"
            print(f"{status} {result['test']}")
            if not result['success'] and result['details']:
                print(f"   └─ {result['details']}")
        
        return {
            "total_tests": self.tests_run,
            "passed_tests": self.tests_passed,
            "failed_tests": self.tests_run - self.tests_passed,
            "success_rate": (self.tests_passed/self.tests_run)*100 if self.tests_run > 0 else 0,
            "results": self.test_results
        }

def main():
    """Main test execution"""
    tester = PersonalFinanceAPITester()
    
    # Check if we should run only authentication tests
    if len(sys.argv) > 1 and sys.argv[1] == "--auth-only":
        report = tester.run_authentication_tests_only()
    else:
        report = tester.run_all_tests()
    
    # Return appropriate exit code
    return 0 if report['failed_tests'] == 0 else 1

if __name__ == "__main__":
    sys.exit(main())