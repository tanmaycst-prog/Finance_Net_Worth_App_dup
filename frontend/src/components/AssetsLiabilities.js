import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Textarea } from './ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { 
  Plus, 
  Home, 
  Car, 
  CreditCard, 
  PiggyBank,
  Building,
  Gem,
  Briefcase,
  Edit,
  Trash2,
  TrendingUp,
  TrendingDown,
  Calendar
} from 'lucide-react';
import { toast } from 'sonner';

const AssetsLiabilities = () => {
  const [assets, setAssets] = useState([]);
  const [liabilities, setLiabilities] = useState([]);
  const [assetCategories, setAssetCategories] = useState({});
  const [liabilityCategories, setLiabilityCategories] = useState({});
  const [currencies, setCurrencies] = useState({});
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [dialogType, setDialogType] = useState('asset'); // 'asset' or 'liability'
  const [editingItem, setEditingItem] = useState(null);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const [formData, setFormData] = useState({
    name: '',
    category: '',
    value: '',
    currency: 'USD', // Will be updated to user's base currency
    description: '',
    acquisition_date: '',
    due_date: '',
    interest_rate: '',
    financial_year: new Date().getFullYear()
  });

  useEffect(() => {
    fetchUserData();
    fetchData();
    fetchCategories();
    fetchCurrencies();
  }, [selectedYear]);

  // Update default currency when user data is loaded
  useEffect(() => {
    if (currentUser?.base_currency) {
      setFormData(prev => ({
        ...prev,
        currency: currentUser.base_currency
      }));
    }
  }, [currentUser]);

  const fetchUserData = async () => {
    try {
      const response = await axios.get('/auth/me');
      setCurrentUser(response.data);
    } catch (error) {
      console.error('Failed to load user data:', error);
    }
  };

  const fetchData = async () => {
    try {
      const [assetsRes, liabilitiesRes] = await Promise.all([
        axios.get(`/assets?year=${selectedYear}`),
        axios.get(`/liabilities?year=${selectedYear}`)
      ]);
      
      setAssets(assetsRes.data);
      setLiabilities(liabilitiesRes.data);
    } catch (error) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const [assetCategoriesRes, liabilityCategoriesRes] = await Promise.all([
        axios.get('/asset-categories'),
        axios.get('/liability-categories')
      ]);
      
      setAssetCategories(assetCategoriesRes.data);
      setLiabilityCategories(liabilityCategoriesRes.data);
    } catch (error) {
      console.error('Failed to load categories');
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

  const formatCurrency = (amount, currency = null) => {
    try {
      // Use user's base currency if no currency specified
      const currencyToUse = currency || currentUser?.base_currency || 'USD';
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currencyToUse
      }).format(amount);
    } catch (error) {
      const currencyToUse = currency || currentUser?.base_currency || 'USD';
      const symbol = currencies[currencyToUse]?.symbol || '$';
      return `${symbol}${amount.toLocaleString()}`;
    }
  };

  const openDialog = (type, item = null) => {
    setDialogType(type);
    setEditingItem(item);
    
    if (item) {
      setFormData({
        name: item.name || '',
        category: item.category || '',
        value: item.value?.toString() || item.amount?.toString() || '',
        currency: item.currency || 'USD',
        description: item.description || '',
        acquisition_date: item.acquisition_date || '',
        due_date: item.due_date || '',
        interest_rate: item.interest_rate?.toString() || '',
        financial_year: item.financial_year || selectedYear
      });
    } else {
      setFormData({
        name: '',
        category: '',
        value: '',
        currency: currentUser?.base_currency || 'USD',
        description: '',
        acquisition_date: '',
        due_date: '',
        interest_rate: '',
        financial_year: selectedYear
      });
    }
    
    setShowDialog(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const endpoint = dialogType === 'asset' ? '/assets' : '/liabilities';
      const payload = {
        name: formData.name,
        category: formData.category,
        [dialogType === 'asset' ? 'value' : 'amount']: parseFloat(formData.value),
        currency: formData.currency,
        description: formData.description,
        financial_year: parseInt(formData.financial_year)
      };

      if (dialogType === 'asset' && formData.acquisition_date) {
        payload.acquisition_date = formData.acquisition_date;
      }

      if (dialogType === 'liability') {
        if (formData.due_date) payload.due_date = formData.due_date;
        if (formData.interest_rate) payload.interest_rate = parseFloat(formData.interest_rate);
      }

      if (editingItem) {
        await axios.put(`${endpoint}/${editingItem.id}`, payload);
        toast.success(`${dialogType} updated successfully`);
      } else {
        await axios.post(endpoint, payload);
        toast.success(`${dialogType} added successfully`);
      }

      setShowDialog(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || `Failed to save ${dialogType}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (type, id) => {
    if (!window.confirm(`Are you sure you want to delete this ${type}?`)) return;

    try {
      const endpoint = type === 'asset' ? '/assets' : '/liabilities';
      await axios.delete(`${endpoint}/${id}`);
      toast.success(`${type} deleted successfully`);
      fetchData();
    } catch (error) {
      toast.error(`Failed to delete ${type}`);
    }
  };

  const getCategoryIcon = (category, type) => {
    const iconProps = { className: "w-5 h-5" };
    
    if (type === 'asset') {
      switch (category) {
        case 'real_estate': return <Home {...iconProps} />;
        case 'vehicles': return <Car {...iconProps} />;
        case 'cash': return <PiggyBank {...iconProps} />;
        case 'investments': return <TrendingUp {...iconProps} />;
        case 'valuables': return <Gem {...iconProps} />;
        case 'business': return <Briefcase {...iconProps} />;
        default: return <Building {...iconProps} />;
      }
    } else {
      switch (category) {
        case 'mortgage': return <Home {...iconProps} />;
        case 'auto_loan': return <Car {...iconProps} />;
        case 'credit_cards': return <CreditCard {...iconProps} />;
        default: return <CreditCard {...iconProps} />;
      }
    }
  };

  const getYearOptions = () => {
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let i = currentYear - 10; i <= currentYear + 1; i++) {
      years.push(i);
    }
    return years;
  };

  const totalAssets = assets.reduce((sum, asset) => sum + (asset.value_base || asset.value), 0);
  const totalLiabilities = liabilities.reduce((sum, liability) => sum + (liability.amount_base || liability.amount), 0);
  const netWorth = totalAssets - totalLiabilities;

  if (loading && assets.length === 0 && liabilities.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-8" data-testid="assets-liabilities">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Assets & Liabilities</h1>
          <p className="text-gray-600">Manage your wealth and track your financial position</p>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-gray-500" />
            <Select value={selectedYear.toString()} onValueChange={(value) => setSelectedYear(parseInt(value))}>
              <SelectTrigger className="w-24">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {getYearOptions().map((year) => (
                  <SelectItem key={year} value={year.toString()}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Assets</p>
                <p className="text-2xl font-bold text-emerald-600">
                  {formatCurrency(totalAssets)}
                </p>
              </div>
              <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Liabilities</p>
                <p className="text-2xl font-bold text-red-600">
                  {formatCurrency(totalLiabilities)}
                </p>
              </div>
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                <TrendingDown className="w-6 h-6 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Net Worth</p>
                <p className={`text-2xl font-bold ${
                  netWorth >= 0 ? 'text-emerald-600' : 'text-red-600'
                }`}>
                  {formatCurrency(netWorth)}
                </p>
              </div>
              <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                netWorth >= 0 ? 'bg-emerald-100' : 'bg-red-100'
              }`}>
                <TrendingUp className={`w-6 h-6 ${
                  netWorth >= 0 ? 'text-emerald-600' : 'text-red-600'
                }`} />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs for Assets and Liabilities */}
      <Tabs defaultValue="assets" className="w-full">
        <div className="flex items-center justify-between mb-6">
          <TabsList className="grid w-64 grid-cols-2">
            <TabsTrigger value="assets">Assets</TabsTrigger>
            <TabsTrigger value="liabilities">Liabilities</TabsTrigger>
          </TabsList>
          
          <div className="flex gap-2">
            <Button 
              onClick={() => openDialog('asset')}
              className="btn-primary"
              data-testid="add-asset-button"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Asset
            </Button>
            <Button 
              onClick={() => openDialog('liability')}
              variant="outline"
              className="btn-secondary"
              data-testid="add-liability-button"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Liability
            </Button>
          </div>
        </div>

        {/* Assets Tab */}
        <TabsContent value="assets" className="space-y-4">
          <Card className="card">
            <CardHeader>
              <CardTitle>Assets ({selectedYear})</CardTitle>
            </CardHeader>
            <CardContent>
              {assets.length > 0 ? (
                <div className="space-y-3">
                  {assets.map((asset) => (
                    <div key={asset.id} className="flex items-center justify-between p-4 bg-emerald-50 rounded-xl border border-emerald-100">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-emerge

ald-100 rounded-full flex items-center justify-center">
                          {getCategoryIcon(asset.category, 'asset')}
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900">{asset.name}</h3>
                          <div className="flex items-center gap-3 mt-1">
                            <span className="text-sm text-gray-600 capitalize">
                              {assetCategories[asset.category]?.name || asset.category.replace(/_/g, ' ')}
                            </span>
                            {asset.acquisition_date && (
                              <span className="text-sm text-gray-500">
                                • {new Date(asset.acquisition_date).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                          {asset.description && (
                            <p className="text-sm text-gray-600 mt-1">{asset.description}</p>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-lg font-bold text-emerald-600">
                            {formatCurrency(asset.value_base || asset.value)}
                          </p>
                          {asset.currency !== (currentUser?.base_currency || 'USD') && (
                            <p className="text-sm text-gray-500">
                              {formatCurrency(asset.value, asset.currency)}
                            </p>
                          )}
                        </div>
                        
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openDialog('asset', asset)}
                            className="text-gray-600 hover:text-gray-900"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete('asset', asset.id)}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <Home className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No Assets</h3>
                  <p className="text-gray-600 mb-4">
                    Start building your wealth by adding your first asset.
                  </p>
                  <Button 
                    onClick={() => openDialog('asset')}
                    className="btn-primary"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add First Asset
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Liabilities Tab */}
        <TabsContent value="liabilities" className="space-y-4">
          <Card className="card">
            <CardHeader>
              <CardTitle>Liabilities ({selectedYear})</CardTitle>
            </CardHeader>
            <CardContent>
              {liabilities.length > 0 ? (
                <div className="space-y-3">
                  {liabilities.map((liability) => (
                    <div key={liability.id} className="flex items-center justify-between p-4 bg-red-50 rounded-xl border border-red-100">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                          {getCategoryIcon(liability.category, 'liability')}
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900">{liability.name}</h3>
                          <div className="flex items-center gap-3 mt-1">
                            <span className="text-sm text-gray-600 capitalize">
                              {liabilityCategories[liability.category]?.name || liability.category.replace(/_/g, ' ')}
                            </span>
                            {liability.interest_rate && (
                              <span className="text-sm text-gray-500">
                                • {liability.interest_rate}% APR
                              </span>
                            )}
                            {liability.due_date && (
                              <span className="text-sm text-gray-500">
                                • Due: {new Date(liability.due_date).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                          {liability.description && (
                            <p className="text-sm text-gray-600 mt-1">{liability.description}</p>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-lg font-bold text-red-600">
                            {formatCurrency(liability.amount_base || liability.amount)}
                          </p>
                          {liability.currency !== (currentUser?.base_currency || 'USD') && (
                            <p className="text-sm text-gray-500">
                              {formatCurrency(liability.amount, liability.currency)}
                            </p>
                          )}
                        </div>
                        
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openDialog('liability', liability)}
                            className="text-gray-600 hover:text-gray-900"
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete('liability', liability.id)}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <CreditCard className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No Liabilities</h3>
                  <p className="text-gray-600 mb-4">
                    Track your debts and liabilities for a complete financial picture.
                  </p>
                  <Button 
                    onClick={() => openDialog('liability')}
                    className="btn-secondary"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Liability
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add/Edit Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingItem ? 'Edit' : 'Add'} {dialogType === 'asset' ? 'Asset' : 'Liability'}
            </DialogTitle>
            <DialogDescription>
              {editingItem 
                ? `Update your ${dialogType} information.`
                : `Add a new ${dialogType} to track your ${dialogType === 'asset' ? 'wealth' : 'debts'}.`
              }
            </DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                placeholder={`Enter ${dialogType} name`}
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                required
                className="input"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="category">Category *</Label>
              <Select 
                value={formData.category}
                onValueChange={(value) => setFormData({...formData, category: value})}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(dialogType === 'asset' ? assetCategories : liabilityCategories).map(([key, category]) => (
                    <SelectItem key={key} value={key}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="value">{dialogType === 'asset' ? 'Value' : 'Amount'} *</Label>
                <Input
                  id="value"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={formData.value}
                  onChange={(e) => setFormData({...formData, value: e.target.value})}
                  required
                  className="input"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="currency">Currency</Label>
                <Select 
                  value={formData.currency}
                  onValueChange={(value) => setFormData({...formData, currency: value})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(currencies).map(([code, info]) => (
                      <SelectItem key={code} value={code}>
                        {info.symbol} {code} - {info.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Optional description"
                value={formData.description}
                onChange={(e) => setFormData({...formData, description: e.target.value})}
                className="input"
                rows={2}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {dialogType === 'asset' && (
                <div className="space-y-2">
                  <Label htmlFor="acquisition_date">Acquisition Date</Label>
                  <Input
                    id="acquisition_date"
                    type="date"
                    value={formData.acquisition_date}
                    onChange={(e) => setFormData({...formData, acquisition_date: e.target.value})}
                    className="input"
                  />
                </div>
              )}

              {dialogType === 'liability' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="due_date">Due Date</Label>
                    <Input
                      id="due_date"
                      type="date"
                      value={formData.due_date}
                      onChange={(e) => setFormData({...formData, due_date: e.target.value})}
                      className="input"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="interest_rate">Interest Rate (%)</Label>
                    <Input
                      id="interest_rate"
                      type="number"
                      step="0.01"
                      placeholder="6.5"
                      value={formData.interest_rate}
                      onChange={(e) => setFormData({...formData, interest_rate: e.target.value})}
                      className="input"
                    />
                  </div>
                </>
              )}

              <div className="space-y-2">
                <Label htmlFor="financial_year">Financial Year</Label>
                <Select 
                  value={formData.financial_year.toString()}
                  onValueChange={(value) => setFormData({...formData, financial_year: parseInt(value)})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {getYearOptions().map((year) => (
                      <SelectItem key={year} value={year.toString()}>
                        {year}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <div className="flex gap-3 pt-4">
              <Button type="submit" className="btn-primary flex-1" disabled={loading}>
                {editingItem ? 'Update' : 'Add'} {dialogType === 'asset' ? 'Asset' : 'Liability'}
              </Button>
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setShowDialog(false)}
                className="btn-secondary"
              >
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AssetsLiabilities;