import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { 
  CreditCard, MapPin, Truck, Plus, ShieldCheck, CheckCircle2, X, AlertCircle,
  QrCode, Upload, Image as ImageIcon, Check, Copy, ArrowRight, Clock, Sparkles
} from 'lucide-react';
import dbService from '../services/db';
import SeoHelper from '../components/SeoHelper';
import { checkPincodeServiceable, isServiceablePincode } from '../utils/serviceableZones';

const Checkout = () => {
  const navigate = useNavigate();
  const { user, updateProfile } = useAuth();
  const { cart, grandTotal, subtotal, totalSecurityDeposit, gstAmount, serviceFee, discountAmount, coupon, clearCart } = useCart();

  // Selection states
  const [selectedAddressId, setSelectedAddressId] = useState(
    user?.addresses?.find(a => a.default)?.id || user?.addresses?.[0]?.id || ''
  );
  const [newAddressFormOpen, setNewAddressFormOpen] = useState(false);
  
  // New address state
  const [newStreet, setNewStreet] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newState, setNewState] = useState('');
  const [newZip, setNewZip] = useState('');
  const [newType, setNewType] = useState('Home');

  // UPI QR Overlay & Payment Proof State
  const [upiModalOpen, setUpiModalOpen] = useState(false);
  const [paymentScreenshot, setPaymentScreenshot] = useState(null);
  const [utrNumber, setUtrNumber] = useState('');
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const fileInputRef = useRef(null);

  // Sizing details input state
  const [shoulderSize, setShoulderSize] = useState('16');
  const [chestSize, setChestSize] = useState('38');
  const [waistSize, setWaistSize] = useState('32');
  const [heightFit, setHeightFit] = useState('5.8');

  // Listen for global clipboard paste events (Ctrl + V) when UPI Modal is active
  useEffect(() => {
    if (!upiModalOpen) return;

    const handleGlobalPaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          e.preventDefault();
          const file = items[i].getAsFile();
          const reader = new FileReader();
          reader.onload = (loadEvt) => {
            setPaymentScreenshot(loadEvt.target.result);
            setPaymentError('');
          };
          reader.readAsDataURL(file);
          break;
        }
      }
    };

    window.addEventListener('paste', handleGlobalPaste);
    return () => window.removeEventListener('paste', handleGlobalPaste);
  }, [upiModalOpen]);

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setPaymentError('Please upload an image file (PNG, JPG, or screenshot).');
        return;
      }
      const reader = new FileReader();
      reader.onload = (loadEvt) => {
        setPaymentScreenshot(loadEvt.target.result);
        setPaymentError('');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCopyUpiId = () => {
    navigator.clipboard?.writeText('guptatanya245@okaxis');
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    if (!newStreet || !newCity || !newZip) return;

    // Enforce Mathura & Agra serviceable pincode verification
    const pinCheck = checkPincodeServiceable(newZip);
    if (!pinCheck.serviceable) {
      alert(pinCheck.message);
      return;
    }

    const newAddr = {
      id: `addr-${Date.now()}`,
      street: newStreet,
      city: newCity || pinCheck.city || 'Mathura',
      state: newState || 'Uttar Pradesh',
      zip: newZip,
      type: newType,
      default: (user?.addresses || []).length === 0
    };

    const updatedAddresses = [...(user?.addresses || []), newAddr];
    await updateProfile({ addresses: updatedAddresses });
    
    setSelectedAddressId(newAddr.id);
    setNewAddressFormOpen(false);
    
    // Reset Form
    setNewStreet('');
    setNewCity('');
    setNewState('');
    setNewZip('');
  };

  const handlePayClick = () => {
    if (!selectedAddressId) {
      alert("Please select or add a delivery address first.");
      return;
    }
    const selectedAddress = user?.addresses?.find(a => a.id === selectedAddressId);
    if (selectedAddress?.zip && !isServiceablePincode(selectedAddress.zip)) {
      alert("Selected address PIN code is outside our active delivery area. Tussuto is currently operative exclusively in Mathura (281xxx) and Agra (282xxx / 283xxx). Please choose or add an address in Mathura or Agra.");
      return;
    }
    setPaymentError('');
    setPaymentSuccess(false);
    setUpiModalOpen(true);
  };

  const handleConfirmUpiPayment = async () => {
    if (!paymentScreenshot) {
      setPaymentError('Please upload or paste (Ctrl + V) the payment screenshot to proceed.');
      return;
    }

    setPaymentError('');
    setPaymentProcessing(true);

    try {
      const selectedAddress = user.addresses.find(a => a.id === selectedAddressId);
      
      // Save order records with initial status: "Processing", paymentStatus: "Pending Verification"
      const orderPromises = cart.map(async (item) => {
        const itemTotal = item.orderType === 'buy'
          ? (item.buyPrice || 0)
          : (item.rentalCost || 0) + (item.securityDeposit || 0);

        const orderData = {
          userId: user.uid,
          customerName: user.displayName || 'Customer',
          customerEmail: user.email,
          customerPhone: user.phone || "+91 99999 88888",
          orderType: item.orderType || 'rent',
          productId: item.product.id,
          productTitle: item.product.title,
          productImage: item.product.images[0],
          storeId: item.product.storeId,
          storeName: item.product.storeName,
          size: item.size,
          color: item.color,
          rentalDays: item.rentalDays || 0,
          startDate: item.startDate || null,
          endDate: item.endDate || null,
          rentalCost: item.rentalCost || 0,
          buyPrice: item.buyPrice || 0,
          securityDeposit: item.orderType === 'buy' ? 0 : (item.securityDeposit || 0),
          sizingMeasurements: { shoulder: shoulderSize, chest: chestSize, waist: waistSize, height: heightFit },
          shippingAddress: selectedAddress,
          paymentMethod: 'UPI QR',
          paymentProofUrl: paymentScreenshot,
          utrNumber: utrNumber.trim() || 'N/A',
          paymentId: `upi_${Date.now()}_${Math.random().toString(36).substring(2, 7).toUpperCase()}`,
          couponApplied: coupon || null,
          grandTotal: itemTotal,
          status: 'Processing',
          paymentStatus: 'Pending Verification'
        };
        return await dbService.createOrder(orderData);
      });

      const createdOrders = await Promise.all(orderPromises);
      const firstOrderId = createdOrders[0]?.id || `ord-${Date.now()}`;

      // Notify Store Admin with customer and order details
      await dbService.sendAdminNotification({
        type: 'NEW_ORDER_PAYMENT',
        title: `New UPI Order (${createdOrders.map(o => o.id).join(', ')}) from ${user.displayName || 'Customer'}`,
        orderIds: createdOrders.map(o => o.id),
        orderCount: createdOrders.length,
        customerName: user.displayName || 'Customer',
        customerEmail: user.email,
        customerPhone: user.phone || "+91 99999 88888",
        grandTotal: grandTotal,
        paymentProofUrl: paymentScreenshot,
        utrNumber: utrNumber.trim() || 'N/A',
        city: selectedAddress?.city || 'Mathura/Agra',
        zip: selectedAddress?.zip,
        orderType: cart.some(i => i.orderType === 'buy') ? 'Purchase / Rental' : 'Rental',
        itemsSummary: cart.map(i => `${i.product.title} (${i.orderType === 'buy' ? 'Buy' : 'Rent'})`).join(', '),
        createdAt: new Date().toISOString()
      });

      setPaymentProcessing(false);
      setPaymentSuccess(true);

      // Transition to confirmation screen
      setTimeout(() => {
        setUpiModalOpen(false);
        clearCart();
        navigate(`/order-confirmation/${firstOrderId}`);
      }, 1500);

    } catch (err) {
      console.error("Order submission error:", err);
      setPaymentProcessing(false);
      setPaymentError("Could not submit order. Please try again.");
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 text-left animate-fade-in">
      
      <SeoHelper 
        title="Secure Checkout | Tussuto Luxury Rental"
        description="Provide your delivery address and sizing specs to complete your designer rental order securely."
        noindex={true}
      />

      <div className="border-b border-luxury-gold/20 pb-6">
        <h1 className="text-3xl font-bold tracking-tight text-luxury-charcoal dark:text-white">Secure Checkout</h1>
      </div>

      {cart.length === 0 ? (
        <div className="text-center py-20">
          <p className="dark:text-white">No items in checkout. Go back to cart.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          
          {/* LEFT COLUMN: Address & Sizing measurements */}
          <div className="lg:col-span-8 space-y-8">
            
            {/* Address selector section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-luxury-gold/10 pb-3">
                <h3 className="text-sm font-bold tracking-wider uppercase flex items-center dark:text-white">
                  <MapPin size={16} className="text-luxury-gold mr-2" /> 1. Delivery Address
                </h3>
                <button
                  onClick={() => setNewAddressFormOpen(true)}
                  className="text-xs font-semibold text-luxury-gold hover:text-luxury-bronze flex items-center space-x-1"
                >
                  <Plus size={14} /> <span>Add New</span>
                </button>
              </div>

              {/* Saved Address Cards list */}
              {user?.addresses && user.addresses.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {user.addresses.map((addr) => (
                    <div
                      key={addr.id}
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={`p-4 rounded-lg border transition-all cursor-pointer relative ${
                        selectedAddressId === addr.id
                          ? 'border-luxury-gold bg-luxury-cream/15 ring-1 ring-luxury-gold/20'
                          : 'border-luxury-gold/10 bg-white dark:bg-luxury-lightcharcoal hover:border-luxury-gold/30'
                      }`}
                    >
                      <span className="text-[10px] bg-luxury-gold/20 text-luxury-bronze px-2 py-0.5 rounded font-bold uppercase tracking-wider mb-2 inline-block">
                        {addr.type}
                      </span>
                      <p className="text-xs text-luxury-charcoal/80 dark:text-luxury-alabaster/80 leading-relaxed font-light">{addr.street}</p>
                      <p className="text-xs text-luxury-charcoal/80 dark:text-luxury-alabaster/80 leading-relaxed font-light">{addr.city}, {addr.state} - {addr.zip}</p>
                      
                      {selectedAddressId === addr.id && (
                        <div className="absolute top-4 right-4 text-luxury-gold font-bold text-xs">✓ Active</div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 border border-dashed border-luxury-gold/20 rounded-lg">
                  <p className="text-xs text-luxury-charcoal/50 dark:text-luxury-alabaster/50">No saved addresses. Please add a shipping destination to continue.</p>
                </div>
              )}

              {/* Address Form Popup modal */}
              {newAddressFormOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                  <form onSubmit={handleAddAddress} className="w-full max-w-md bg-white dark:bg-luxury-charcoal border border-luxury-gold/25 p-6 rounded-xl space-y-4 shadow-2xl animate-fade-in-up">
                    <div className="flex items-center justify-between border-b border-luxury-gold/10 pb-3">
                      <h4 className="font-semibold text-sm uppercase text-luxury-gold tracking-widest">New Delivery Address</h4>
                      <button type="button" onClick={() => setNewAddressFormOpen(false)} className="text-luxury-charcoal dark:text-white">
                        <X size={16} />
                      </button>
                    </div>

                    <div className="space-y-1 text-left">
                      <span className="text-[9px] uppercase font-bold text-luxury-gold">Address Type</span>
                      <div className="flex space-x-2">
                        {['Home', 'Office', 'Hotel'].map(t => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => setNewType(t)}
                            className={`flex-1 py-1.5 text-xs font-semibold rounded border transition-all ${
                              newType === t 
                                ? 'bg-luxury-gold border-luxury-gold text-white' 
                                : 'border-luxury-gold/20 dark:text-white'
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1 text-left">
                      <span className="text-[9px] uppercase font-bold text-luxury-gold">Street Details / Apartment No.</span>
                      <input
                        type="text"
                        required
                        value={newStreet}
                        onChange={(e) => setNewStreet(e.target.value)}
                        placeholder="Flat 102, Royal Gardens..."
                        className="w-full p-2 border border-luxury-gold/20 dark:text-white bg-transparent rounded text-xs focus:outline-none focus:border-luxury-gold"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1 text-left">
                        <span className="text-[9px] uppercase font-bold text-luxury-gold">City</span>
                        <input
                          type="text"
                          required
                          value={newCity}
                          onChange={(e) => setNewCity(e.target.value)}
                          placeholder="Mathura or Agra"
                          className="w-full p-2 border border-luxury-gold/20 dark:text-white bg-transparent rounded text-xs focus:outline-none focus:border-luxury-gold"
                        />
                      </div>
                      <div className="space-y-1 text-left">
                        <span className="text-[9px] uppercase font-bold text-luxury-gold">State</span>
                        <input
                          type="text"
                          required
                          value={newState}
                          onChange={(e) => setNewState(e.target.value)}
                          placeholder="Uttar Pradesh"
                          className="w-full p-2 border border-luxury-gold/20 dark:text-white bg-transparent rounded text-xs focus:outline-none focus:border-luxury-gold"
                        />
                      </div>
                    </div>

                    <div className="space-y-1 text-left">
                      <div className="flex justify-between items-center">
                        <span className="text-[9px] uppercase font-bold text-luxury-gold">Pincode (Mathura & Agra)</span>
                        <span className="text-[9px] text-luxury-gold font-medium">281xxx / 282xxx / 283xxx</span>
                      </div>
                      <input
                        type="text"
                        required
                        maxLength="6"
                        value={newZip}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, '');
                          setNewZip(val);
                          if (val.startsWith('281')) {
                            if (!newCity) setNewCity('Mathura');
                            if (!newState) setNewState('Uttar Pradesh');
                          } else if (val.startsWith('282') || val.startsWith('283')) {
                            if (!newCity) setNewCity('Agra');
                            if (!newState) setNewState('Uttar Pradesh');
                          }
                        }}
                        placeholder="e.g. 281001 (Mathura) or 282001 (Agra)"
                        className="w-full p-2 border border-luxury-gold/20 dark:text-white bg-transparent rounded text-xs focus:outline-none focus:border-luxury-gold"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-3 bg-luxury-gold text-white text-xs font-bold uppercase tracking-widest rounded-md hover:bg-luxury-bronze"
                    >
                      Save Address
                    </button>
                  </form>
                </div>
              )}
            </div>

            {/* Fitting / Sizing Measurements */}
            <div className="space-y-4 bg-luxury-cream/15 dark:bg-luxury-lightcharcoal/45 p-6 rounded-xl border border-luxury-gold/15">
              <h3 className="text-sm font-bold tracking-wider uppercase border-b border-luxury-gold/10 pb-3 dark:text-white flex items-center">
                <Truck size={16} className="text-luxury-gold mr-2" /> 2. Temp Stitch-Fitting Details
              </h3>
              <p className="text-xs text-luxury-charcoal/50 dark:text-luxury-alabaster/50 font-light leading-relaxed">
                Our boutiques temporarily alter outfits using safe side-stitch overlays based on your details. These are non-destructive and fully adjustable.
              </p>
              
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <span className="text-[9px] uppercase font-bold text-luxury-gold">Shoulder (inches)</span>
                  <input
                    type="number"
                    value={shoulderSize}
                    onChange={(e) => setShoulderSize(e.target.value)}
                    className="w-full p-2 border border-luxury-gold/20 dark:text-white bg-transparent rounded text-xs text-center"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] uppercase font-bold text-luxury-gold">Chest / Bust (inches)</span>
                  <input
                    type="number"
                    value={chestSize}
                    onChange={(e) => setChestSize(e.target.value)}
                    className="w-full p-2 border border-luxury-gold/20 dark:text-white bg-transparent rounded text-xs text-center"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] uppercase font-bold text-luxury-gold">Waist (inches)</span>
                  <input
                    type="number"
                    value={waistSize}
                    onChange={(e) => setWaistSize(e.target.value)}
                    className="w-full p-2 border border-luxury-gold/20 dark:text-white bg-transparent rounded text-xs text-center"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] uppercase font-bold text-luxury-gold">Height (feet)</span>
                  <input
                    type="text"
                    value={heightFit}
                    onChange={(e) => setHeightFit(e.target.value)}
                    className="w-full p-2 border border-luxury-gold/20 dark:text-white bg-transparent rounded text-xs text-center"
                  />
                </div>
              </div>
            </div>

          </div>

          {/* RIGHT COLUMN: Summary and Pay Checkout triggers */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white dark:bg-luxury-lightcharcoal border border-luxury-gold/15 rounded-xl p-6 shadow-md space-y-4">
              <h3 className="text-sm font-bold tracking-wider uppercase border-b border-luxury-gold/10 pb-3 dark:text-white">
                Booking Summary
              </h3>

              <div className="space-y-3.5 pb-4 border-b border-luxury-gold/10">
                {cart.map((item) => (
                  <div key={item.cartItemId} className="flex justify-between items-center text-xs">
                    <div className="min-w-0 pr-4">
                      <p className="font-semibold text-luxury-charcoal dark:text-white truncate">{item.product.title}</p>
                      <p className="text-[9px] text-luxury-gold uppercase font-bold tracking-widest">
                        {item.product.storeName} • {item.size} • {item.orderType === 'buy' ? 'Purchase' : `${item.rentalDays}d Rental`}
                      </p>
                    </div>
                    <span className="font-bold text-luxury-charcoal dark:text-white flex-shrink-0">
                      ₹{(item.orderType === 'buy' ? item.buyPrice : item.rentalCost).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>

              {/* Price Breakdown */}
              <div className="space-y-2 text-xs text-luxury-charcoal/60 dark:text-luxury-alabaster/60 font-light border-b border-luxury-gold/10 pb-4">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold text-luxury-charcoal dark:text-white">₹{subtotal.toLocaleString()}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-green-600 font-medium">
                    <span>Discount</span>
                    <span>-₹{discountAmount.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between text-green-600 dark:text-green-400 font-medium">
                  <span>GST & Taxes</span>
                  <span className="font-semibold">₹0 (Waived)</span>
                </div>
                <div className="flex justify-between text-green-600 dark:text-green-400 font-medium">
                  <span>Doorstep Delivery (Mathura & Agra)</span>
                  <span className="font-semibold">FREE</span>
                </div>
                {totalSecurityDeposit > 0 && (
                  <div className="flex justify-between text-luxury-gold">
                    <span>Refundable Security Deposit</span>
                    <span className="font-bold">₹{totalSecurityDeposit.toLocaleString()}</span>
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center">
                <div>
                  <p className="text-[10px] uppercase font-bold text-luxury-gold tracking-widest">Grand Total</p>
                  <p className="text-2xl font-bold text-luxury-charcoal dark:text-white">₹{grandTotal.toLocaleString()}</p>
                </div>
                <span className="text-[8px] border border-green-600 text-green-600 px-2 py-0.5 rounded uppercase font-bold tracking-widest">
                  Secure
                </span>
              </div>

              <button
                onClick={handlePayClick}
                className="w-full py-4 bg-luxury-gold text-white hover:bg-luxury-bronze transition-all text-center text-xs font-bold uppercase tracking-widest rounded shadow-xl flex items-center justify-center space-x-2 cursor-pointer"
              >
                <QrCode size={16} />
                <span>Pay via UPI QR (Scan & Pay)</span>
              </button>
            </div>
          </div>

        </div>
      )}

      {/* UPI QR DIRECT PAYMENT & SCREENSHOT MODAL */}
      {upiModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 overflow-y-auto animate-fade-in">
          
          <div className="w-full max-w-2xl bg-white dark:bg-luxury-charcoal border border-luxury-gold/30 rounded-2xl shadow-2xl overflow-hidden relative text-left my-6 max-h-[92vh] flex flex-col">
            
            {/* Modal Header */}
            <div className="bg-luxury-cream/40 dark:bg-luxury-lightcharcoal border-b border-luxury-gold/20 p-5 flex items-center justify-between flex-shrink-0">
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-full bg-luxury-gold/20 border border-luxury-gold/40 flex items-center justify-center text-luxury-gold">
                  <QrCode size={20} />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-[9px] bg-luxury-gold/20 text-luxury-bronze dark:text-luxury-gold font-bold uppercase px-2 py-0.5 rounded tracking-widest inline-block">
                      UPI Direct Payment
                    </span>
                    <span className="text-[9px] bg-green-500/15 text-green-600 font-bold uppercase px-2 py-0.5 rounded tracking-widest inline-block">
                      Zero Processing Fee
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-luxury-charcoal dark:text-white mt-0.5">
                    Scan & Submit Payment Proof
                  </h3>
                </div>
              </div>

              <div className="flex items-center space-x-4">
                <div className="text-right">
                  <p className="text-[9px] uppercase font-bold text-luxury-gold tracking-wider">Amount Due</p>
                  <p className="text-lg font-bold text-luxury-charcoal dark:text-white">₹{grandTotal.toLocaleString()}</p>
                </div>
                
                {!paymentProcessing && (
                  <button
                    onClick={() => setUpiModalOpen(false)}
                    className="p-1.5 hover:bg-black/5 dark:hover:bg-white/10 rounded-full text-luxury-charcoal/60 dark:text-luxury-alabaster/60 hover:text-luxury-charcoal dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-6 overflow-y-auto space-y-6">
              
              {paymentSuccess ? (
                /* Payment Submission Success Banner */
                <div className="text-center py-10 space-y-4 animate-fade-in">
                  <div className="w-16 h-16 bg-green-500/10 border-2 border-green-500 text-green-600 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle2 size={36} />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-bold text-xl text-luxury-charcoal dark:text-white">Payment Proof Submitted!</h3>
                    <p className="text-xs text-luxury-gold font-semibold uppercase tracking-widest">Store is processing your order</p>
                    <p className="text-xs text-luxury-charcoal/60 dark:text-luxury-alabaster/60 max-w-md mx-auto pt-2">
                      Our concierge team has received your order and payment screenshot. Once authorized by store admin, your order will transition to <strong>Order Confirmed</strong>.
                    </p>
                  </div>
                  <div className="pt-4">
                    <div className="w-6 h-6 border-2 border-luxury-gold border-t-transparent rounded-full animate-spin mx-auto"></div>
                    <p className="text-[10px] text-luxury-charcoal/40 dark:text-luxury-alabaster/40 mt-2">Opening your order invoice & tracking...</p>
                  </div>
                </div>
              ) : (
                <>
                  {paymentError && (
                    <div className="bg-red-500/10 border border-red-500/30 p-3.5 rounded-lg flex items-center text-xs text-red-600 dark:text-red-400 font-semibold space-x-2 animate-shake">
                      <AlertCircle size={16} className="flex-shrink-0" />
                      <span>{paymentError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                    
                    {/* STEP 1: SCAN QR CODE */}
                    <div className="bg-luxury-cream/15 dark:bg-luxury-lightcharcoal/70 border border-luxury-gold/20 rounded-xl p-4 text-center space-y-3">
                      <div className="flex items-center justify-between border-b border-luxury-gold/15 pb-2">
                        <span className="text-[10px] uppercase font-bold tracking-widest text-luxury-gold">Step 1: Scan & Pay</span>
                        <span className="text-[9px] font-semibold text-luxury-charcoal/60 dark:text-luxury-alabaster/60">Any UPI App</span>
                      </div>

                      {/* QR Code Container */}
                      <div className="p-3 bg-white rounded-xl shadow-inner border border-luxury-gold/30 inline-block mx-auto max-w-[220px]">
                        <img 
                          src="/upi-qr-code.jpeg" 
                          alt="Tussuto UPI QR Code" 
                          className="w-48 h-48 object-contain rounded-lg mx-auto"
                        />
                        <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between text-[10px] text-gray-700 font-bold px-1">
                          <span>PAY EXACT:</span>
                          <span className="text-luxury-gold text-xs font-extrabold">₹{grandTotal.toLocaleString()}</span>
                        </div>
                      </div>

                      {/* Supported Apps Pills */}
                      <div className="space-y-1.5 pt-1">
                        <p className="text-[10px] text-luxury-charcoal/50 dark:text-luxury-alabaster/50 font-medium">Supported UPI Apps:</p>
                        <div className="flex flex-wrap justify-center gap-1.5 text-[9px] font-semibold text-luxury-charcoal/70 dark:text-luxury-alabaster/70">
                          <span className="px-2 py-0.5 bg-white dark:bg-luxury-charcoal rounded border border-luxury-gold/20">Google Pay</span>
                          <span className="px-2 py-0.5 bg-white dark:bg-luxury-charcoal rounded border border-luxury-gold/20">PhonePe</span>
                          <span className="px-2 py-0.5 bg-white dark:bg-luxury-charcoal rounded border border-luxury-gold/20">Paytm</span>
                          <span className="px-2 py-0.5 bg-white dark:bg-luxury-charcoal rounded border border-luxury-gold/20">BHIM</span>
                          <span className="px-2 py-0.5 bg-white dark:bg-luxury-charcoal rounded border border-luxury-gold/20">CRED</span>
                        </div>
                      </div>

                      {/* Fallback UPI ID with Copy button */}
                      <div className="pt-2 border-t border-luxury-gold/15 flex items-center justify-between bg-white dark:bg-luxury-charcoal px-3 py-1.5 rounded-lg border border-luxury-gold/15">
                        <div className="text-left">
                          <span className="text-[8px] uppercase tracking-wider text-luxury-gold block">UPI ID</span>
                          <span className="text-xs font-mono font-bold dark:text-white">guptatanya245@okaxis</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleCopyUpiId}
                          className="text-[10px] font-bold text-luxury-gold hover:text-luxury-bronze flex items-center space-x-1 cursor-pointer"
                        >
                          {copiedUpi ? (
                            <>
                              <Check size={12} className="text-green-500" />
                              <span className="text-green-500">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy size={12} />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* STEP 2: PASTE / UPLOAD SCREENSHOT & SUBMIT */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between border-b border-luxury-gold/15 pb-2">
                        <span className="text-[10px] uppercase font-bold tracking-widest text-luxury-gold">Step 2: Proof of Payment</span>
                        <span className="text-[9px] text-green-600 font-semibold">Ctrl + V Supported</span>
                      </div>

                      {/* Dropzone & Paste Box */}
                      <div 
                        onClick={() => fileInputRef.current?.click()}
                        className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all ${
                          paymentScreenshot 
                            ? 'border-green-500 bg-green-500/5' 
                            : 'border-luxury-gold/30 hover:border-luxury-gold bg-luxury-cream/10 dark:bg-luxury-lightcharcoal/40'
                        }`}
                      >
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleFileUpload}
                          className="hidden"
                        />

                        {paymentScreenshot ? (
                          <div className="space-y-3">
                            <div className="relative inline-block max-w-full">
                              <img 
                                src={paymentScreenshot} 
                                alt="Payment Proof" 
                                className="max-h-44 mx-auto rounded-lg shadow-md border border-luxury-gold/20 object-contain"
                              />
                              <div className="absolute top-2 right-2 bg-green-600 text-white p-1 rounded-full shadow">
                                <Check size={12} />
                              </div>
                            </div>
                            <div>
                              <span className="text-[10px] font-bold text-green-600 uppercase tracking-widest bg-green-500/10 px-2 py-0.5 rounded">
                                ✓ Screenshot Attached
                              </span>
                              <p className="text-[10px] text-luxury-charcoal/50 dark:text-luxury-alabaster/50 mt-1">
                                Click or paste again to replace
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="py-6 space-y-2.5">
                            <div className="w-12 h-12 rounded-full bg-luxury-gold/15 text-luxury-gold flex items-center justify-center mx-auto">
                              <Upload size={22} />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-luxury-charcoal dark:text-white">
                                Click to Upload Screenshot
                              </p>
                              <p className="text-[11px] font-semibold text-luxury-gold mt-1">
                                OR press <kbd className="px-1.5 py-0.5 bg-black/10 dark:bg-white/10 rounded border border-luxury-gold/30 text-[10px] font-mono">Ctrl + V</kbd> to paste directly!
                              </p>
                            </div>
                            <p className="text-[9px] text-luxury-charcoal/40 dark:text-luxury-alabaster/40">
                              Supports JPG, PNG, WebP or clipboard screenshots
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Optional UTR / Reference ID Field */}
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase font-bold text-luxury-charcoal/70 dark:text-luxury-alabaster/70 flex items-center justify-between">
                          <span>UPI Ref / UTR Number (Optional)</span>
                          <span className="text-[9px] text-luxury-gold lowercase font-normal">12 digits if available</span>
                        </label>
                        <input
                          type="text"
                          value={utrNumber}
                          onChange={(e) => setUtrNumber(e.target.value)}
                          placeholder="e.g. 430987654321"
                          maxLength={20}
                          className="w-full p-2.5 rounded-lg border border-luxury-gold/20 dark:border-luxury-gold/30 bg-white dark:bg-luxury-lightcharcoal text-xs dark:text-white focus:outline-none focus:border-luxury-gold"
                        />
                      </div>

                      {/* Lifecycle Explainer Note */}
                      <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3 text-[10px] leading-relaxed text-luxury-charcoal/80 dark:text-luxury-alabaster/80 flex items-start space-x-2">
                        <Clock size={14} className="text-amber-500 flex-shrink-0 mt-0.5" />
                        <div>
                          <strong>What happens next?</strong>
                          <p className="mt-0.5 text-luxury-charcoal/60 dark:text-luxury-alabaster/60">
                            Your order will display as <em>"Store is processing your order"</em> while our admin team authorizes the UPI payment. Once confirmed, status changes to <em>"Order Confirmed"</em>.
                          </p>
                        </div>
                      </div>

                      {/* Submit Order Button */}
                      <button
                        type="button"
                        onClick={handleConfirmUpiPayment}
                        disabled={paymentProcessing}
                        className={`w-full py-3.5 text-white font-bold text-xs uppercase tracking-widest rounded-lg shadow-lg flex items-center justify-center space-x-2 transition-all cursor-pointer ${
                          paymentProcessing 
                            ? 'bg-luxury-gold/60 cursor-not-allowed' 
                            : 'bg-luxury-gold hover:bg-luxury-bronze'
                        }`}
                      >
                        {paymentProcessing ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            <span>Submitting & Notifying Store...</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck size={16} />
                            <span>Submit Proof & Place Order (₹{grandTotal.toLocaleString()})</span>
                          </>
                        )}
                      </button>

                    </div>

                  </div>
                </>
              )}

            </div>

            {/* Modal Footer */}
            <div className="bg-luxury-cream/20 dark:bg-luxury-lightcharcoal/40 border-t border-luxury-gold/15 px-6 py-3 flex items-center justify-between text-[10px] text-luxury-charcoal/50 dark:text-luxury-alabaster/50 flex-shrink-0">
              <div className="flex items-center space-x-1.5">
                <ShieldCheck size={12} className="text-luxury-gold" />
                <span>Direct Verification • No Razorpay Surcharge</span>
              </div>
              <span>Exclusive Mathura & Agra Delivery</span>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default Checkout;
