import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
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

  useEffect(() => {
    fetchUserData();
    fetchCurrencies();
  }, []);

  const fetchUserData = async () => {
    try {
      const response = await axios.get('/auth/me');
      setCurrentUser(response.data);
      setSelectedCurrency(response.data.base_currency || 'USD');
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
                <Select 
                  value={selectedCurrency}
                  onValueChange={setSelectedCurrency}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(currencies).map(([code, info]) => (
                      <SelectItem key={code} value={code}>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm">{info.symbol}</span>
                          <span className="font-medium">{code}</span>
                          <span className="text-gray-600">- {info.name}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
  );
};

export default Settings;