import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  Truck, Calendar, CheckCircle2, ShieldCheck, Clock, MapPin, ChevronRight, ArrowLeft, RefreshCw, Search, Package, Sparkles, AlertCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import dbService from '../services/db';
import SeoHelper from '../components/SeoHelper';

const Tracking = () => {
  const { id: routeId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [activeOrderId, setActiveOrderId] = useState(routeId || '');
  const [searchInput, setSearchInput] = useState(routeId || '');
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userOrders, setUserOrders] = useState([]);
  const [searchError, setSearchError] = useState('');
  
  // Return pickup scheduler state
  const [pickupDate, setPickupDate] = useState('');
  const [pickupTime, setPickupTime] = useState('10:00 AM - 01:00 PM');
  const [courier, setCourier] = useState('Delhivery Express');
  const [pickupScheduled, setPickupScheduled] = useState(false);

  // Sync if routeId changes
  useEffect(() => {
    if (routeId) {
      setActiveOrderId(routeId);
      setSearchInput(routeId);
    }
  }, [routeId]);

  // Load user's recent orders for quick-click lookup
  const loadUserOrders = async () => {
    try {
      const allOrders = await dbService.getOrders();
      if (user) {
        const myOrders = allOrders.filter(o => 
          o.userId === user.uid || 
          (user.email && o.customerEmail?.toLowerCase() === user.email.toLowerCase())
        );
        setUserOrders(myOrders);

        // If no routeId and user has orders, select latest order by default if not set
        if (!routeId && !activeOrderId && myOrders.length > 0) {
          // Keep activeOrderId empty so user sees their order list with search, or let them click
        }
      }
    } catch (err) {
      console.error("Failed to load user orders:", err);
    }
  };

  useEffect(() => {
    loadUserOrders();
  }, [user]);

  // Fetch specific order details
  const fetchOrderDetails = async (targetId) => {
    const idToLook = (targetId || activeOrderId || '').trim();
    if (!idToLook) {
      setOrder(null);
      setLoading(false);
      return;
    }

    try {
      const orders = await dbService.getOrders();
      const match = orders.find(o => 
        o.id?.toLowerCase() === idToLook.toLowerCase() ||
        o.customerPhone === idToLook ||
        (o.utrNumber && o.utrNumber.toLowerCase() === idToLook.toLowerCase())
      );

      if (match) {
        setOrder(match);
        setSearchError('');
      } else {
        setOrder(null);
        setSearchError(`No order found matching "${idToLook}". Please double-check your Order Reference ID.`);
      }
    } catch (err) {
      console.error("Fetch order error:", err);
      setSearchError("Failed to retrieve order details. Please retry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeOrderId) {
      fetchOrderDetails(activeOrderId);

      // Real-time polling every 4 seconds to catch admin authorization
      const interval = setInterval(() => {
        fetchOrderDetails(activeOrderId);
      }, 4000);

      return () => clearInterval(interval);
    } else {
      setOrder(null);
      setLoading(false);
    }
  }, [activeOrderId]);

  // Listen for instant real-time events from admin dashboard
  useEffect(() => {
    const handleLiveEvent = () => {
      if (activeOrderId) {
        fetchOrderDetails(activeOrderId);
      }
      loadUserOrders();
    };

    window.addEventListener('tussuto_order_updated', handleLiveEvent);
    window.addEventListener('tussuto_order_deleted', handleLiveEvent);
    return () => {
      window.removeEventListener('tussuto_order_updated', handleLiveEvent);
      window.removeEventListener('tussuto_order_deleted', handleLiveEvent);
    };
  }, [activeOrderId]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    setLoading(true);
    setSearchError('');
    setActiveOrderId(searchInput.trim());
    navigate(`/tracking/${searchInput.trim()}`, { replace: true });
  };

  const handleSelectOrder = (selectedId) => {
    setLoading(true);
    setSearchError('');
    setActiveOrderId(selectedId);
    setSearchInput(selectedId);
    navigate(`/tracking/${selectedId}`, { replace: true });
  };

  const handleSchedulePickup = async (e) => {
    e.preventDefault();
    if (!pickupDate || !order) return;

    const success = await dbService.updateOrder(order.id, {
      status: "Return Pending",
      returnPickupDetails: {
        date: pickupDate,
        time: pickupTime,
        courier
      }
    });

    if (success) {
      setPickupScheduled(true);
      await fetchOrderDetails(order.id);
    }
  };

  const isProcessing = order && (order.status === 'Processing' || order.paymentStatus === 'Pending Verification');

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10 text-left animate-fade-in">
      <SeoHelper 
        title={order ? `Track Order ${order.id} | Tussuto` : "Track Your Luxury Outfit Order | Tussuto"} 
        description="Real-time order tracking, UPI payment verification status, atelier dispatch, and courier logistics." 
      />

      {/* TOP NAVIGATION / SEARCH SWITCHER */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <Link 
          to="/dashboard/customer" 
          className="inline-flex items-center text-xs font-semibold uppercase tracking-widest text-luxury-gold hover:text-luxury-bronze"
        >
          <ArrowLeft size={14} className="mr-1.5" /> Back to Dashboard
        </Link>

        {order && (
          <button
            onClick={() => {
              setActiveOrderId('');
              setOrder(null);
              setSearchError('');
              navigate('/tracking', { replace: true });
            }}
            className="text-xs font-bold uppercase tracking-wider text-luxury-gold hover:underline flex items-center gap-1 cursor-pointer"
          >
            <Search size={13} />
            <span>Track Another Order</span>
          </button>
        )}
      </div>

      {/* HEADER SECTION */}
      <div className="border-b border-luxury-gold/20 pb-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] bg-luxury-gold/20 text-luxury-gold px-2.5 py-0.5 rounded-full font-bold uppercase tracking-widest">
              Live Logistics Desk
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-luxury-charcoal dark:text-white">
            Logistics & Order Tracking
          </h1>
          <p className="text-xs text-luxury-charcoal/60 dark:text-luxury-alabaster/60 mt-1">
            Monitor real-time payment authorization, atelier preparation, and express delivery in Mathura & Agra.
          </p>
        </div>

        {order && (
          <div className={`border px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider flex items-center shadow-sm ${
            isProcessing
              ? 'bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400 font-extrabold'
              : order.status === 'Confirmed'
                ? 'bg-green-500/15 border-green-500/30 text-green-600 dark:text-green-400 font-bold'
                : 'bg-luxury-gold/15 border-luxury-gold/30 text-luxury-gold'
          }`}>
            <Clock size={14} className={`mr-2 ${isProcessing ? 'animate-pulse text-amber-500' : ''}`} /> 
            <span>{isProcessing ? 'Store is processing your order' : `Status: ${order.status}`}</span>
          </div>
        )}
      </div>

      {/* ORDER LOOKUP SEARCH BOX (Always visible if no active order, or expandable) */}
      {(!order || !activeOrderId) && (
        <div className="space-y-8">
          <div className="p-8 bg-white dark:bg-luxury-lightcharcoal border border-luxury-gold/25 rounded-2xl shadow-xl space-y-6">
            <div className="max-w-xl space-y-2">
              <h3 className="text-xl font-bold text-luxury-charcoal dark:text-white">
                Enter Your Order Reference ID
              </h3>
              <p className="text-xs text-luxury-charcoal/70 dark:text-luxury-alabaster/70 font-light leading-relaxed">
                Enter the reference number provided on your invoice or payment confirmation (e.g. <code className="font-mono text-luxury-gold bg-luxury-gold/10 px-1.5 py-0.5 rounded">ord-1793474434336</code>).
              </p>
            </div>

            <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3 max-w-2xl">
              <div className="relative flex-1">
                <input
                  type="text"
                  required
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="e.g. ord-1793474434336 or registered phone"
                  className="w-full pl-10 pr-4 py-3 bg-transparent border border-luxury-gold/30 dark:text-white rounded-xl text-sm font-light focus:outline-none focus:border-luxury-gold shadow-inner"
                />
                <Search size={18} className="absolute left-3.5 top-3.5 text-luxury-gold" />
              </div>
              <button
                type="submit"
                className="px-7 py-3 bg-luxury-gold hover:bg-luxury-bronze text-white text-xs font-bold uppercase tracking-widest rounded-xl transition-all shadow-md cursor-pointer flex-shrink-0"
              >
                Trace Order
              </button>
            </form>

            {searchError && (
              <div className="p-4 bg-red-500/10 border border-red-500/30 text-red-600 rounded-xl text-xs flex items-center space-x-2">
                <AlertCircle size={16} className="flex-shrink-0" />
                <span>{searchError}</span>
              </div>
            )}
          </div>

          {/* LOGGED IN USER: RECENT ORDERS SELECTOR */}
          {user && userOrders.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-luxury-gold flex items-center gap-2">
                <Package size={16} />
                <span>Your Recent Orders ({userOrders.length})</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {userOrders.map(o => (
                  <div
                    key={o.id}
                    onClick={() => handleSelectOrder(o.id)}
                    className="p-5 bg-white dark:bg-luxury-lightcharcoal border border-luxury-gold/15 hover:border-luxury-gold/40 rounded-xl shadow-sm transition-all cursor-pointer flex items-center justify-between gap-4 group"
                  >
                    <div className="flex items-center space-x-3.5 min-w-0">
                      <img 
                        src={o.productImage} 
                        alt="" 
                        className="w-12 h-16 object-cover rounded bg-luxury-cream border border-luxury-gold/15 flex-shrink-0" 
                      />
                      <div className="text-left min-w-0">
                        <div className="flex items-center space-x-2">
                          <p className="font-bold text-xs truncate dark:text-white">{o.productTitle}</p>
                          <span className="text-[8px] bg-luxury-gold/15 text-luxury-bronze px-1.5 py-0.5 rounded font-bold uppercase">
                            {o.orderType === 'buy' ? 'Buy' : 'Rent'}
                          </span>
                        </div>
                        <p className="text-[10px] text-luxury-gold font-mono uppercase mt-0.5">ID: {o.id}</p>
                        <p className="text-[10px] text-luxury-charcoal/50 dark:text-luxury-alabaster/50 mt-0.5">
                          ₹{(o.grandTotal || o.rentalCost || 0).toLocaleString()} • {o.shippingAddress?.city || 'Mathura/Agra'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-2 flex-shrink-0">
                      <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider ${
                        o.status === 'Processing'
                          ? 'bg-amber-500/15 text-amber-600 border border-amber-500/30'
                          : o.status === 'Confirmed'
                            ? 'bg-green-500/10 text-green-600 border border-green-500/20'
                            : 'bg-luxury-gold/15 text-luxury-gold'
                      }`}>
                        {o.status === 'Processing' ? 'Store is processing' : o.status}
                      </span>
                      <span className="text-[10px] font-bold text-luxury-gold group-hover:text-luxury-bronze flex items-center gap-1 uppercase tracking-wider">
                        <span>Track</span>
                        <ChevronRight size={12} />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ACTIVE ORDER DISPLAY */}
      {order && (
        <div className="space-y-8">
          
          {/* SPECIAL AWAITING PAYMENT VERIFICATION BANNER */}
          {isProcessing ? (
            <div className="bg-amber-500/10 border-2 border-amber-500/40 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 animate-fade-in">
              <div className="flex items-start space-x-4">
                <div className="p-3 rounded-full bg-amber-500/20 text-amber-600 flex-shrink-0 animate-pulse">
                  <Clock size={24} />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <h4 className="text-base font-bold text-luxury-charcoal dark:text-white">
                      Store is processing your order
                    </h4>
                    <span className="text-[9px] bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold px-2 py-0.5 rounded-full uppercase">
                      Payment Verification in Progress
                    </span>
                  </div>
                  <p className="text-xs text-luxury-charcoal/70 dark:text-luxury-alabaster/70 font-light leading-relaxed">
                    Your UPI payment screenshot has been securely dispatched to the store concierge and admin claims desk. As soon as the payment is confirmed, this screen will automatically refresh to <strong>"Order Confirmed"</strong>.
                  </p>
                  {order.utrNumber && (
                    <p className="text-[11px] text-luxury-gold font-mono font-semibold pt-1">
                      Submitted Transaction UTR: {order.utrNumber}
                    </p>
                  )}
                </div>
              </div>
              {order.paymentProofUrl && (
                <div className="flex flex-col items-center flex-shrink-0">
                  <img 
                    src={order.paymentProofUrl} 
                    alt="Payment Proof" 
                    className="w-16 h-16 object-cover rounded-xl border-2 border-luxury-gold/40 shadow-md"
                  />
                  <span className="text-[9px] text-luxury-charcoal/50 dark:text-luxury-alabaster/50 uppercase font-bold mt-1">Proof Uploaded</span>
                </div>
              )}
            </div>
          ) : order.status === 'Confirmed' ? (
            <div className="bg-green-500/10 border border-green-500/30 rounded-2xl p-6 shadow-sm flex items-center space-x-4 animate-fade-in">
              <div className="p-3 rounded-full bg-green-500/20 text-green-600 flex-shrink-0">
                <CheckCircle2 size={24} />
              </div>
              <div className="space-y-0.5">
                <h4 className="text-base font-bold text-luxury-charcoal dark:text-white">
                  Order Confirmed & Payment Authorized
                </h4>
                <p className="text-xs text-luxury-charcoal/70 dark:text-luxury-alabaster/70 font-light leading-relaxed">
                  The admin has authorized your UPI payment. The atelier is now preparing, steaming, and UV-sanitizing your luxury outfit for dispatch.
                </p>
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* LEFT COLUMN: Visual Tracking Timeline */}
            <div className="lg:col-span-8 bg-white dark:bg-luxury-lightcharcoal rounded-2xl border border-luxury-gold/15 p-6 shadow-md space-y-8">
              <div className="flex items-center justify-between border-b border-luxury-gold/10 pb-3">
                <h2 className="text-base font-bold tracking-wider uppercase dark:text-white flex items-center gap-2">
                  <Truck size={18} className="text-luxury-gold" />
                  <span>Fulfillment & Delivery Timeline</span>
                </h2>
                <span className="text-[10px] text-luxury-charcoal/50 dark:text-luxury-alabaster/50">
                  Auto-updating
                </span>
              </div>

              {/* Timeline track */}
              <div className="relative pl-8 space-y-8">
                <div className="absolute left-3.5 top-2 bottom-2 w-0.5 bg-luxury-gold/20"></div>

                {order.timeline?.map((step, idx) => {
                  const isActive = step.status === order.status;
                  return (
                    <div key={idx} className="relative flex items-start space-x-4 group">
                      
                      {/* Circle Indicator */}
                      <div className={`absolute -left-7.5 w-7 h-7 rounded-full flex items-center justify-center border transition-all ${
                        isActive 
                          ? 'bg-luxury-gold border-luxury-gold text-white scale-110 shadow-lg' 
                          : 'bg-luxury-cream border-luxury-gold/30 text-luxury-gold'
                      }`}>
                        <CheckCircle2 size={13} fill={isActive ? "none" : "currentColor"} />
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-3">
                          <h4 className={`font-semibold text-sm ${isActive ? 'text-luxury-gold font-bold' : 'text-luxury-charcoal dark:text-white'}`}>
                            {step.label}
                          </h4>
                          <span className="text-[10px] text-luxury-charcoal/40 dark:text-luxury-alabaster/40 font-light">
                            {new Date(step.date).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs text-luxury-charcoal/60 dark:text-luxury-alabaster/60 font-light leading-relaxed">
                          {step.desc}
                        </p>
                      </div>

                    </div>
                  );
                })}
              </div>

              {/* Sizing measurements overview */}
              <div className="pt-6 border-t border-luxury-gold/10 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-light">
                <div>
                  <span className="text-[9px] uppercase font-bold text-luxury-gold block">Measurement Size</span>
                  <p className="font-semibold text-luxury-charcoal dark:text-white">{order.size || 'Standard'} Fit</p>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-luxury-gold block">Stitch Shoulders</span>
                  <p className="font-semibold text-luxury-charcoal dark:text-white">{order.sizingMeasurements?.shoulder || 16}"</p>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-luxury-gold block">Stitch Chest</span>
                  <p className="font-semibold text-luxury-charcoal dark:text-white">{order.sizingMeasurements?.chest || 38}"</p>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-luxury-gold block">Stitch Waist</span>
                  <p className="font-semibold text-luxury-charcoal dark:text-white">{order.sizingMeasurements?.waist || 32}"</p>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Outfit Details & Actions */}
            <div className="lg:col-span-4 space-y-6">
              
              {/* Order Details Brief Card */}
              <div className="bg-white dark:bg-luxury-lightcharcoal border border-luxury-gold/15 rounded-2xl p-6 shadow-sm space-y-4">
                <h3 className="text-xs font-bold tracking-wider uppercase border-b border-luxury-gold/10 pb-2 dark:text-white">
                  Outfit Summary
                </h3>
                <div className="flex items-center space-x-3.5">
                  <img src={order.productImage} alt="" className="w-14 h-18 object-cover rounded-lg bg-luxury-cream border border-luxury-gold/20" />
                  <div className="text-left min-w-0">
                    <p className="text-[9px] text-luxury-gold font-bold uppercase tracking-widest">{order.storeName || "Tussuto Atelier"}</p>
                    <h4 className="font-semibold text-sm truncate dark:text-white">{order.productTitle}</h4>
                    <p className="text-[10px] text-luxury-charcoal/50 dark:text-luxury-alabaster/50 mt-1">
                      {order.orderType === 'buy' ? 'Permanent Purchase • Owned' : `Rental: ${order.startDate} to ${order.endDate}`}
                    </p>
                    <p className="text-xs font-bold text-luxury-gold mt-1">
                      ₹{(order.grandTotal || order.rentalCost || 0).toLocaleString()}
                    </p>
                  </div>
                </div>

                {order.shippingAddress && (
                  <div className="pt-3 border-t border-luxury-gold/10 text-xs text-left space-y-1">
                    <span className="text-[9px] uppercase font-bold text-luxury-gold block">Shipping Destination</span>
                    <p className="font-semibold dark:text-white">{order.shippingAddress.name || order.customerName}</p>
                    <p className="text-luxury-charcoal/70 dark:text-luxury-alabaster/70 font-light">
                      {order.shippingAddress.street}, {order.shippingAddress.city} - {order.shippingAddress.zip}
                    </p>
                    <p className="text-luxury-charcoal/70 dark:text-luxury-alabaster/70 font-light">
                      Phone: {order.shippingAddress.phone || order.customerPhone}
                    </p>
                  </div>
                )}
              </div>

              {/* RETURN PICKUP SCHEDULER WIDGET (Rentals only) */}
              {order.orderType !== 'buy' && (order.status === "Delivered" || order.status === "Return Pending") && (
                <div className="bg-white dark:bg-luxury-lightcharcoal border border-luxury-gold/20 rounded-2xl p-6 shadow-md space-y-4">
                  <h3 className="text-sm font-bold tracking-wider uppercase border-b border-luxury-gold/10 pb-3 dark:text-white flex items-center">
                    <RefreshCw size={14} className="text-luxury-gold mr-2 animate-spin-slow" /> Schedule Return Pickup
                  </h3>
                  
                  {order.status === "Return Pending" && order.returnPickupDetails ? (
                    <div className="p-3 bg-green-500/10 border border-green-500/30 text-green-600 dark:text-green-400 rounded-md text-xs space-y-1.5">
                      <p className="font-bold flex items-center">
                        <CheckCircle2 size={12} className="mr-1.5" /> Return Courier Booked
                      </p>
                      <p className="font-light">Pickup Date: <strong className="font-semibold">{order.returnPickupDetails.date}</strong></p>
                      <p className="font-light">Time Slot: <strong className="font-semibold">{order.returnPickupDetails.time}</strong></p>
                      <p className="font-light">Courier: <strong className="font-semibold">{order.returnPickupDetails.courier}</strong></p>
                    </div>
                  ) : (
                    <form onSubmit={handleSchedulePickup} className="space-y-4 text-xs font-light text-luxury-charcoal/70 dark:text-luxury-alabaster/70">
                      <p className="leading-relaxed">
                        Choose a preferred time slot for return pickup. Our courier partner will visit your shipping address with the return validation package.
                      </p>
                      
                      <div className="space-y-1">
                        <span className="text-[9px] uppercase font-bold text-luxury-gold block">1. Pickup Date</span>
                        <input
                          type="date"
                          required
                          min={order.startDate}
                          max={order.endDate}
                          value={pickupDate}
                          onChange={(e) => setPickupDate(e.target.value)}
                          className="w-full p-2 border border-luxury-gold/20 bg-transparent dark:text-white rounded text-xs focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <span className="text-[9px] uppercase font-bold text-luxury-gold block">2. Preferred Time Window</span>
                        <select
                          value={pickupTime}
                          onChange={(e) => setPickupTime(e.target.value)}
                          className="w-full p-2 border border-luxury-gold/20 bg-transparent dark:text-white rounded text-xs focus:outline-none"
                        >
                          <option value="10:00 AM - 01:00 PM">10:00 AM - 01:00 PM</option>
                          <option value="01:00 PM - 04:00 PM">01:00 PM - 04:00 PM</option>
                          <option value="04:00 PM - 07:00 PM">04:00 PM - 07:00 PM</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <span className="text-[9px] uppercase font-bold text-luxury-gold block">3. Courier Partner</span>
                        <select
                          value={courier}
                          onChange={(e) => setCourier(e.target.value)}
                          className="w-full p-2 border border-luxury-gold/20 bg-transparent dark:text-white rounded text-xs focus:outline-none"
                        >
                          <option value="Delhivery Express">Delhivery Express</option>
                          <option value="Blue Dart Prime">Blue Dart Prime</option>
                          <option value="Shadowfax Logistics">Shadowfax Logistics</option>
                        </select>
                      </div>

                      <button
                        type="submit"
                        className="w-full py-3 bg-luxury-gold text-white hover:bg-luxury-bronze transition-colors text-center text-xs font-bold uppercase tracking-widest rounded cursor-pointer"
                      >
                        Schedule Pickup
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* Refund Deposit Reminder Card (Rentals only) */}
              {order.orderType !== 'buy' && (
                <div className="p-4 bg-luxury-gold/5 border border-luxury-gold/20 rounded-2xl space-y-1.5 text-xs text-left">
                  <span className="font-semibold text-luxury-gold flex items-center">
                    <ShieldCheck size={14} className="mr-1.5" /> Refund Deposit Notice
                  </span>
                  <p className="text-[11px] text-luxury-charcoal/60 dark:text-luxury-alabaster/60 font-light leading-relaxed">
                    Once courier receives the item and boutique verifies the sanitization checks (SLA within 24 hours of receipt), the deposit of <strong>₹{(order.securityDeposit || 0).toLocaleString()}</strong> is automatically refunded to your original payment account.
                  </p>
                </div>
              )}

            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default Tracking;
