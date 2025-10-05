import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import axios from 'axios';
import { Toaster } from 'sonner';
import './App.css';

// Components
import AuthPage from './components/AuthPage';
import Dashboard from './components/Dashboard';
import TransactionManager from './components/TransactionManager';
import BudgetManager from './components/BudgetManager';
import ReceiptScanner from './components/ReceiptScanner';
import Settings from './components/Settings';
import NetWorth from './components/NetWorth';
import AssetsLiabilities from './components/AssetsLiabilities';
import Navbar from './components/Navbar';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Set up axios defaults
axios.defaults.baseURL = API;

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const token = localStorage.getItem('token');
    console.log('🔍 checkAuth - Token found:', !!token);
    if (token) {
      console.log('🔍 checkAuth - Token:', token.substring(0, 20) + '...');
      try {
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        console.log('🔍 checkAuth - Making request to:', `${API}/auth/me`);
        const response = await axios.get('/auth/me');
        console.log('🔍 checkAuth - Response received:', response.data);
        setUser(response.data);
        console.log('✅ checkAuth - User set successfully');
      } catch (error) {
        console.error('❌ checkAuth - Error:', error.response?.data || error.message);
        localStorage.removeItem('token');
        delete axios.defaults.headers.common['Authorization'];
        console.log('🔍 checkAuth - Token removed due to error');
      }
    } else {
      console.log('🔍 checkAuth - No token found');
    }
    setLoading(false);
  };

  const handleLogin = (userData, token) => {
    console.log('🔑 handleLogin - Received userData:', userData);
    console.log('🔑 handleLogin - Received token:', token.substring(0, 20) + '...');
    localStorage.setItem('token', token);
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    setUser(userData);
    console.log('✅ handleLogin - User state set, should redirect to dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    delete axios.defaults.headers.common['Authorization'];
    setUser(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-teal-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <Router>
      <div className="App min-h-screen bg-gradient-to-br from-emerald-50 to-teal-50">
        {user && <Navbar user={user} onLogout={handleLogout} />}
        
        <Routes>
          <Route 
            path="/auth" 
            element={!user ? <AuthPage onLogin={handleLogin} /> : <Navigate to="/" />} 
          />
          
          {user ? (
            <>
              <Route path="/" element={<Dashboard />} />
              <Route path="/transactions" element={<TransactionManager />} />
              <Route path="/budgets" element={<BudgetManager />} />
              <Route path="/scan" element={<ReceiptScanner />} />
              <Route path="/net-worth" element={<NetWorth />} />
              <Route path="/assets" element={<AssetsLiabilities />} />
              <Route path="/settings" element={<Settings />} />
            </>
          ) : (
            <Route path="*" element={<Navigate to="/auth" />} />
          )}
        </Routes>
        
        <Toaster 
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: 'white',
              color: '#1f2937',
              border: '1px solid #e5e7eb',
              fontSize: '14px',
            },
            success: {
              style: {
                background: '#f0fdf4',
                color: '#166534',
                border: '1px solid #bbf7d0',
              },
            },
            error: {
              style: {
                background: '#fef2f2',
                color: '#dc2626',
                border: '1px solid #fecaca',
              },
            },
          }}
        />
      </div>
    </Router>
  );
}

export default App;
