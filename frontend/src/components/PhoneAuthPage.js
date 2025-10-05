import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';

// Error Boundary Component
class PhoneAuthErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Phone Auth Error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-4">
          <Card className="w-full max-w-md">
            <CardHeader className="text-center">
              <CardTitle className="text-red-600">Phone Verification Error</CardTitle>
              <CardDescription>Something went wrong. Please try again.</CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <button 
                onClick={() => window.location.reload()} 
                className="bg-emerald-600 text-white px-4 py-2 rounded"
              >
                Reload Page
              </button>
            </CardContent>
          </Card>
        </div>
      );
    }
    return this.props.children;
  }
}
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
// Removed Select component imports to fix runtime errors
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { 
  Phone, 
  MessageCircle, 
  ArrowLeft, 
  Shield, 
  Clock,
  RefreshCw,
  Check
} from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

const PhoneAuthPage = ({ onLogin, onBack }) => {
  const [step, setStep] = useState('phone'); // 'phone' or 'otp'
  const [isLoading, setIsLoading] = useState(false);
  const [phoneData, setPhoneData] = useState({
    country_code: '+1',
    phone_number: ''
  });

  // Safe state updater for phone data
  const updatePhoneData = (updates) => {
    try {
      setPhoneData(prevData => ({
        ...prevData,
        ...updates
      }));
    } catch (error) {
      console.error('Error updating phone data:', error);
    }
  };
  const [otpData, setOtpData] = useState({
    otp_code: '',
    phone_number: ''
  });
  const [otpExpiry, setOtpExpiry] = useState(null);
  const [canResend, setCanResend] = useState(false);
  const [countries, setCountries] = useState([
    {"code": "+1", "name": "United States/Canada"},
    {"code": "+44", "name": "United Kingdom"},
    {"code": "+91", "name": "India"}
  ]);
  const [demoOtp, setDemoOtp] = useState(null);

  useEffect(() => {
    fetchAuthMethods();
  }, []);

  useEffect(() => {
    let timer;
    try {
      if (otpExpiry && typeof otpExpiry === 'number') {
        timer = setInterval(() => {
          try {
            const now = new Date().getTime();
            const timeLeft = otpExpiry - now;
            
            if (timeLeft <= 0) {
              setCanResend(true);
              setOtpExpiry(null);
            }
          } catch (error) {
            console.error('Timer error:', error);
            setCanResend(true);
            setOtpExpiry(null);
          }
        }, 1000);
      }
    } catch (error) {
      console.error('useEffect timer setup error:', error);
    }
    
    return () => {
      try {
        if (timer) clearInterval(timer);
      } catch (error) {
        console.error('Timer cleanup error:', error);
      }
    };
  }, [otpExpiry]);

  const fetchAuthMethods = async () => {
    try {
      const response = await axios.get('/auth/methods');
      if (response.data?.phone_auth?.supported_countries) {
        setCountries(response.data.phone_auth.supported_countries);
      } else {
        // Fallback countries if API response is malformed
        setCountries([
          {"code": "+1", "name": "United States/Canada"},
          {"code": "+44", "name": "United Kingdom"},
          {"code": "+91", "name": "India"}
        ]);
      }
    } catch (error) {
      console.error('Failed to load auth methods:', error);
      // Set fallback countries on error
      setCountries([
        {"code": "+1", "name": "United States/Canada"},
        {"code": "+44", "name": "United Kingdom"},
        {"code": "+91", "name": "India"}
      ]);
    }
  };

  const formatPhoneNumber = (phone) => {
    // Remove all non-digits
    const digits = phone.replace(/\D/g, '');
    
    // Format based on length (assuming US format for demo)
    if (digits.length >= 10) {
      return `(${digits.slice(-10, -7)}) ${digits.slice(-7, -4)}-${digits.slice(-4)}`;
    } else if (digits.length >= 7) {
      return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    } else if (digits.length >= 4) {
      return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    }
    return digits;
  };

  const handlePhoneSubmit = async (e) => {
    try {
      e?.preventDefault?.();
      
      if (!phoneData?.phone_number?.trim()) {
        toast.error('Please enter your phone number');
        return;
      }

      setIsLoading(true);

      const response = await axios.post('/auth/send-otp', phoneData);
      
      if (response?.data) {
        setOtpData(prevData => ({
          ...prevData,
          phone_number: response.data.phone_number || phoneData.phone_number
        }));
        
        // Set OTP expiry timer with validation
        const expiresIn = response.data.expires_in || 300; // Default 5 minutes
        const expiryTime = new Date().getTime() + (expiresIn * 1000);
        setOtpExpiry(expiryTime);
        setCanResend(false);
        
        // Store demo OTP if available
        if (response.data.demo_otp) {
          setDemoOtp(response.data.demo_otp);
          console.log('🔐 DEMO OTP:', response.data.demo_otp);
        }
        
        setStep('otp');
        toast.success('Verification code sent to your phone!');
      }
    } catch (error) {
      console.error('Phone submit error:', error);
      toast.error(error?.response?.data?.detail || 'Failed to send verification code');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpSubmit = async (e) => {
    try {
      e?.preventDefault?.();
      
      if (!otpData?.otp_code || otpData.otp_code.length !== 6) {
        toast.error('Please enter the 6-digit verification code');
        return;
      }

      setIsLoading(true);

      const response = await axios.post('/auth/verify-otp', {
        phone_number: otpData.phone_number,
        otp_code: otpData.otp_code,
        country_code: phoneData.country_code
      });
      
      if (response?.data?.user && response?.data?.access_token && typeof onLogin === 'function') {
        toast.success('Phone verification successful!');
        onLogin(response.data.user, response.data.access_token);
      } else {
        throw new Error('Invalid response format from server');
      }
    } catch (error) {
      console.error('OTP submit error:', error);
      toast.error(error?.response?.data?.detail || error?.message || 'Invalid verification code');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    setIsLoading(true);

    try {
      const response = await axios.post('/auth/resend-otp', phoneData);
      
      // Set new OTP expiry timer
      const expiryTime = new Date().getTime() + (response.data.expires_in * 1000);
      setOtpExpiry(expiryTime);
      setCanResend(false);
      
      toast.success('New verification code sent!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to resend code');
    } finally {
      setIsLoading(false);
    }
  };

  const getRemainingTime = () => {
    try {
      if (!otpExpiry || typeof otpExpiry !== 'number') return 0;
      const now = new Date().getTime();
      const timeLeft = Math.max(0, otpExpiry - now);
      return Math.ceil(timeLeft / 1000);
    } catch (error) {
      console.error('getRemainingTime error:', error);
      return 0;
    }
  };

  const formatTime = (seconds) => {
    try {
      if (typeof seconds !== 'number' || isNaN(seconds)) return '0:00';
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      return `${mins}:${secs.toString().padStart(2, '0')}`;
    } catch (error) {
      console.error('formatTime error:', error);
      return '0:00';
    }
  };

  return (
    <PhoneAuthErrorBoundary>
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md">
        
        {/* Back Button */}
        <Button
          variant="ghost"
          onClick={onBack}
          className="mb-4 text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Login Options
        </Button>

        <Card className="card animate-scaleIn">
          <CardHeader className="text-center space-y-2">
            <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-2">
              <Phone className="w-8 h-8 text-emerald-600" />
            </div>
            <CardTitle className="text-2xl font-bold">
              {step === 'phone' ? 'Phone Verification' : 'Enter Verification Code'}
            </CardTitle>
            <CardDescription>
              {step === 'phone' 
                ? 'Enter your phone number to receive a verification code'
                : 'We sent a 6-digit code to your phone number'
              }
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            {step === 'phone' ? (
              <form onSubmit={handlePhoneSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="country-code">Country</Label>
                  <select
                    id="country-code"
                    value={phoneData.country_code || '+1'}
                    onChange={(e) => {
                      try {
                        const newCountryCode = e.target.value;
                        console.log('Country changed to:', newCountryCode);
                        setPhoneData(prevData => ({
                          ...prevData,
                          country_code: newCountryCode
                        }));
                      } catch (error) {
                        console.error('Country selection error:', error);
                      }
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent bg-white"
                  >
                    {Array.isArray(countries) && countries.length > 0 ? 
                      countries.map((country) => {
                        if (!country?.code || !country?.name) return null;
                        return (
                          <option key={country.code} value={country.code}>
                            {country.code} - {country.name}
                          </option>
                        );
                      }).filter(Boolean)
                      : 
                      <>
                        <option value="+1">+1 - United States/Canada</option>
                        <option value="+44">+44 - United Kingdom</option>
                        <option value="+91">+91 - India</option>
                      </>
                    }
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <div className="flex">
                    <div className="flex items-center px-3 bg-gray-100 border border-r-0 border-gray-300 rounded-l-lg">
                      <span className="text-gray-600 font-medium">{phoneData?.country_code || '+1'}</span>
                    </div>
                    <Input
                      id="phone"
                      type="tel"
                      placeholder="Enter your phone number"
                      value={phoneData.phone_number || ''}
                      onChange={(e) => {
                        try {
                          updatePhoneData({ phone_number: e.target.value });
                        } catch (error) {
                          console.error('Phone input error:', error);
                        }
                      }}
                      required
                      className="rounded-l-none border-l-0 focus:border-l"
                      data-testid="phone-number-input"
                    />
                  </div>
                  <p className="text-xs text-gray-500">
                    We'll send you a verification code via SMS
                  </p>
                </div>
                
                <Button 
                  type="submit" 
                  className="btn-primary w-full"
                  disabled={isLoading}
                  data-testid="send-otp-button"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Sending Code...
                    </>
                  ) : (
                    <>
                      <MessageCircle className="w-4 h-4 mr-2" />
                      Send Verification Code
                    </>
                  )}
                </Button>

                {/* Demo Notice */}
                <div className="mt-6 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                  <div className="flex items-start gap-3">
                    <Shield className="w-5 h-5 text-yellow-600 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-medium text-yellow-900">Demo Mode Active</p>
                      <p className="text-yellow-700">
                        SMS codes are displayed in the backend console logs. After clicking "Send Code", 
                        check the browser's developer console or backend logs for your 6-digit verification code.
                      </p>
                    </div>
                  </div>
                </div>
              </form>
            ) : (
              <form onSubmit={handleOtpSubmit} className="space-y-4">
                <div className="text-center">
                  <p className="text-sm text-gray-600 mb-4">
                    Code sent to: <span className="font-medium">{otpData.phone_number}</span>
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="otp">Verification Code</Label>
                  <Input
                    id="otp"
                    type="text"
                    placeholder="Enter 6-digit code"
                    value={otpData.otp_code}
                    onChange={(e) => {
                      // Only allow numbers and limit to 6 digits
                      const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setOtpData({...otpData, otp_code: value});
                    }}
                    maxLength={6}
                    className="input text-center text-2xl tracking-widest font-mono"
                    data-testid="otp-input"
                    autoComplete="one-time-code"
                  />
                </div>

                {/* Timer */}
                {otpExpiry && !canResend && (
                  <div className="flex items-center justify-center gap-2 text-sm text-gray-600">
                    <Clock className="w-4 h-4" />
                    <span>Code expires in {formatTime(getRemainingTime())}</span>
                  </div>
                )}

                <Button 
                  type="submit" 
                  className="btn-primary w-full"
                  disabled={isLoading || otpData.otp_code.length !== 6}
                  data-testid="verify-otp-button"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-2" />
                      Verify & Continue
                    </>
                  )}
                </Button>

                {/* Resend Option */}
                <div className="text-center">
                  <p className="text-sm text-gray-600">
                    Didn't receive the code?{' '}
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={!canResend || isLoading}
                      className={`font-medium ${
                        canResend && !isLoading
                          ? 'text-emerald-600 hover:text-emerald-700 cursor-pointer'
                          : 'text-gray-400 cursor-not-allowed'
                      }`}
                      data-testid="resend-otp-button"
                    >
                      Resend Code
                    </button>
                  </p>
                </div>

                {/* Demo OTP Display */}
                {demoOtp && (
                  <div className="mt-4 p-4 bg-emerald-50 rounded-lg border border-emerald-200">
                    <div className="text-center">
                      <p className="text-sm font-medium text-emerald-900 mb-2">Demo Mode - Your Verification Code:</p>
                      <p className="text-3xl font-mono font-bold text-emerald-700 tracking-wider">
                        {demoOtp}
                      </p>
                      <p className="text-xs text-emerald-600 mt-2">
                        Copy this code and paste it above ↑
                      </p>
                    </div>
                  </div>
                )}

                {/* Change Phone Number */}
                <div className="text-center pt-4 border-t">
                  <button
                    type="button"
                    onClick={() => setStep('phone')}
                    className="text-sm text-gray-600 hover:text-gray-900 font-medium"
                  >
                    Use a different phone number
                  </button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Benefits */}
        <div className="mt-6 text-center">
          <p className="text-sm text-gray-500 mb-3">Why choose phone verification?</p>
          <div className="grid grid-cols-1 gap-2 text-xs text-gray-600">
            <div className="flex items-center justify-center gap-2">
              <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
              <span>No passwords to remember</span>
            </div>
            <div className="flex items-center justify-center gap-2">
              <div className="w-2 h-2 bg-teal-500 rounded-full"></div>
              <span>Instant secure access</span>
            </div>
            <div className="flex items-center justify-center gap-2">
              <div className="w-2 h-2 bg-cyan-500 rounded-full"></div>
              <span>Works on any device</span>
            </div>
          </div>
          </div>
        </div>
      </div>
    </PhoneAuthErrorBoundary>
  );
};

export default PhoneAuthPage;