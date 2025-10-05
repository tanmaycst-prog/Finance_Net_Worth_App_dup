import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { 
  ArrowLeft, 
  Mail, 
  Shield, 
  Clock,
  RefreshCw,
  Check,
  Eye,
  EyeOff
} from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

const ForgotPasswordPage = ({ onBack, onSuccess }) => {
  const [step, setStep] = useState('email'); // 'email', 'code', or 'password'
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [codeExpiry, setCodeExpiry] = useState(null);

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    
    if (!email) {
      toast.error('Please enter your email address');
      return;
    }

    setIsLoading(true);

    try {
      const response = await axios.post('/auth/forgot-password', { email });
      
      // Set code expiry timer
      const expiryTime = new Date().getTime() + (response.data.expires_in * 1000);
      setCodeExpiry(expiryTime);
      
      setStep('code');
      toast.success('Reset code sent! Check your email and backend logs for demo.');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to send reset code');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCodeSubmit = async (e) => {
    e.preventDefault();
    
    if (!resetCode || resetCode.length !== 6) {
      toast.error('Please enter the 6-digit reset code');
      return;
    }

    setStep('password');
    toast.info('Enter your new password');
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    
    if (!newPassword || newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setIsLoading(true);

    try {
      await axios.post('/auth/reset-password', {
        email,
        reset_code: resetCode,
        new_password: newPassword
      });
      
      toast.success('Password reset successful! You can now login with your new password.');
      onSuccess();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to reset password');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = async () => {
    setIsLoading(true);

    try {
      const response = await axios.post('/auth/forgot-password', { email });
      
      // Set new code expiry timer
      const expiryTime = new Date().getTime() + (response.data.expires_in * 1000);
      setCodeExpiry(expiryTime);
      
      toast.success('New reset code sent!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to resend code');
    } finally {
      setIsLoading(false);
    }
  };

  const getRemainingTime = () => {
    if (!codeExpiry) return 0;
    const now = new Date().getTime();
    const timeLeft = Math.max(0, codeExpiry - now);
    return Math.ceil(timeLeft / 1000);
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getStepTitle = () => {
    switch (step) {
      case 'email': return 'Reset Your Password';
      case 'code': return 'Enter Reset Code';
      case 'password': return 'Set New Password';
      default: return 'Reset Password';
    }
  };

  const getStepDescription = () => {
    switch (step) {
      case 'email': return 'Enter your email address to receive a password reset code';
      case 'code': return 'Enter the 6-digit code sent to your email';
      case 'password': return 'Create a new secure password for your account';
      default: return '';
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        
        {/* Back Button */}
        <Button
          variant="ghost"
          onClick={onBack}
          className="mb-4 text-gray-600 hover:text-gray-900"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Login
        </Button>

        <Card className="card animate-scaleIn">
          <CardHeader className="text-center space-y-2">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-2">
              {step === 'email' && <Mail className="w-8 h-8 text-blue-600" />}
              {step === 'code' && <Shield className="w-8 h-8 text-blue-600" />}
              {step === 'password' && <Check className="w-8 h-8 text-blue-600" />}
            </div>
            <CardTitle className="text-2xl font-bold">
              {getStepTitle()}
            </CardTitle>
            <CardDescription>
              {getStepDescription()}
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            {step === 'email' && (
              <form onSubmit={handleEmailSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="Enter your registered email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="input"
                    data-testid="reset-email-input"
                  />
                </div>
                
                <Button 
                  type="submit" 
                  className="btn-primary w-full"
                  disabled={isLoading}
                  data-testid="send-reset-code-button"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Sending Code...
                    </>
                  ) : (
                    <>
                      <Mail className="w-4 h-4 mr-2" />
                      Send Reset Code
                    </>
                  )}
                </Button>

                {/* Demo Notice */}
                <div className="mt-4 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                  <div className="flex items-start gap-3">
                    <Shield className="w-5 h-5 text-yellow-600 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-medium text-yellow-900">Demo Mode</p>
                      <p className="text-yellow-700">
                        In demo mode, the reset code will be displayed in the backend logs. 
                        Check the console output for your 6-digit reset code.
                      </p>
                    </div>
                  </div>
                </div>
              </form>
            )}

            {step === 'code' && (
              <form onSubmit={handleCodeSubmit} className="space-y-4">
                <div className="text-center">
                  <p className="text-sm text-gray-600 mb-4">
                    Code sent to: <span className="font-medium">{email}</span>
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reset-code">Reset Code</Label>
                  <Input
                    id="reset-code"
                    type="text"
                    placeholder="Enter 6-digit code"
                    value={resetCode}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setResetCode(value);
                    }}
                    maxLength={6}
                    className="input text-center text-2xl tracking-widest font-mono"
                    data-testid="reset-code-input"
                  />
                </div>

                {/* Timer */}
                {codeExpiry && getRemainingTime() > 0 && (
                  <div className="flex items-center justify-center gap-2 text-sm text-gray-600">
                    <Clock className="w-4 h-4" />
                    <span>Code expires in {formatTime(getRemainingTime())}</span>
                  </div>
                )}

                <Button 
                  type="submit" 
                  className="btn-primary w-full"
                  disabled={resetCode.length !== 6}
                  data-testid="verify-reset-code-button"
                >
                  <Check className="w-4 h-4 mr-2" />
                  Verify Code
                </Button>

                {/* Resend Option */}
                <div className="text-center">
                  <p className="text-sm text-gray-600">
                    Didn't receive the code?{' '}
                    <button
                      type="button"
                      onClick={handleResendCode}
                      disabled={isLoading}
                      className="font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                      data-testid="resend-reset-code-button"
                    >
                      Resend Code
                    </button>
                  </p>
                </div>
              </form>
            )}

            {step === 'password' && (
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="new-password">New Password</Label>
                  <div className="relative">
                    <Input
                      id="new-password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter new password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      minLength={6}
                      className="input pr-10"
                      data-testid="new-password-input"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirm-password">Confirm New Password</Label>
                  <Input
                    id="confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                    className="input"
                    data-testid="confirm-password-input"
                  />
                </div>

                {/* Password Requirements */}
                <div className="text-sm text-gray-600 space-y-1">
                  <p className="font-medium">Password requirements:</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li className={newPassword.length >= 6 ? 'text-green-600' : 'text-gray-600'}>
                      At least 6 characters
                    </li>
                    <li className={newPassword === confirmPassword && newPassword ? 'text-green-600' : 'text-gray-600'}>
                      Passwords match
                    </li>
                  </ul>
                </div>
                
                <Button 
                  type="submit" 
                  className="btn-primary w-full"
                  disabled={isLoading || !newPassword || newPassword !== confirmPassword}
                  data-testid="reset-password-button"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Resetting Password...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4 mr-2" />
                      Reset Password
                    </>
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;