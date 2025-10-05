import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  Home, 
  Car, 
  CreditCard,
  PieChart as PieChartIcon,
  BarChart3,
  Plus,
  FileText,
  Calendar
} from 'lucide-react';
import { LineChart, Line, PieChart, Pie, Cell, ResponsiveContainer, XAxis, YAxis, Tooltip, Legend, BarChart, Bar } from 'recharts';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';

const COLORS = ['#059669', '#0d9488', '#0891b2', '#7c3aed', '#dc2626', '#ea580c', '#f59e0b', '#84cc16'];

const NetWorth = () => {
  const [netWorthData, setNetWorthData] = useState(null);
  const [assets, setAssets] = useState([]);
  const [liabilities, setLiabilities] = useState([]);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNetWorthData();
    fetchAssets();
    fetchLiabilities();
  }, [selectedYear]);

  const fetchNetWorthData = async () => {
    try {
      const response = await axios.get(`/net-worth?year=${selectedYear}`);
      setNetWorthData(response.data);
    } catch (error) {
      toast.error('Failed to load net worth data');
    } finally {
      setLoading(false);
    }
  };

  const fetchAssets = async () => {
    try {
      const response = await axios.get(`/assets?year=${selectedYear}`);
      setAssets(response.data);
    } catch (error) {
      console.error('Failed to load assets');
    }
  };

  const fetchLiabilities = async () => {
    try {
      const response = await axios.get(`/liabilities?year=${selectedYear}`);
      setLiabilities(response.data);
    } catch (error) {
      console.error('Failed to load liabilities');
    }
  };

  const formatCurrency = (amount) => {
    if (!netWorthData) return '$0';
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: netWorthData.base_currency
      }).format(amount);
    } catch (error) {
      const symbol = netWorthData.currency_symbol || '$';
      return `${symbol}${amount.toLocaleString()}`;
    }
  };

  // Prepare chart data
  const assetsChartData = netWorthData ? Object.entries(netWorthData.assets_by_category).map(([category, amount]) => ({
    name: category.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    value: amount
  })) : [];

  const liabilitiesChartData = netWorthData ? Object.entries(netWorthData.liabilities_by_category).map(([category, amount]) => ({
    name: category.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    value: amount
  })) : [];

  const trendData = netWorthData?.historical_data || [];

  const getYearOptions = () => {
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let i = currentYear - 4; i <= currentYear; i++) {
      years.push(i);
    }
    return years;
  };

  const getNetWorthChange = () => {
    if (!trendData || trendData.length < 2) return { amount: 0, percentage: 0 };
    
    const currentYearData = trendData.find(d => d.year === selectedYear);
    const previousYearData = trendData.find(d => d.year === selectedYear - 1);
    
    if (!currentYearData || !previousYearData) return { amount: 0, percentage: 0 };
    
    const change = currentYearData.net_worth - previousYearData.net_worth;
    const percentage = previousYearData.net_worth !== 0 
      ? (change / previousYearData.net_worth) * 100 
      : 0;
    
    return { amount: change, percentage };
  };

  const netWorthChange = getNetWorthChange();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-8" data-testid="net-worth">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Net Worth Tracker</h1>
          <p className="text-gray-600">Track your assets, liabilities, and financial growth over time</p>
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
          
          <Link to="/assets">
            <Button className="btn-primary">
              <Plus className="w-4 h-4 mr-2" />
              Manage Assets
            </Button>
          </Link>
        </div>
      </div>

      {/* Net Worth Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Total Assets */}
        <Card className="card" data-testid="total-assets-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Assets</p>
                <p className="text-2xl font-bold text-emerald-600">
                  {formatCurrency(netWorthData?.total_assets || 0)}
                </p>
              </div>
              <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center">
                <Home className="w-6 h-6 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Total Liabilities */}
        <Card className="card" data-testid="total-liabilities-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Liabilities</p>
                <p className="text-2xl font-bold text-red-600">
                  {formatCurrency(netWorthData?.total_liabilities || 0)}
                </p>
              </div>
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                <CreditCard className="w-6 h-6 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Net Worth */}
        <Card className="card" data-testid="net-worth-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Net Worth</p>
                <p className={`text-2xl font-bold ${
                  (netWorthData?.net_worth || 0) >= 0 ? 'text-emerald-600' : 'text-red-600'
                }`}>
                  {formatCurrency(netWorthData?.net_worth || 0)}
                </p>
                {netWorthChange.amount !== 0 && (
                  <div className={`flex items-center gap-1 mt-1 text-sm ${
                    netWorthChange.amount >= 0 ? 'text-emerald-600' : 'text-red-600'
                  }`}>
                    {netWorthChange.amount >= 0 ? (
                      <TrendingUp className="w-4 h-4" />
                    ) : (
                      <TrendingDown className="w-4 h-4" />
                    )}
                    <span>
                      {formatCurrency(Math.abs(netWorthChange.amount))} ({Math.abs(netWorthChange.percentage).toFixed(1)}%)
                    </span>
                  </div>
                )}
              </div>
              <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                (netWorthData?.net_worth || 0) >= 0 ? 'bg-emerald-100' : 'bg-red-100'
              }`}>
                <DollarSign className={`w-6 h-6 ${
                  (netWorthData?.net_worth || 0) >= 0 ? 'text-emerald-600' : 'text-red-600'
                }`} />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        
        {/* Assets Breakdown */}
        <Card className="card" data-testid="assets-chart">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PieChartIcon className="w-5 h-5 text-emerald-600" />
              Assets by Category
            </CardTitle>
          </CardHeader>
          <CardContent>
            {assetsChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={assetsChartData}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                    label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {assetsChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-64 flex items-center justify-center text-gray-500">
                <div className="text-center">
                  <Home className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p>No assets recorded for {selectedYear}</p>
                  <Link to="/assets">
                    <Button className="btn-primary mt-3" size="sm">
                      Add Assets
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Liabilities Breakdown */}
        <Card className="card" data-testid="liabilities-chart">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PieChartIcon className="w-5 h-5 text-red-600" />
              Liabilities by Category
            </CardTitle>
          </CardHeader>
          <CardContent>
            {liabilitiesChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={liabilitiesChartData}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                    label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {liabilitiesChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-64 flex items-center justify-center text-gray-500">
                <div className="text-center">
                  <CreditCard className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p>No liabilities recorded for {selectedYear}</p>
                  <Link to="/assets">
                    <Button className="btn-secondary mt-3" size="sm">
                      Add Liabilities
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Net Worth Trend */}
      <Card className="card" data-testid="net-worth-trend">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            Net Worth Trend (5 Years)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {trendData.length > 0 ? (
            <ResponsiveContainer width="100%" height={400}>
              <LineChart data={trendData}>
                <XAxis dataKey="year" />
                <YAxis tickFormatter={(value) => formatCurrency(value)} />
                <Tooltip formatter={(value) => formatCurrency(value)} />
                <Legend />
                <Line 
                  type="monotone" 
                  dataKey="assets" 
                  stroke="#059669" 
                  strokeWidth={3}
                  name="Assets"
                />
                <Line 
                  type="monotone" 
                  dataKey="liabilities" 
                  stroke="#dc2626" 
                  strokeWidth={3}
                  name="Liabilities"
                />
                <Line 
                  type="monotone" 
                  dataKey="net_worth" 
                  stroke="#0891b2" 
                  strokeWidth={4}
                  name="Net Worth"
                />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-96 flex items-center justify-center text-gray-500">
              <div className="text-center">
                <BarChart3 className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-lg font-medium mb-2">No Historical Data</p>
                <p className="mb-4">Start tracking your assets and liabilities to see trends over time.</p>
                <Link to="/assets">
                  <Button className="btn-primary">
                    Get Started
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Assets & Liabilities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Recent Assets */}
        <Card className="card" data-testid="recent-assets">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Assets ({selectedYear})</CardTitle>
            <Link to="/assets">
              <Button variant="outline" size="sm">Manage</Button>
            </Link>
          </CardHeader>
          <CardContent>
            {assets.length > 0 ? (
              <div className="space-y-3">
                {assets.slice(0, 5).map((asset) => (
                  <div key={asset.id} className="flex items-center justify-between p-3 bg-emerald-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center">
                        <Home className="w-5 h-5 text-emerald-600" />
                      </div>
                      <div>
                        <p className="font-medium">{asset.name}</p>
                        <p className="text-sm text-gray-600 capitalize">
                          {asset.category.replace(/_/g, ' ')}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-emerald-600">
                        {formatCurrency(asset.value_base || asset.value)}
                      </p>
                      {asset.currency !== netWorthData?.base_currency && (
                        <p className="text-xs text-gray-500">
                          {asset.currency} {asset.value.toLocaleString()}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <Home className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 mb-3">No assets for {selectedYear}</p>
                <Link to="/assets">
                  <Button className="btn-primary">Add Assets</Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Liabilities */}
        <Card className="card" data-testid="recent-liabilities">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Liabilities ({selectedYear})</CardTitle>
            <Link to="/assets">
              <Button variant="outline" size="sm">Manage</Button>
            </Link>
          </CardHeader>
          <CardContent>
            {liabilities.length > 0 ? (
              <div className="space-y-3">
                {liabilities.slice(0, 5).map((liability) => (
                  <div key={liability.id} className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                        <CreditCard className="w-5 h-5 text-red-600" />
                      </div>
                      <div>
                        <p className="font-medium">{liability.name}</p>
                        <p className="text-sm text-gray-600 capitalize">
                          {liability.category.replace(/_/g, ' ')}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-medium text-red-600">
                        {formatCurrency(liability.amount_base || liability.amount)}
                      </p>
                      {liability.currency !== netWorthData?.base_currency && (
                        <p className="text-xs text-gray-500">
                          {liability.currency} {liability.amount.toLocaleString()}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <CreditCard className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 mb-3">No liabilities for {selectedYear}</p>
                <Link to="/assets">
                  <Button className="btn-secondary">Add Liabilities</Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Export Options */}
      <Card className="card">
        <CardHeader>
          <CardTitle>Export & Share</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <Button 
              variant="outline" 
              className="btn-secondary"
              onClick={() => {
                const data = {
                  year: selectedYear,
                  netWorth: netWorthData?.net_worth,
                  assets: netWorthData?.total_assets,
                  liabilities: netWorthData?.total_liabilities,
                  baseCurrency: netWorthData?.base_currency
                };
                navigator.clipboard.writeText(JSON.stringify(data, null, 2));
                toast.success('Net worth data copied to clipboard');
              }}
            >
              <FileText className="w-4 h-4 mr-2" />
              Copy Data
            </Button>
            
            <Button 
              variant="outline" 
              className="btn-secondary"
              onClick={() => {
                const reportText = `Net Worth Report - ${selectedYear}\n\nAssets: ${formatCurrency(netWorthData?.total_assets || 0)}\nLiabilities: ${formatCurrency(netWorthData?.total_liabilities || 0)}\nNet Worth: ${formatCurrency(netWorthData?.net_worth || 0)}\n\nGenerated by FinanceAI`;
                
                const blob = new Blob([reportText], { type: 'text/plain' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `net-worth-${selectedYear}.txt`;
                a.click();
                URL.revokeObjectURL(url);
                
                toast.success('Net worth report downloaded');
              }}
            >
              <FileText className="w-4 h-4 mr-2" />
              Download Report
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default NetWorth;