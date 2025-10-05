import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Progress } from './ui/progress';
import { 
  DollarSign, 
  TrendingUp, 
  TrendingDown, 
  Wallet,
  AlertTriangle,
  CheckCircle,
  CreditCard,
  Target,
  Scan
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';

const COLORS = ['#059669', '#0d9488', '#0891b2', '#7c3aed', '#dc2626', '#ea580c'];

const Dashboard = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [currencies, setCurrencies] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
    fetchRecentTransactions();
    fetchCurrencies();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const response = await axios.get('/dashboard');
      setDashboardData(response.data);
    } catch (error) {
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const fetchRecentTransactions = async () => {
    try {
      const response = await axios.get('/transactions');
      // Get last 5 transactions
      setTransactions(response.data.slice(-5).reverse());
    } catch (error) {
      console.error('Failed to load recent transactions');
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
    // Use dashboard's base currency if available, otherwise default to USD
    const displayCurrency = currency || dashboardData?.base_currency || 'USD';
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: displayCurrency
      }).format(amount);
    } catch (error) {
      // Fallback if currency is not supported
      const symbol = currencies[displayCurrency]?.symbol || dashboardData?.currency_symbol || '$';
      return `${symbol}${amount.toFixed(2)}`;
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric'
    });
  };

  // Prepare chart data
  const pieChartData = dashboardData ? Object.entries(dashboardData.category_spending).map(([category, amount]) => ({
    name: category,
    value: amount
  })) : [];

  // Mock monthly data for bar chart
  const monthlyData = [
    { month: 'Jan', income: 5000, expenses: 3200 },
    { month: 'Feb', income: 5200, expenses: 3800 },
    { month: 'Mar', income: 4800, expenses: 3100 },
    { month: 'Apr', income: 5500, expenses: 4200 },
    { month: 'May', income: 5000, expenses: 3600 },
    { month: 'Jun', income: 5300, expenses: 3900 },
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-8" data-testid="dashboard">
      
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-gray-900">Financial Dashboard</h1>
        <p className="text-gray-600">Track your spending, manage budgets, and achieve your financial goals</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Balance Card */}
        <Card className="card" data-testid="balance-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Current Balance</p>
                <p className={`text-2xl font-bold ${
                  dashboardData?.balance >= 0 ? 'text-emerald-600' : 'text-red-600'
                }`}>
                  {formatCurrency(dashboardData?.balance || 0)}
                </p>
              </div>
              <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                dashboardData?.balance >= 0 ? 'bg-emerald-100' : 'bg-red-100'
              }`}>
                <Wallet className={`w-6 h-6 ${
                  dashboardData?.balance >= 0 ? 'text-emerald-600' : 'text-red-600'
                }`} />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Income Card */}
        <Card className="card" data-testid="income-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Income</p>
                <p className="text-2xl font-bold text-emerald-600">
                  {formatCurrency(dashboardData?.total_income || 0)}
                </p>
              </div>
              <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-emerald-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Expenses Card */}
        <Card className="card" data-testid="expenses-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Expenses</p>
                <p className="text-2xl font-bold text-red-600">
                  {formatCurrency(dashboardData?.total_expenses || 0)}
                </p>
              </div>
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                <TrendingDown className="w-6 h-6 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Active Budgets Card */}
        <Card className="card" data-testid="budgets-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Active Budgets</p>
                <p className="text-2xl font-bold text-blue-600">
                  {dashboardData?.budget_analysis?.length || 0}
                </p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                <Target className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts and Budget Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Spending by Category */}
        <Card className="card" data-testid="category-chart">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <div className="w-2 h-2 bg-emerald-600 rounded-full"></div>
              Spending by Category
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pieChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={pieChartData}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                    label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {pieChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-64 flex items-center justify-center text-gray-500">
                <p>No spending data available</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Monthly Overview */}
        <Card className="card" data-testid="monthly-chart">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <div className="w-2 h-2 bg-teal-600 rounded-full"></div>
              Monthly Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={monthlyData}>
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip formatter={(value) => formatCurrency(value)} />
                <Bar dataKey="income" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" fill="#dc2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Budget Progress and Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Budget Progress */}
        <Card className="card" data-testid="budget-progress">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Budget Progress</CardTitle>
            <Link to="/budgets">
              <Button variant="outline" size="sm">Manage</Button>
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            {dashboardData?.budget_analysis?.length > 0 ? (
              dashboardData.budget_analysis.map((budget, index) => {
                const isOverBudget = budget.percentage > 100;
                return (
                  <div key={index} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-medium capitalize">{budget.category}</span>
                      <div className="flex items-center gap-2">
                        {isOverBudget ? (
                          <AlertTriangle className="w-4 h-4 text-red-500" />
                        ) : (
                          <CheckCircle className="w-4 h-4 text-emerald-500" />
                        )}
                        <span className="text-sm text-gray-600">
                          {formatCurrency(budget.spent)} / {formatCurrency(budget.limit)}
                        </span>
                      </div>
                    </div>
                    <Progress 
                      value={Math.min(budget.percentage, 100)} 
                      className={`h-2 ${isOverBudget ? 'bg-red-200' : 'bg-emerald-200'}`}
                    />
                    <p className={`text-xs ${
                      isOverBudget ? 'text-red-600' : 'text-emerald-600'
                    }`}>
                      {isOverBudget 
                        ? `${formatCurrency(budget.spent - budget.limit)} over budget`
                        : `${formatCurrency(budget.remaining)} remaining`
                      }
                    </p>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-8">
                <Target className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 mb-3">No budgets set up yet</p>
                <Link to="/budgets">
                  <Button className="btn-primary">Create Budget</Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Transactions */}
        <Card className="card" data-testid="recent-transactions">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Transactions</CardTitle>
            <Link to="/transactions">
              <Button variant="outline" size="sm">View All</Button>
            </Link>
          </CardHeader>
          <CardContent>
            {transactions.length > 0 ? (
              <div className="space-y-3">
                {transactions.map((transaction, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                        transaction.type === 'income' ? 'bg-emerald-100' : 'bg-red-100'
                      }`}>
                        <CreditCard className={`w-5 h-5 ${
                          transaction.type === 'income' ? 'text-emerald-600' : 'text-red-600'
                        }`} />
                      </div>
                      <div>
                        <p className="font-medium">{transaction.description}</p>
                        <p className="text-sm text-gray-600 capitalize">{transaction.category}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className={`font-medium ${
                        transaction.type === 'income' ? 'text-emerald-600' : 'text-red-600'
                      }`}>
                        {transaction.type === 'income' ? '+' : '-'}{formatCurrency(transaction.amount)}
                      </p>
                      <p className="text-sm text-gray-500">{formatDate(transaction.date)}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <CreditCard className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500 mb-3">No transactions yet</p>
                <Link to="/transactions">
                  <Button className="btn-primary">Add Transaction</Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card className="card" data-testid="quick-actions">
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link to="/scan">
              <Button className="w-full btn-primary" size="lg">
                <Scan className="w-5 h-5 mr-2" />
                Scan Receipt
              </Button>
            </Link>
            
            <Link to="/transactions">
              <Button className="w-full btn-secondary" size="lg">
                <CreditCard className="w-5 h-5 mr-2" />
                Add Transaction
              </Button>
            </Link>
            
            <Link to="/budgets">
              <Button className="w-full btn-secondary" size="lg">
                <Target className="w-5 h-5 mr-2" />
                Set Budget
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Dashboard;