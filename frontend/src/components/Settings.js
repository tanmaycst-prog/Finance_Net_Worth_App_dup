import React, { useState, useEffect } from 'react';
import axios from 'axios';

// Error Boundary for Settings Page
class SettingsErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Settings Error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-4xl mx-auto p-6">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <h2 className="text-lg font-semibold text-red-800 mb-2">Settings Error</h2>
            <p className="text-red-700 mb-4">Something went wrong while loading the settings page.</p>
            <button 
              onClick={() => window.location.reload()} 
              className="bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
// Removed Select component imports to fix runtime errors
import { Label } from './ui/label';
import { 
  Settings as SettingsIcon, 
  DollarSign, 
  Globe, 
  CheckCircle,
  Loader2
} from 'lucide-react';
import { toast } from 'sonner';

const Settings = () => {
  const [currencies, setCurrencies] = useState({});
  const [currentUser, setCurrentUser] = useState(null);
  const [selectedCurrency, setSelectedCurrency] = useState('USD');
  const [updating, setUpdating] = useState(false);
  const [loading, setLoading] = useState(true);

  // Safe currency updater to prevent runtime errors
  const updateSelectedCurrency = (currency) => {
    try {
      if (currency && typeof currency === 'string') {
        setSelectedCurrency(currency);
      }
    } catch (error) {
      console.error('Error updating selected currency:', error);
    }
  };

  useEffect(() => {
    fetchUserData();
    fetchCurrencies();
  }, []);

  const fetchUserData = async () => {
    try {
      const response = await axios.get('/auth/me');
      setCurrentUser(response.data);
      updateSelectedCurrency(response.data.base_currency || 'USD');
    } catch (error) {
      toast.error('Failed to load user data');
    } finally {
      setLoading(false);
    }
  };

  const fetchCurrencies = async () => {
    try {
      const response = await axios.get('/currencies');
      setCurrencies(response.data);
    } catch (error) {
      console.error('Failed to load currencies');
    }
  };

  const handleCurrencyUpdate = async () => {
    if (selectedCurrency === currentUser?.base_currency) {
      toast.info('Currency is already set to this value');
      return;
    }

    setUpdating(true);
    try {
      const response = await axios.put('/user/preferences', {
        base_currency: selectedCurrency
      });
      
      // Update local user state
      setCurrentUser({ ...currentUser, base_currency: selectedCurrency });
      
      // Show success message with update details
      const updateDetails = response.data;
      if (updateDetails.transactions_updated || updateDetails.budgets_updated) {
        toast.success(
          `Base currency updated to ${selectedCurrency}! ` +
          `Recalculated ${updateDetails.transactions_updated || 0} transactions and ${updateDetails.budgets_updated || 0} budgets.`
        );
      } else {
        toast.success(`Base currency updated to ${selectedCurrency}!`);
      }
      
    } catch (error) {
      console.error('Currency update error:', error);
      
      // Provide more specific error messages
      if (error.response?.status === 400) {
        toast.error('Invalid currency selected. Please choose a supported currency.');
      } else if (error.response?.status === 500) {
        toast.error('Server error while updating currency. Please try again later.');
      } else if (error.code === 'NETWORK_ERROR' || !error.response) {
        toast.error('Network error. Please check your connection and try again.');
      } else {
        toast.error(error.response?.data?.detail || 'Failed to update currency. Please try again.');
      }
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <SettingsErrorBoundary>
      <div className="max-w-4xl mx-auto p-6 space-y-8" data-testid="settings">
      
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-600">Manage your account preferences and app settings</p>
      </div>

      {/* Currency Settings */}
      <Card className="card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5" />
            Currency Preferences
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          
          {/* Current Base Currency */}
          <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center">
                  <DollarSign className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="font-medium text-emerald-900">Current Base Currency</p>
                  <p className="text-sm text-emerald-700">
                    All amounts are converted to this currency for unified reporting
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold text-emerald-900">
                  {currencies[currentUser?.base_currency]?.symbol} {currentUser?.base_currency}
                </p>
                <p className="text-sm text-emerald-700">
                  {currencies[currentUser?.base_currency]?.name}
                </p>
              </div>
            </div>
          </div>

          {/* Change Base Currency */}
          <div className="space-y-4">
            <div>
              <Label className="text-base font-medium">Change Base Currency</Label>
              <p className="text-sm text-gray-600 mt-1">
                Changing your base currency will recalculate all existing transactions and budgets
              </p>
            </div>
            
            <div className="flex items-end gap-4">
              <div className="flex-1 space-y-2">
                <Label htmlFor="currency">Select New Base Currency</Label>
                <select
                  id="currency"
                  value={selectedCurrency || 'USD'}
                  onChange={(e) => {
                    try {
                      const newCurrency = e.target.value;
                      console.log('Currency changed to:', newCurrency);
                      setSelectedCurrency(newCurrency);
                    } catch (error) {
                      console.error('Currency selection error:', error);
                    }
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent bg-white"
                >
                  {Object.keys(currencies).length > 0 ? 
                    Object.entries(currencies).map(([code, info]) => (
                      <option key={code} value={code}>
                        {info?.symbol || '$'} {code} - {info?.name || 'Unknown Currency'}
                      </option>
                    ))
                    :
                    <>
                      <option value="USD">$ USD - US Dollar</option>
                      <option value="EUR">€ EUR - Euro</option>
                      <option value="GBP">£ GBP - British Pound</option>
                      <option value="JPY">¥ JPY - Japanese Yen</option>
                    </>
                  }
                </select>
              </div>
              
              <Button
                onClick={handleCurrencyUpdate}
                disabled={updating || selectedCurrency === currentUser?.base_currency}
                className="btn-primary"
                data-testid="update-currency-button"
              >
                {updating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Updating...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Update Currency
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Currency Information */}
          <div className="border-t pt-4">
            <h3 className="font-medium text-gray-900 mb-3">How Multi-Currency Works</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
              <div>
                <p className="font-medium text-gray-900 mb-1">🔄 Automatic Conversion</p>
                <p>Transactions in foreign currencies are automatically converted to your base currency using real-time exchange rates.</p>
              </div>
              <div>
                <p className="font-medium text-gray-900 mb-1">📊 Unified Reporting</p>
                <p>All reports, budgets, and totals are shown in your base currency for easy comparison.</p>
              </div>
              <div>
                <p className="font-medium text-gray-900 mb-1">💱 Live Exchange Rates</p>
                <p>We fetch the latest exchange rates to ensure accurate conversions for all your transactions.</p>
              </div>
              <div>
                <p className="font-medium text-gray-900 mb-1">🕐 Historical Accuracy</p>
                <p>Past transactions maintain their conversion rates from when they were recorded.</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Supported Currencies */}
      <Card className="card">
        <CardHeader>
          <CardTitle>Supported Currencies</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {Object.entries(currencies).map(([code, info]) => (
              <div 
                key={code} 
                className={`p-3 rounded-lg border transition-all duration-200 ${
                  code === currentUser?.base_currency 
                    ? 'bg-emerald-50 border-emerald-200' 
                    : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-mono text-sm font-medium">{code}</p>
                    <p className="text-xs text-gray-600">{info.name}</p>
                  </div>
                  <span className="text-lg">{info.symbol}</span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      </div>
    </SettingsErrorBoundary>
  );
};

export default Settings;