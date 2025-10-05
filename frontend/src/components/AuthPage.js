import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Eye, EyeOff, Wallet, TrendingUp, Scan, PieChart, Phone, Mail } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';
import PhoneAuthPage from './PhoneAuthPage';
import ForgotPasswordPage from './ForgotPasswordPage';

const AuthPage = ({ onLogin }) => {
  const [authMethod, setAuthMethod] = useState('email'); // 'email', 'phone', or 'forgot'
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loginData, setLoginData] = useState({ email: '', password: '' });
  const [registerData, setRegisterData] = useState({ email: '', password: '', name: '' });

  // Debug: Track isLoading state changes
  React.useEffect(() => {
    console.log('📊 isLoading state changed to:', isLoading);
  }, [isLoading]);

  const handleLogin = async (e) => {
    console.log('📝 Form onSubmit fired', e);
    console.log('📝 Current isLoading state:', isLoading);
    e.preventDefault();
    setIsLoading(true);
    
    console.log('🔄 AuthPage handleLogin - Starting login with:', loginData);
    
    try {
      console.log('🔄 AuthPage handleLogin - Making API call to /auth/login');
      const response = await axios.post('/auth/login', loginData);
      console.log('✅ AuthPage handleLogin - Login successful:', response.data);
      toast.success('Welcome back!');
      console.log('🔄 AuthPage handleLogin - Calling onLogin callback');
      onLogin(response.data.user, response.data.access_token);
    } catch (error) {
      console.error('❌ AuthPage handleLogin - Login failed:', error.response?.data || error.message);
      toast.error(error.response?.data?.detail || 'Login failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const response = await axios.post('/auth/register', registerData);
      toast.success('Account created successfully!');
      onLogin(response.data.user, response.data.access_token);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  // Show phone auth page if selected
  if (authMethod === 'phone') {
    return (
      <PhoneAuthPage 
        onLogin={onLogin}
        onBack={() => setAuthMethod('email')}
      />
    );
  }

  // Show forgot password page if selected
  if (authMethod === 'forgot') {
    return (
      <ForgotPasswordPage 
        onBack={() => setAuthMethod('email')}
        onSuccess={() => {
          setAuthMethod('email');
          toast.success('Password reset complete! Please login with your new password.');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        
        {/* Hero Section */}
        <div className="space-y-8 text-center lg:text-left">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 bg-emerald-100 text-emerald-700 px-4 py-2 rounded-full text-sm font-medium">
              <Wallet className="w-4 h-4" />
              Smart Financial Management
            </div>
            
            <h1 className="text-4xl lg:text-6xl font-bold text-gray-900 leading-tight">
              Take Control of Your
              <span className="gradient-text block">Personal Finances</span>
            </h1>
            
            <p className="text-xl text-gray-600 max-w-2xl">
              AI-powered receipt scanning, real-time budgeting, and intelligent insights 
              to help you achieve your financial goals effortlessly.
            </p>
          </div>

          {/* Hero Image */}
          <div className="relative">
            <img 
              src="https://images.unsplash.com/photo-1681826292838-c37fbd22263a?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1ODF8MHwxfHNlYXJjaHwzfHxmaW5hbmNlJTIwYXBwfGVufDB8fHx8MTc1OTY0ODIyNnww&ixlib=rb-4.1.0&q=85"
              alt="Personal Finance Management"
              className="rounded-2xl shadow-2xl w-full max-w-lg mx-auto lg:mx-0"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-emerald-600/20 to-transparent rounded-2xl"></div>
          </div>

          {/* Feature highlights */}
          <div className="grid grid-cols-2 gap-4 max-w-md mx-auto lg:mx-0">
            <div className="flex items-center gap-3 text-gray-700">
              <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center">
                <Scan className="w-5 h-5 text-emerald-600" />
              </div>
              <span className="font-medium">AI Receipt Scanning</span>
            </div>
            
            <div className="flex items-center gap-3 text-gray-700">
              <div className="w-10 h-10 bg-teal-100 rounded-xl flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-teal-600" />
              </div>
              <span className="font-medium">Real-time Budgets</span>
            </div>
            
            <div className="flex items-center gap-3 text-gray-700">
              <div className="w-10 h-10 bg-cyan-100 rounded-xl flex items-center justify-center">
                <PieChart className="w-5 h-5 text-cyan-600" />
              </div>
              <span className="font-medium">Smart Analytics</span>
            </div>
            
            <div className="flex items-center gap-3 text-gray-700">
              <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
                <Wallet className="w-5 h-5 text-green-600" />
              </div>
              <span className="font-medium">Budget Alerts</span>
            </div>
          </div>
        </div>

        {/* Auth Form */}
        <div className="w-full max-w-md mx-auto">
          <Card className="card animate-scaleIn">
            <CardHeader className="text-center space-y-2">
              <CardTitle className="text-2xl font-bold">Welcome</CardTitle>
              <CardDescription>
                Join thousands managing their finances smarter
              </CardDescription>
            </CardHeader>
            
            <CardContent>
              <Tabs defaultValue="login" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="login" data-testid="login-tab">Sign In</TabsTrigger>
                  <TabsTrigger value="register" data-testid="register-tab">Sign Up</TabsTrigger>
                </TabsList>
                
                <TabsContent value="login" className="space-y-4 mt-6">
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        placeholder="Enter your email"
                        value={loginData.email}
                        onChange={(e) => setLoginData({...loginData, email: e.target.value})}
                        required
                        data-testid="login-email"
                        className="input"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="password">Password</Label>
                      <div className="relative">
                        <Input
                          id="password"
                          type={showPassword ? 'text' : 'password'}
                          placeholder="Enter your password"
                          value={loginData.password}
                          onChange={(e) => setLoginData({...loginData, password: e.target.value})}
                          required
                          data-testid="login-password"
                          className="input pr-10"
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
                    
                    <button 
                      type="submit" 
                      className="btn-primary w-full inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground shadow hover:bg-primary/90 h-9 px-4 py-2"
                      disabled={isLoading}
                      data-testid="login-submit"
                      onClick={(e) => {
                        console.log('🖱️ Native button onClick fired', e);
                        console.log('🖱️ Current isLoading:', isLoading);
                        console.log('🖱️ Button disabled:', isLoading);
                      }}
                    >
                      {isLoading ? 'Signing in...' : 'Sign In'}
                    </button>
                    
                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => setAuthMethod('forgot')}
                        className="text-sm text-emerald-600 hover:text-emerald-700 font-medium"
                        data-testid="forgot-password-link"
                      >
                        Forgot your password?
                      </button>
                    </div>
                  </form>
                </TabsContent>
                
                <TabsContent value="register" className="space-y-4 mt-6">
                  <form onSubmit={handleRegister} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Full Name</Label>
                      <Input
                        id="name"
                        type="text"
                        placeholder="Enter your full name"
                        value={registerData.name}
                        onChange={(e) => setRegisterData({...registerData, name: e.target.value})}
                        required
                        data-testid="register-name"
                        className="input"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="email-register">Email</Label>
                      <Input
                        id="email-register"
                        type="email"
                        placeholder="Enter your email"
                        value={registerData.email}
                        onChange={(e) => setRegisterData({...registerData, email: e.target.value})}
                        required
                        data-testid="register-email"
                        className="input"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="password-register">Password</Label>
                      <div className="relative">
                        <Input
                          id="password-register"
                          type={showPassword ? 'text' : 'password'}
                          placeholder="Create a password"
                          value={registerData.password}
                          onChange={(e) => setRegisterData({...registerData, password: e.target.value})}
                          required
                          data-testid="register-password"
                          className="input pr-10"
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
                    
                    <Button 
                      type="submit" 
                      className="btn-primary w-full"
                      disabled={isLoading}
                      data-testid="register-submit"
                    >
                      {isLoading ? 'Creating Account...' : 'Create Account'}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
              
              {/* Alternative Auth Methods */}
              <div className="mt-6 space-y-3">
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-gray-200" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-white px-2 text-gray-500">Or continue with</span>
                  </div>
                </div>
                
                <Button
                  onClick={() => setAuthMethod('phone')}
                  variant="outline"
                  className="w-full btn-secondary"
                  data-testid="phone-auth-button"
                >
                  <Phone className="w-4 h-4 mr-2" />
                  Continue with Phone Number
                </Button>
              </div>
            </CardContent>
          </Card>
          
          <p className="text-center text-sm text-gray-500 mt-4">
            By continuing, you agree to our Terms of Service and Privacy Policy
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;