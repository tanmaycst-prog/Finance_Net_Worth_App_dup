import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { Progress } from './ui/progress';
import { 
  Plus, 
  Target, 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle,
  Calendar,
  DollarSign,
  Edit
} from 'lucide-react';
import { toast } from 'sonner';

const BudgetManager = () => {
  const [budgets, setBudgets] = useState([]);
  const [dashboardData, setDashboardData] = useState(null);
  const [categories, setCategories] = useState({ expense: [] });
  const [currencies, setCurrencies] = useState({});
  const [loading, setLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  
  const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM format
  
  const [newBudget, setNewBudget] = useState({
    category: '',
    limit: '',
    month: currentMonth,
    currency: 'USD'
  });

  useEffect(() => {
    fetchBudgets();
    fetchDashboardData();
    fetchCategories();
    fetchCurrencies();
  }, []);

  const fetchBudgets = async () => {
    try {
      const response = await axios.get('/budgets');
      setBudgets(response.data);
    } catch (error) {
      toast.error('Failed to load budgets');
    } finally {
      setLoading(false);
    }
  };

  const fetchDashboardData = async () => {
    try {
      const response = await axios.get('/dashboard');
      setDashboardData(response.data);
    } catch (error) {
      console.error('Failed to load dashboard data');
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await axios.get('/categories');
      setCategories(response.data);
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

  const handleAddBudget = async (e) => {
    e.preventDefault();
    
    try {
      const response = await axios.post('/budgets', {
        ...newBudget,
        limit: parseFloat(newBudget.limit)
      });
      
      setBudgets([...budgets.filter(b => !(b.category === response.data.category && b.month === response.data.month)), response.data]);
      setNewBudget({ category: '', limit: '', month: currentMonth });
      setShowAddDialog(false);
      toast.success('Budget saved successfully');
      
      // Refresh dashboard data
      fetchDashboardData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to save budget');
    }
  };

  const handleEditBudget = (budget) => {
    setEditingBudget(budget);
    setNewBudget({
      category: budget.category,
      limit: budget.limit.toString(),
      month: budget.month
    });
    setShowAddDialog(true);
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

  const formatMonth = (monthStr) => {
    return new Date(monthStr + '-01').toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long'
    });
  };

  const getBudgetStatus = (budget, spending) => {
    const spent = spending || 0;
    const percentage = (spent / budget.limit) * 100;
    
    if (percentage >= 100) return { status: 'over', color: 'red', icon: AlertTriangle };
    if (percentage >= 80) return { status: 'warning', color: 'yellow', icon: AlertTriangle };
    return { status: 'good', color: 'emerald', icon: CheckCircle };
  };

  // Group budgets by month
  const budgetsByMonth = budgets.reduce((acc, budget) => {
    if (!acc[budget.month]) acc[budget.month] = [];
    acc[budget.month].push(budget);
    return acc;
  }, {});

  // Calculate spending for each budget
  const getBudgetWithSpending = (budget) => {
    const spending = dashboardData?.category_spending?.[budget.category] || 0;
    return {
      ...budget,
      spent: spending,
      remaining: budget.limit - spending,
      percentage: (spending / budget.limit) * 100
    };
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-8" data-testid="budget-manager">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Budget Management</h1>
          <p className="text-gray-600">Set spending limits and track your progress</p>
        </div>
        
        <Button 
          onClick={() => {
            setEditingBudget(null);
            setNewBudget({ category: '', limit: '', month: currentMonth });
            setShowAddDialog(true);
          }}
          className="btn-primary"
          data-testid="add-budget-button"
        >
          <Plus className="w-4 h-4 mr-2" />
          Set Budget
        </Button>
      </div>

      {/* Current Month Overview */}
      {dashboardData?.budget_analysis && dashboardData.budget_analysis.length > 0 && (
        <Card className="card" data-testid="current-month-budgets">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              {formatMonth(currentMonth)} - Budget Overview
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {dashboardData.budget_analysis.map((budget, index) => {
              const status = getBudgetStatus(budget, budget.spent);
              const StatusIcon = status.icon;
              
              return (
                <div key={index} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 bg-${status.color}-100 rounded-full flex items-center justify-center`}>
                        <StatusIcon className={`w-5 h-5 text-${status.color}-600`} />
                      </div>
                      <div>
                        <h3 className="font-semibold capitalize">{budget.category}</h3>
                        <p className="text-sm text-gray-600">
                          {formatCurrency(budget.spent)} of {formatCurrency(budget.limit)}
                        </p>
                      </div>
                    </div>
                    
                    <div className="text-right">
                      <p className={`text-lg font-bold ${
                        budget.remaining >= 0 ? 'text-emerald-600' : 'text-red-600'
                      }`}>
                        {budget.remaining >= 0 ? formatCurrency(budget.remaining) : formatCurrency(Math.abs(budget.remaining))}
                      </p>
                      <p className="text-sm text-gray-500">
                        {budget.remaining >= 0 ? 'remaining' : 'over budget'}
                      </p>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Progress</span>
                      <span className={`font-medium ${
                        budget.percentage > 100 ? 'text-red-600' : 'text-gray-900'
                      }`}>
                        {budget.percentage.toFixed(0)}%
                      </span>
                    </div>
                    <Progress 
                      value={Math.min(budget.percentage, 100)} 
                      className={`h-3 ${
                        budget.percentage > 100 ? 'bg-red-200' : 
                        budget.percentage > 80 ? 'bg-yellow-200' : 'bg-emerald-200'
                      }`}
                    />
                  </div>
                  
                  {budget.percentage > 80 && (
                    <div className={`p-3 rounded-lg border ${
                      budget.percentage > 100 
                        ? 'bg-red-50 border-red-200 text-red-800'
                        : 'bg-yellow-50 border-yellow-200 text-yellow-800'
                    }`}>
                      <p className="text-sm font-medium">
                        {budget.percentage > 100 
                          ? `You're ${formatCurrency(budget.spent - budget.limit)} over your budget for ${budget.category}`
                          : `You're approaching your ${budget.category} budget limit`
                        }
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* All Budgets */}
      <div className="space-y-6">
        {Object.keys(budgetsByMonth).length > 0 ? (
          Object.entries(budgetsByMonth)
            .sort(([a], [b]) => b.localeCompare(a))
            .map(([month, monthBudgets]) => (
              <Card key={month} className="card">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span>{formatMonth(month)}</span>
                    <span className="text-sm font-normal text-gray-600">
                      {monthBudgets.length} budget{monthBudgets.length !== 1 ? 's' : ''}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {monthBudgets.map((budget) => {
                      const budgetWithSpending = getBudgetWithSpending(budget);
                      const status = getBudgetStatus(budget, budgetWithSpending.spent);
                      const StatusIcon = status.icon;
                      
                      return (
                        <div 
                          key={budget.id} 
                          className="p-4 bg-white/60 backdrop-blur-sm rounded-xl border border-white/20 hover:bg-white/80 transition-all duration-200"
                        >
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-3">
                              <div className={`w-8 h-8 bg-${status.color}-100 rounded-full flex items-center justify-center`}>
                                <StatusIcon className={`w-4 h-4 text-${status.color}-600`} />
                              </div>
                              <h3 className="font-semibold capitalize">{budget.category}</h3>
                            </div>
                            
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditBudget(budget)}
                              className="text-gray-600 hover:text-gray-900"
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                          </div>
                          
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span className="text-gray-600">Budget</span>
                              <span className="font-medium">{formatCurrency(budget.limit)}</span>
                            </div>
                            
                            {month === currentMonth && (
                              <>
                                <div className="flex items-center justify-between text-sm">
                                  <span className="text-gray-600">Spent</span>
                                  <span className="font-medium">{formatCurrency(budgetWithSpending.spent)}</span>
                                </div>
                                
                                <div className="flex items-center justify-between text-sm">
                                  <span className="text-gray-600">Remaining</span>
                                  <span className={`font-medium ${
                                    budgetWithSpending.remaining >= 0 ? 'text-emerald-600' : 'text-red-600'
                                  }`}>
                                    {budgetWithSpending.remaining >= 0 
                                      ? formatCurrency(budgetWithSpending.remaining)
                                      : `-${formatCurrency(Math.abs(budgetWithSpending.remaining))}`
                                    }
                                  </span>
                                </div>
                                
                                <Progress 
                                  value={Math.min(budgetWithSpending.percentage, 100)} 
                                  className={`h-2 mt-3 ${
                                    budgetWithSpending.percentage > 100 ? 'bg-red-200' : 
                                    budgetWithSpending.percentage > 80 ? 'bg-yellow-200' : 'bg-emerald-200'
                                  }`}
                                />
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            ))
        ) : (
          <Card className="card">
            <CardContent className="text-center py-12">
              <Target className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No budgets set up yet</h3>
              <p className="text-gray-600 mb-4">
                Create your first budget to start tracking your spending limits.
              </p>
              <Button 
                onClick={() => {
                  setEditingBudget(null);
                  setNewBudget({ category: '', limit: '', month: currentMonth });
                  setShowAddDialog(true);
                }}
                className="btn-primary"
              >
                <Plus className="w-4 h-4 mr-2" />
                Set Your First Budget
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Add/Edit Budget Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingBudget ? 'Edit Budget' : 'Set New Budget'}
            </DialogTitle>
            <DialogDescription>
              {editingBudget 
                ? 'Update your budget limit for this category.'
                : 'Set a spending limit for a category to track your expenses.'
              }
            </DialogDescription>
          </DialogHeader>
          
          <form onSubmit={handleAddBudget} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="month">Month</Label>
              <Input
                id="month"
                type="month"
                value={newBudget.month}
                onChange={(e) => setNewBudget({...newBudget, month: e.target.value})}
                required
                className="input"
                data-testid="budget-month"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Select 
                value={newBudget.category}
                onValueChange={(value) => setNewBudget({...newBudget, category: value})}
                required
                disabled={editingBudget !== null}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.expense?.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category.replace('_', ' ')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="limit">Budget Limit</Label>
                <Input
                  id="limit"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={newBudget.limit}
                  onChange={(e) => setNewBudget({...newBudget, limit: e.target.value})}
                  required
                  className="input"
                  data-testid="budget-limit"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="budget-currency">Currency</Label>
                <Select 
                  value={newBudget.currency}
                  onValueChange={(value) => setNewBudget({...newBudget, currency: value})}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select currency" />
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
            
            <div className="flex gap-3 pt-4">
              <Button type="submit" className="btn-primary flex-1">
                {editingBudget ? 'Update Budget' : 'Set Budget'}
              </Button>
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setShowAddDialog(false)}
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

export default BudgetManager;