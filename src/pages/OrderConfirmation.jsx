import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle, Download, Calendar, ShieldCheck, MapPin, Printer, Clock, AlertCircle, RefreshCw, Eye } from 'lucide-react';
import dbService from '../services/db';
import SeoHelper from '../components/SeoHelper';

const OrderConfirmation = () => {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showScreenshotModal, setShowScreenshotModal] = useState(false);

  const fetchOrderDetails = async () => {
    const orders = await dbService.getOrders();
    const match = orders.find(o => o.id === id);
    if (match) {
      setOrder(match);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchOrderDetails();

    // Auto-poll every 5 seconds to catch real-time admin authorization without manual refresh
    const pollInterval = setInterval(() => {
      fetchOrderDetails();
    }, 5000);

    return () => clearInterval(pollInterval);
  }, [id]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await fetchOrderDetails();
    setTimeout(() => setRefreshing(false), 600);
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-luxury-alabaster dark:bg-luxury-charcoal">
        <div className="w-10 h-10 border-2 border-luxury-gold border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="text-xl font-bold dark:text-white">Order record not found</h2>
        <Link to="/" className="inline-block px-5 py-2 bg-luxury-gold text-white text-xs font-bold uppercase tracking-widest rounded">
          Back Home
        </Link>
      </div>
    );
  }

  const isProcessing = order.status === 'Processing';
  const isConfirmed = order.status === 'Confirmed' || ['Out for Delivery', 'Delivered', 'Return Pending', 'Cleaning', 'Available Again'].includes(order.status);
  const isCancelled = order.status === 'Cancelled';

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-8 text-left animate-fade-in print:bg-white print:text-black">
      
      <SeoHelper 
        title={isProcessing ? "Store Processing Order | Tussuto" : "Order Confirmed | Tussuto"} 
        description="Monitor your luxury outfit order status and receipt." 
        noindex={true} 
      />

      {/* TOP STATUS BANNER (Hide in print) */}
      <div className={`rounded-xl p-8 text-center space-y-4 print:hidden transition-all border ${
        isProcessing
          ? 'bg-amber-500/10 border-amber-500/30'
          : isConfirmed
          ? 'bg-green-500/10 border-green-500/30'
          : 'bg-red-500/10 border-red-500/30'
      }`}>
        
        {isProcessing && (
          <div className="w-14 h-14 bg-amber-500/20 text-amber-600 dark:text-amber-400 rounded-full flex items-center justify-center mx-auto animate-pulse">
            <Clock size={32} />
          </div>
        )}

        {isConfirmed && (
          <CheckCircle size={48} className="mx-auto text-green-600 dark:text-green-400" />
        )}

        {isCancelled && (
          <AlertCircle size={48} className="mx-auto text-red-600 dark:text-red-400" />
        )}

        <div>
          <span className={`text-[10px] uppercase font-bold tracking-widest px-3 py-1 rounded-full inline-block mb-2 ${
            isProcessing ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300' :
            isConfirmed ? 'bg-green-500/20 text-green-700 dark:text-green-300' :
            'bg-red-500/20 text-red-700 dark:text-red-300'
          }`}>
            {isProcessing ? 'Status: Awaiting Admin Verification' :
             isConfirmed ? 'Status: Authorized & Confirmed' :
             'Status: Verification Failed'}
          </span>

          <h2 className="text-2xl md:text-3xl font-bold dark:text-white">
            {isProcessing && "Store is processing your order"}
            {isConfirmed && "Order Confirmed"}
            {isCancelled && "Order Cancelled"}
          </h2>
          
          <p className="text-xs text-luxury-charcoal/70 dark:text-luxury-alabaster/70 max-w-lg mx-auto mt-2 leading-relaxed font-light">
            {isProcessing && "We have received your payment screenshot. Our store admin is verifying the UPI transaction with accounts. Once accepted, your status will instantly update to 'Order Confirmed'."}
            {isConfirmed && "Payment has been authorized and accepted by the boutique admin. Your designer outfit reservation is locked and preparing for dispatch."}
            {isCancelled && "This order's payment could not be verified by the store admin. Please check with support."}
          </p>

          <p className="text-[11px] text-luxury-charcoal/50 dark:text-luxury-alabaster/50 mt-2">
            Order Reference: <strong className="text-luxury-charcoal dark:text-white font-mono">{order.id}</strong>
          </p>
        </div>

        <div className="flex flex-wrap justify-center items-center gap-3 pt-2">
          <Link
            to={`/tracking/${order.id}`}
            className="px-6 py-2.5 bg-luxury-charcoal text-white hover:bg-luxury-gold text-xs font-bold uppercase tracking-widest rounded transition-colors"
          >
            Track Status Timeline
          </Link>

          <button
            onClick={handleManualRefresh}
            className="px-5 py-2.5 bg-luxury-gold/15 border border-luxury-gold/30 text-luxury-gold hover:bg-luxury-gold hover:text-white text-xs font-bold uppercase tracking-widest rounded transition-colors flex items-center cursor-pointer"
          >
            <RefreshCw size={12} className={`mr-1.5 ${refreshing ? 'animate-spin' : ''}`} /> 
            <span>Check Update</span>
          </button>

          <button
            onClick={handlePrint}
            className="px-5 py-2.5 border border-luxury-gold text-luxury-gold hover:bg-luxury-cream text-xs font-bold uppercase tracking-widest rounded transition-colors flex items-center cursor-pointer"
          >
            <Printer size={12} className="mr-1.5" /> Print Invoice
          </button>
        </div>
      </div>

      {/* PAYMENT PROOF ATTACHMENT CARD (If uploaded by user) */}
      {order.paymentProofUrl && (
        <div className="bg-white dark:bg-luxury-lightcharcoal rounded-xl border border-luxury-gold/20 p-5 flex flex-col sm:flex-row items-center justify-between gap-4 print:hidden">
          <div className="flex items-center space-x-3.5">
            <img 
              src={order.paymentProofUrl} 
              alt="Payment Proof" 
              className="w-14 h-14 object-cover rounded-lg border border-luxury-gold/30 cursor-pointer shadow-sm"
              onClick={() => setShowScreenshotModal(true)}
            />
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[10px] uppercase font-bold text-luxury-gold tracking-wider">Payment Proof Submitted</span>
                <span className="text-[9px] bg-green-500/15 text-green-600 font-bold px-2 py-0.5 rounded">UPI QR</span>
              </div>
              <p className="text-xs text-luxury-charcoal/70 dark:text-luxury-alabaster/70 mt-0.5">
                UTR / Reference: <span className="font-mono font-semibold dark:text-white">{order.utrNumber || 'N/A'}</span>
              </p>
            </div>
          </div>

          <button
            onClick={() => setShowScreenshotModal(true)}
            className="text-xs font-semibold text-luxury-gold hover:text-luxury-bronze flex items-center space-x-1 cursor-pointer"
          >
            <Eye size={14} />
            <span>View Full Screenshot</span>
          </button>
        </div>
      )}

      {/* FULL-SIZE SCREENSHOT PREVIEW MODAL */}
      {showScreenshotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 animate-fade-in">
          <div className="max-w-lg w-full bg-white dark:bg-luxury-charcoal rounded-2xl p-4 border border-luxury-gold/30 shadow-2xl space-y-3 relative text-left">
            <div className="flex justify-between items-center border-b border-luxury-gold/15 pb-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-luxury-gold">UPI Payment Screenshot</h4>
              <button onClick={() => setShowScreenshotModal(false)} className="text-luxury-charcoal dark:text-white p-1 hover:bg-black/5 rounded">
                ✕
              </button>
            </div>
            <img 
              src={order.paymentProofUrl} 
              alt="Full Payment Screenshot" 
              className="max-h-[70vh] w-auto mx-auto object-contain rounded-lg border border-luxury-gold/20"
            />
            <div className="text-center pt-1 text-[10px] text-luxury-charcoal/50 dark:text-luxury-alabaster/50">
              Transaction UTR: {order.utrNumber || 'N/A'} • Submitted: {new Date(order.createdAt).toLocaleString()}
            </div>
          </div>
        </div>
      )}

      {/* INVOICE CONTAINER */}
      <div className="bg-white dark:bg-luxury-lightcharcoal rounded-xl border border-luxury-gold/15 p-8 shadow-md space-y-6 print:border-none print:shadow-none">
        
        {/* Invoice Header */}
        <div className="flex justify-between items-start border-b border-luxury-gold/15 pb-6">
          <div>
            <h1 className="text-xl font-bold tracking-widest font-playfair dark:text-white">TUSSUTO INVOICE</h1>
            <p className="text-[10px] text-luxury-charcoal/45 dark:text-luxury-alabaster/45 mt-1 font-mono">Invoice Ref: {order.paymentId || order.id}</p>
          </div>
          <div className="text-right">
            <span className={`text-[9px] px-3 py-1 rounded font-bold uppercase tracking-wider ${
              isConfirmed ? 'bg-green-500/15 text-green-600' :
              isProcessing ? 'bg-amber-500/15 text-amber-600' :
              'bg-red-500/15 text-red-600'
            }`}>
              {isConfirmed ? '✓ Payment Authorized' :
               isProcessing ? '⏳ Payment In Verification' :
               'Payment Rejected'}
            </span>
            <p className="text-[10px] text-luxury-charcoal/50 dark:text-luxury-alabaster/50 mt-1.5">{new Date(order.createdAt).toLocaleDateString()}</p>
          </div>
        </div>

        {/* Client & Store Details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-xs leading-relaxed font-light text-luxury-charcoal/70 dark:text-luxury-alabaster/70 border-b border-luxury-gold/10 pb-6">
          <div>
            <span className="text-[9px] uppercase font-bold text-luxury-gold block mb-1">Delivered to Client</span>
            <strong className="text-luxury-charcoal dark:text-white font-semibold">{order.customerName}</strong>
            <p>{order.customerPhone}</p>
            <p className="mt-1">{order.shippingAddress?.street}</p>
            <p>{order.shippingAddress?.city}, {order.shippingAddress?.state} - {order.shippingAddress?.zip}</p>
          </div>
          <div>
            <span className="text-[9px] uppercase font-bold text-luxury-gold block mb-1">Supplied by Atelier</span>
            <strong className="text-luxury-charcoal dark:text-white font-semibold">{order.storeName}</strong>
            <p>Verified Partner Showroom</p>
            <p className="mt-1">Mathura & Agra Express Fulfillment</p>
          </div>
        </div>

        {/* Rental / Purchase Parameters */}
        <div className="bg-luxury-cream/20 dark:bg-luxury-charcoal/50 p-4 rounded-lg flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2.5">
            <Calendar size={16} className="text-luxury-gold" />
            <div>
              <span className="text-[9px] uppercase font-bold text-luxury-gold block">
                {order.orderType === 'buy' ? 'Order Type' : `Rental Schedule (${order.rentalDays} Days)`}
              </span>
              <span className="dark:text-white font-medium">
                {order.orderType === 'buy' ? 'Permanent Purchase • Owned' : `${order.startDate} to ${order.endDate}`}
              </span>
            </div>
          </div>
          <div className="text-right">
            <span className="text-[9px] uppercase font-bold text-luxury-gold block">
              {order.orderType === 'buy' ? 'Security Deposit' : 'Security Deposit (Refundable)'}
            </span>
            <span className="dark:text-white font-semibold">
              {order.orderType === 'buy' ? '₹0' : `₹${(order.securityDeposit || 0).toLocaleString()}`}
            </span>
          </div>
        </div>

        {/* Item details */}
        <table className="w-full text-xs text-left">
          <thead>
            <tr className="border-b border-luxury-gold/10 pb-2 text-[10px] uppercase font-bold text-luxury-gold">
              <th className="py-2">Outfit Description</th>
              <th className="py-2 text-center">Size / Fitting</th>
              <th className="py-2 text-right">{order.orderType === 'buy' ? 'Item Price' : 'Rental Total'}</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-luxury-gold/5">
              <td className="py-4 flex items-center space-x-3">
                <img src={order.productImage} alt="" className="w-10 h-14 object-cover rounded" />
                <div>
                  <strong className="text-luxury-charcoal dark:text-white font-semibold block">{order.productTitle}</strong>
                  <span className="text-[10px] text-luxury-charcoal/40 dark:text-luxury-alabaster/40 font-light">
                    {order.storeName} • {order.orderType === 'buy' ? 'Outright Purchase' : 'Rental'}
                  </span>
                </div>
              </td>
              <td className="py-4 text-center dark:text-white font-medium">
                {order.size} {order.sizingMeasurements ? `(Stitch fit: S-${order.sizingMeasurements.shoulder}" C-${order.sizingMeasurements.chest}" W-${order.sizingMeasurements.waist}")` : ''}
              </td>
              <td className="py-4 text-right dark:text-white font-bold">
                ₹{(order.orderType === 'buy' ? (order.buyPrice || order.grandTotal) : order.rentalCost).toLocaleString()}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Totals Box */}
        <div className="flex justify-end pt-4">
          <div className="w-full max-w-xs space-y-2.5 text-xs text-luxury-charcoal/70 dark:text-luxury-alabaster/70 font-light">
            <div className="flex justify-between">
              <span>{order.orderType === 'buy' ? 'Item Price' : 'Rental Charge'}</span>
              <span className="font-semibold text-luxury-charcoal dark:text-white">
                ₹{(order.orderType === 'buy' ? (order.buyPrice || order.grandTotal) : order.rentalCost).toLocaleString()}
              </span>
            </div>
            
            {order.couponApplied && (
              <div className="flex justify-between text-green-600">
                <span>Coupon Applied ({order.couponApplied})</span>
                <span>Discounted</span>
              </div>
            )}

            <div className="flex justify-between text-green-600 font-medium">
              <span>GST & Taxes</span>
              <span className="font-semibold">₹0 (Waived)</span>
            </div>
            
            <div className="flex justify-between text-green-600 font-medium">
              <span>Doorstep Delivery (Mathura & Agra)</span>
              <span className="font-semibold">FREE</span>
            </div>

            {order.orderType !== 'buy' && (order.securityDeposit || 0) > 0 && (
              <div className="flex justify-between border-t border-dashed border-luxury-gold/10 pt-2 text-luxury-gold font-medium">
                <span>Security Deposit Locked</span>
                <span>₹{(order.securityDeposit || 0).toLocaleString()}</span>
              </div>
            )}

            <div className="flex justify-between border-t border-luxury-gold/20 pt-3 text-sm font-bold text-luxury-charcoal dark:text-white">
              <span>Grand Total Paid</span>
              <span>₹{order.grandTotal.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Footer info print */}
        <div className="border-t border-luxury-gold/10 pt-6 flex items-center justify-between text-[10px] text-luxury-charcoal/40 dark:text-luxury-alabaster/40 font-light">
          <div className="flex items-center space-x-1.5">
            <ShieldCheck size={14} className="text-luxury-gold" />
            <span>Fully insured under Tussuto Safe-wear.</span>
          </div>
          <span>Support: concierge@tussuto.com | +91 22 4900 8800</span>
        </div>

      </div>

    </div>
  );
};

export default OrderConfirmation;
