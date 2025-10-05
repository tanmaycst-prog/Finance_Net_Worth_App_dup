import React, { useState, useRef } from 'react';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Badge } from './ui/badge';
import { 
  Scan, 
  Camera, 
  Upload, 
  X, 
  CheckCircle, 
  AlertCircle,
  Loader2,
  Edit,
  Save,
  RotateCcw,
  Zap
} from 'lucide-react';
import Webcam from 'react-webcam';
import { toast } from 'sonner';

const ReceiptScanner = () => {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [showCamera, setShowCamera] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [categories, setCategories] = useState({ expense: [] });
  const [currencies, setCurrencies] = useState({});
  const [processingTransaction, setProcessingTransaction] = useState(false);
  
  const webcamRef = useRef(null);
  const fileInputRef = useRef(null);
  
  const [transactionData, setTransactionData] = useState({
    amount: '',
    category: '',
    description: '',
    date: new Date().toISOString().split('T')[0],
    type: 'expense',
    currency: 'USD'
  });

  React.useEffect(() => {
    fetchCategories();
    fetchCurrencies();
  }, []);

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

  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    if (file && file.type.startsWith('image/')) {
      setSelectedFile(file);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
      setScanResult(null);
      setEditMode(false);
    } else {
      toast.error('Please select a valid image file');
    }
  };

  const capturePhoto = () => {
    const imageSrc = webcamRef.current.getScreenshot();
    if (imageSrc) {
      // Convert base64 to blob
      const byteCharacters = atob(imageSrc.split(',')[1]);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: 'image/jpeg' });
      
      const file = new File([blob], 'receipt-photo.jpg', { type: 'image/jpeg' });
      setSelectedFile(file);
      setPreviewUrl(imageSrc);
      setShowCamera(false);
      setScanResult(null);
      setEditMode(false);
    }
  };

  const scanReceipt = async () => {
    if (!selectedFile) {
      toast.error('Please select an image first');
      return;
    }

    setScanning(true);
    setScanResult(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const response = await axios.post('/receipts/scan', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      setScanResult(response.data);
      
      // Pre-fill transaction data with AI results
      setTransactionData({
        amount: response.data.amount ? response.data.amount.toString() : '',
        category: response.data.category || '',
        description: response.data.merchant || 'Receipt transaction',
        date: response.data.date || new Date().toISOString().split('T')[0],
        type: 'expense',
        currency: response.data.currency || 'USD'
      });
      
      toast.success('Receipt scanned successfully!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to scan receipt');
      console.error('Receipt scanning error:', error);
    } finally {
      setScanning(false);
    }
  };

  const handleCreateTransaction = async () => {
    if (!transactionData.amount || !transactionData.category || !transactionData.description) {
      toast.error('Please fill in all required fields');
      return;
    }

    setProcessingTransaction(true);

    try {
      await axios.post('/transactions', {
        ...transactionData,
        amount: parseFloat(transactionData.amount)
      });

      toast.success('Transaction created successfully!');
      
      // Reset form
      resetScanner();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create transaction');
    } finally {
      setProcessingTransaction(false);
    }
  };

  const resetScanner = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setScanResult(null);
    setEditMode(false);
    setTransactionData({
      amount: '',
      category: '',
      description: '',
      date: new Date().toISOString().split('T')[0],
      type: 'expense'
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8" data-testid="receipt-scanner">
      
      {/* Header */}
      <div className="text-center space-y-4">
        <div className="inline-flex items-center gap-2 bg-emerald-100 text-emerald-700 px-4 py-2 rounded-full text-sm font-medium">
          <Zap className="w-4 h-4" />
          AI-Powered Receipt Scanning
        </div>
        
        <h1 className="text-3xl font-bold text-gray-900">Receipt Scanner</h1>
        <p className="text-gray-600 max-w-2xl mx-auto">
          Upload or capture a photo of your receipt, and our AI will automatically extract 
          transaction details to save you time on manual entry.
        </p>
      </div>

      {/* Camera Modal */}
      {showCamera && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Capture Receipt</h3>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => setShowCamera(false)}
                className="text-gray-600 hover:text-gray-900"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            
            <div className="space-y-4">
              <Webcam
                ref={webcamRef}
                audio={false}
                screenshotFormat="image/jpeg"
                className="w-full rounded-xl"
                videoConstraints={{
                  facingMode: 'environment' // Use back camera on mobile
                }}
              />
              
              <div className="flex gap-3">
                <Button 
                  onClick={capturePhoto}
                  className="btn-primary flex-1"
                >
                  <Camera className="w-4 h-4 mr-2" />
                  Capture Photo
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => setShowCamera(false)}
                  className="btn-secondary"
                >
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Image Upload/Capture Section */}
        <Card className="card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Scan className="w-5 h-5" />
              Upload Receipt
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            
            {/* Upload Options */}
            {!previewUrl && (
              <div className="space-y-4">
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="receipt-scanner p-8 text-center cursor-pointer group"
                  data-testid="file-upload-zone"
                >
                  <Upload className="w-12 h-12 text-emerald-400 group-hover:text-emerald-500 mx-auto mb-4 transition-colors" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">
                    Upload Receipt Image
                  </h3>
                  <p className="text-gray-600 mb-4">
                    Click to select an image file from your device
                  </p>
                  <div className="inline-flex items-center gap-2 text-sm text-emerald-600 font-medium">
                    <Upload className="w-4 h-4" />
                    Choose File
                  </div>
                </div>
                
                <div className="text-center">
                  <p className="text-gray-500 mb-3">or</p>
                  <Button
                    onClick={() => setShowCamera(true)}
                    variant="outline"
                    className="btn-secondary w-full"
                    data-testid="camera-button"
                  >
                    <Camera className="w-4 h-4 mr-2" />
                    Take Photo with Camera
                  </Button>
                </div>
                
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                  data-testid="file-input"
                />
              </div>
            )}

            {/* Image Preview */}
            {previewUrl && (
              <div className="space-y-4">
                <div className="relative">
                  <img 
                    src={previewUrl} 
                    alt="Receipt preview" 
                    className="receipt-preview w-full"
                    data-testid="receipt-preview"
                  />
                  <Button
                    onClick={resetScanner}
                    variant="ghost"
                    size="sm"
                    className="absolute top-2 right-2 bg-white/80 hover:bg-white text-gray-600 hover:text-gray-900"
                    data-testid="remove-image-button"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                
                <div className="flex gap-3">
                  <Button
                    onClick={scanReceipt}
                    disabled={scanning}
                    className="btn-primary flex-1"
                    data-testid="scan-button"
                  >
                    {scanning ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Scanning...
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4 mr-2" />
                        Scan Receipt
                      </>
                    )}
                  </Button>
                  
                  <Button
                    onClick={() => fileInputRef.current?.click()}
                    variant="outline"
                    className="btn-secondary"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* AI Results and Transaction Form */}
        <Card className="card">
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {scanResult ? (
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-gray-400" />
                )}
                AI Analysis Results
              </div>
              
              {scanResult && (
                <Button
                  onClick={() => setEditMode(!editMode)}
                  variant="ghost"
                  size="sm"
                  className="text-emerald-600 hover:text-emerald-700"
                >
                  <Edit className="w-4 h-4" />
                </Button>
              )}
            </CardTitle>
          </CardHeader>
          
          <CardContent className="space-y-6">
            
            {!scanResult ? (
              <div className="text-center py-12">
                <Scan className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  No Receipt Scanned Yet
                </h3>
                <p className="text-gray-600">
                  Upload an image and click "Scan Receipt" to see AI-extracted details here.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                
                {/* AI Extracted Data */}
                {!editMode && (
                  <div className="space-y-4" data-testid="ai-results">
                    <h3 className="font-semibold text-gray-900">Extracted Information:</h3>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-sm text-gray-600">Amount</Label>
                        <p className="font-semibold text-lg text-emerald-600">
                          {scanResult.amount ? formatCurrency(scanResult.amount) : 'Not detected'}
                        </p>
                      </div>
                      
                      <div>
                        <Label className="text-sm text-gray-600">Merchant</Label>
                        <p className="font-medium">
                          {scanResult.merchant || 'Not detected'}
                        </p>
                      </div>
                      
                      <div>
                        <Label className="text-sm text-gray-600">Date</Label>
                        <p className="font-medium">
                          {scanResult.date ? new Date(scanResult.date).toLocaleDateString() : 'Not detected'}
                        </p>
                      </div>
                      
                      <div>
                        <Label className="text-sm text-gray-600">Category</Label>
                        {scanResult.category ? (
                          <Badge variant="outline" className="capitalize">
                            {scanResult.category}
                          </Badge>
                        ) : (
                          <p className="text-gray-500">Not detected</p>
                        )}
                      </div>
                    </div>

                    {scanResult.raw_text && (
                      <div>
                        <Label className="text-sm text-gray-600">Raw Text Detected:</Label>
                        <div className="mt-1 p-3 bg-gray-50 rounded-lg text-sm text-gray-700 max-h-24 overflow-y-auto">
                          {scanResult.raw_text}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Transaction Form */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-gray-900">
                      {editMode ? 'Edit Transaction Details:' : 'Review & Create Transaction:'}
                    </h3>
                    {editMode && (
                      <Button
                        onClick={() => setEditMode(false)}
                        variant="ghost"
                        size="sm"
                        className="text-gray-600"
                      >
                        <Save className="w-4 h-4 mr-1" />
                        Done
                      </Button>
                    )}
                  </div>
                  
                  <form onSubmit={(e) => { e.preventDefault(); handleCreateTransaction(); }} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label htmlFor="amount">Amount *</Label>
                          <Input
                            id="amount"
                            type="number"
                            step="0.01"
                            placeholder="0.00"
                            value={transactionData.amount}
                            onChange={(e) => setTransactionData({...transactionData, amount: e.target.value})}
                            required
                            className="input"
                            data-testid="transaction-amount"
                            readOnly={!editMode && scanResult}
                          />
                        </div>
                        
                        <div>
                          <Label htmlFor="receipt-currency">Currency *</Label>
                          <Select 
                            value={transactionData.currency}
                            onValueChange={(value) => setTransactionData({...transactionData, currency: value})}
                            disabled={!editMode && scanResult}
                            required
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select currency" />
                            </SelectTrigger>
                            <SelectContent>
                              {Object.entries(currencies).map(([code, info]) => (
                                <SelectItem key={code} value={code}>
                                  {info.symbol} {code}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      
                      <div>
                        <Label htmlFor="category">Category *</Label>
                        <Select 
                          value={transactionData.category}
                          onValueChange={(value) => setTransactionData({...transactionData, category: value})}
                          disabled={!editMode && scanResult}
                          required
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
                      
                      <div>
                        <Label htmlFor="description">Description *</Label>
                        <Input
                          id="description"
                          placeholder="Transaction description"
                          value={transactionData.description}
                          onChange={(e) => setTransactionData({...transactionData, description: e.target.value})}
                          required
                          className="input"
                          data-testid="transaction-description"
                          readOnly={!editMode && scanResult}
                        />
                      </div>
                      
                      <div>
                        <Label htmlFor="date">Date *</Label>
                        <Input
                          id="date"
                          type="date"
                          value={transactionData.date}
                          onChange={(e) => setTransactionData({...transactionData, date: e.target.value})}
                          required
                          className="input"
                          data-testid="transaction-date"
                          readOnly={!editMode && scanResult}
                        />
                      </div>
                    </div>
                    
                    <div className="pt-4 space-y-3">
                      <Button
                        type="submit"
                        disabled={processingTransaction || !transactionData.amount || !transactionData.category}
                        className="btn-primary w-full"
                        data-testid="create-transaction-button"
                      >
                        {processingTransaction ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Creating Transaction...
                          </>
                        ) : (
                          <>
                            <CheckCircle className="w-4 h-4 mr-2" />
                            Create Transaction
                          </>
                        )}
                      </Button>
                      
                      <Button
                        type="button"
                        onClick={resetScanner}
                        variant="outline"
                        className="btn-secondary w-full"
                      >
                        <RotateCcw className="w-4 h-4 mr-2" />
                        Scan Another Receipt
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Tips Section */}
      <Card className="card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-blue-600" />
            Tips for Better Scanning
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <div className="flex items-start gap-3">
              <div className="w-2 h-2 bg-emerald-500 rounded-full mt-2 flex-shrink-0"></div>
              <div>
                <p className="font-medium text-gray-900">Good Lighting</p>
                <p className="text-gray-600">Ensure receipt is well-lit and clearly visible</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <div className="w-2 h-2 bg-teal-500 rounded-full mt-2 flex-shrink-0"></div>
              <div>
                <p className="font-medium text-gray-900">Flat Surface</p>
                <p className="text-gray-600">Place receipt on a flat, contrasting background</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <div className="w-2 h-2 bg-cyan-500 rounded-full mt-2 flex-shrink-0"></div>
              <div>
                <p className="font-medium text-gray-900">Clear Text</p>
                <p className="text-gray-600">Make sure all text is readable and not blurry</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <div className="w-2 h-2 bg-blue-500 rounded-full mt-2 flex-shrink-0"></div>
              <div>
                <p className="font-medium text-gray-900">Full Receipt</p>
                <p className="text-gray-600">Include the entire receipt with total amount visible</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ReceiptScanner;