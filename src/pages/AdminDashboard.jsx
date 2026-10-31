import React, { useState, useEffect } from 'react';
import { 
  BarChart as ReBarChart, Bar, AreaChart as ReAreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer 
} from 'recharts';
import { 
  ShieldCheck, ShieldAlert, Award, RefreshCw, BarChart, Users, ShoppingBag, Shield,
  Package, Trash2, Eye, EyeOff, ClipboardList, CheckCircle, Clock, AlertCircle, Bell, Check, X, QrCode
} from 'lucide-react';
import dbService from '../services/db';
import { getAllUsers } from '../services/userProfile';
import SeoHelper from '../components/SeoHelper';

const ORDER_STATUSES = [
  'Processing', 'Confirmed', 'Out for Delivery', 'Delivered', 'Return Pending', 'Cleaning', 'Available Again', 'Cancelled'
];

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('bookings'); // 'bookings' | 'notifications' | 'boutiques' | 'disputes' | 'customers' | 'analytics'
  const [boutiques, setBoutiques] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [listings, setListings] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [previewScreenshotUrl, setPreviewScreenshotUrl] = useState(null);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  
  // Resolution inputs
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [activeDisputeId, setActiveDisputeId] = useState('');
  const [adminSuccess, setAdminSuccess] = useState('');

  // Listings search
  const [listingSearch, setListingSearch] = useState('');
  // Bookings search
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('All');

  const loadAdminData = async () => {
    const bouts = await dbService.getBoutiques();
    setBoutiques(bouts);

    const disps = await dbService.getDisputes();
    setDisputes(disps);

    const ords = await dbService.getOrders();
    setBookings(ords);

    const prods = await dbService.getProducts();
    setListings(prods);

    const notifs = await dbService.getAdminNotifications();
    setNotifications(notifs);

    setLoadingCustomers(true);
    const usersList = await getAllUsers();
    setCustomers(usersList);
    setLoadingCustomers(false);
  };

  useEffect(() => {
    loadAdminData();

    // Listen for real-time customer order & payment events
    const handleLiveEvent = () => loadAdminData();
    window.addEventListener('tussuto_admin_notification', handleLiveEvent);
    return () => window.removeEventListener('tussuto_admin_notification', handleLiveEvent);
  }, [activeTab]);

  const handleApproveBoutique = async (id) => {
    const success = await dbService.updateBoutique(id, { verified: true });
    if (success) loadAdminData();
  };

  const handleAuthorizePayment = async (orderId) => {
    // Instant optimistic state update so pending card disappears immediately
    setBookings(prev => prev.map(b => b.id === orderId ? { ...b, status: 'Confirmed', paymentStatus: 'Verified' } : b));
    setNotifications(prev => prev.map(n => (n.orderIds && n.orderIds.includes(orderId)) ? { ...n, read: true } : n));

    const success = await dbService.updateOrder(orderId, {
      status: 'Confirmed',
      paymentStatus: 'Verified'
    });

    // Mark related admin notifications read in persistent storage
    try {
      const allNotifs = await dbService.getAdminNotifications();
      for (const n of allNotifs) {
        if (n.orderIds && n.orderIds.includes(orderId) && !n.read) {
          await dbService.markAdminNotificationRead(n.id);
        }
      }
    } catch (_) {}

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('tussuto_order_updated', { detail: { id: orderId, status: 'Confirmed' } }));
    }

    if (success) {
      setAdminSuccess(`✅ Order ${orderId} payment authorized! Customer status has updated to "Order Confirmed".`);
      loadAdminData();
    }
  };

  const handleDeleteOrder = async (orderId) => {
    if (!window.confirm(`Permanently delete order ${orderId} from the platform?`)) return;
    setBookings(prev => prev.filter(b => b.id !== orderId));
    setNotifications(prev => prev.filter(n => !n.orderIds || !n.orderIds.includes(orderId)));
    await dbService.deleteOrder(orderId);
    setAdminSuccess(`🗑️ Order ${orderId} deleted successfully.`);
    loadAdminData();
  };

  const handleClearAllOrders = async () => {
    if (!window.confirm("Are you sure you want to completely clear ALL orders from the platform? This cannot be undone.")) return;
    setBookings([]);
    setNotifications([]);
    await dbService.clearAllOrders();
    setAdminSuccess("🗑️ All platform orders cleared.");
    loadAdminData();
  };

  const handleRejectPayment = async (orderId) => {
    const reason = window.prompt("Reason for payment rejection (optional):", "Screenshot invalid or amount mismatch");
    if (reason !== null) {
      setBookings(prev => prev.map(b => b.id === orderId ? { ...b, status: 'Cancelled', paymentStatus: 'Rejected' } : b));
      const success = await dbService.updateOrder(orderId, {
        status: 'Cancelled',
        paymentStatus: 'Rejected',
        cancellationReason: reason
      });
      if (success) {
        setAdminSuccess(`⛔ Order ${orderId} marked as Cancelled/Rejected.`);
        loadAdminData();
      }
    }
  };

  const handleResolveDispute = async (id, decision) => {
    if (!resolutionNotes) {
      alert("Please enter resolution notes before closing a dispute.");
      return;
    }
    const notes = `Admin Decision: ${decision}. Notes: ${resolutionNotes}`;
    const success = await dbService.resolveDispute(id, "Resolved", notes);
    if (success) {
      setAdminSuccess('✅ Dispute claim resolved successfully. Settlement issued.');
      setResolutionNotes('');
      setActiveDisputeId('');
      loadAdminData();
    }
  };

  const handleToggleListing = async (listing) => {
    const newStatus = listing.active === false ? true : false;
    const success = await dbService.updateProduct(listing.id, { active: newStatus });
    if (success) {
      setAdminSuccess(`${newStatus ? '✅ Listing activated' : '⛔ Listing deactivated'}: ${listing.name || listing.title}`);
      loadAdminData();
    }
  };

  const handleOverrideOrderStatus = async (orderId, newStatus) => {
    const success = await dbService.updateOrder(orderId, { status: newStatus });
    if (success) {
      setAdminSuccess(`✅ Order ${orderId} status overridden to "${newStatus}".`);
      loadAdminData();
    }
  };

  const handleDeleteUser = async (user) => {
    if (!window.confirm(`Are you sure you want to completely remove ${user.displayName || user.email} from the platform?`)) return;
    
    try {
      // Direct Soft-Delete bypassing Vercel Serverless functions
      await dbService.deleteUserCompletely(user.uid, user.role, user.boutiqueId);
      setAdminSuccess(`✅ ${user.role === 'store' ? 'Boutique' : 'User'} ${user.displayName || 'successfully'} removed from platform.`);
      loadAdminData();
    } catch (err) {
      console.error("Deletion error:", err);
      alert("Failed to remove user from database.");
    }
  };

  // KPIs — derived entirely from real data, no fabricated additions
  const platformGrv = bookings.reduce((acc, b) => acc + (b.grandTotal || b.rentalCost || 0), 0);
  const activeDisputesCount = disputes.filter(d => d.status === 'Open').length;
  const pendingOrders = bookings.filter(b => b.status === 'Processing' || b.paymentStatus === 'Pending Verification');
  const pendingOrdersCount = pendingOrders.length;
  const unreadNotifsCount = notifications.filter(n => !n.read).length;
  const totalRegisteredBoutiques = boutiques.length;

  // Analytics: derive category breakdown from actual bookings
  const categoryCountMap = bookings.reduce((acc, b) => {
    const cat = b.productCategory || 'Other';
    acc[cat] = (acc[cat] || 0) + 1;
    return acc;
  }, {});
  const bookingsByCategory = Object.entries(categoryCountMap)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // Revenue by month from actual booking data
  const revenueByMonth = bookings.reduce((acc, b) => {
    if (!b.createdAt) return acc;
    const month = new Date(b.createdAt).toLocaleString('default', { month: 'short' });
    acc[month] = (acc[month] || 0) + (b.grandTotal || b.rentalCost || 0);
    return acc;
  }, {});
  const platformGrvData = Object.entries(revenueByMonth).map(([name, grv]) => ({ name, grv }));

  // Filtered listings
  const filteredListings = listings.filter(l => {
    const q = listingSearch.toLowerCase();
    return !q || (l.name || l.title || '').toLowerCase().includes(q);
  });

  // Filtered bookings
  const filteredBookings = bookings.filter(b => {
    const q = bookingSearch.toLowerCase();
    const matchSearch = !q || (b.id || '').toLowerCase().includes(q) || (b.productTitle || '').toLowerCase().includes(q) || (b.customerName || '').toLowerCase().includes(q);
    const matchStatus = bookingStatusFilter === 'All' || b.status === bookingStatusFilter;
    return matchSearch && matchStatus;
  });

  const TABS = [
    { id: 'bookings', label: 'Orders & Payments', badge: pendingOrdersCount > 0 ? `${pendingOrdersCount} Pending` : undefined, icon: ClipboardList },
    { id: 'notifications', label: 'Payment Messages', badge: unreadNotifsCount > 0 ? unreadNotifsCount : undefined, icon: Bell },
    { id: 'boutiques', label: 'Boutique Onboarding', badge: boutiques.filter(b => !b.verified).length || undefined, icon: Award },
    { id: 'disputes', label: 'Dispute Claims', badge: disputes.filter(d => d.status === 'Open').length || undefined, icon: ShieldAlert },
    { id: 'customers', label: 'Users', badge: undefined, icon: Users },
    { id: 'analytics', label: 'Analytics', badge: undefined, icon: BarChart },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 text-left animate-fade-in">
      
      <SeoHelper title="Admin Command Center | Tussuto Platform" description="Oversee disputes, onboard partner boutiques, and audit gross marketplace bookings." noindex={true} />

      {/* Header */}
      <div className="border-b border-luxury-gold/20 pb-6 mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-luxury-charcoal dark:text-white font-playfair">Admin Command Center</h1>
          <p className="text-sm font-light text-luxury-charcoal/50 dark:text-luxury-alabaster/50 mt-1">Platform Moderator · Full access mode</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={loadAdminData}
            className="p-2 border border-luxury-gold/25 rounded-lg text-luxury-gold hover:bg-luxury-gold/10 transition-colors"
            title="Refresh data"
          >
            <RefreshCw size={16} />
          </button>
          <div className="bg-red-600 text-white border border-red-500 px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-widest flex items-center">
            <Shield size={14} className="mr-1.5 animate-pulse" /> Security Master Mode
          </div>
        </div>
      </div>

      {/* KPI Metrics */}
      {/* KPI Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8 text-xs">
        
        <div className="p-5 bg-white dark:bg-luxury-lightcharcoal border border-luxury-gold/15 rounded-xl flex items-center justify-between shadow-sm">
          <div>
            <span className="text-[10px] uppercase font-bold text-luxury-gold block">Platform GRV</span>
            <span className="text-xl font-bold dark:text-white mt-1 block">₹{platformGrv.toLocaleString()}</span>
          </div>
          <div className="p-3 bg-luxury-gold/10 text-luxury-gold rounded-lg">
            <BarChart size={20} />
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-luxury-lightcharcoal border border-luxury-gold/15 rounded-xl flex items-center justify-between shadow-sm">
          <div>
            <span className="text-[10px] uppercase font-bold text-luxury-gold block">Total Orders</span>
            <span className="text-xl font-bold dark:text-white mt-1 block">
              {bookings.length > 0 ? bookings.length : '—'}
            </span>
          </div>
          <div className="p-3 bg-luxury-gold/10 text-luxury-gold rounded-lg">
            <ShoppingBag size={20} />
          </div>
        </div>

        {/* PENDING UPI VERIFICATIONS KPI */}
        <div 
          onClick={() => { setActiveTab('bookings'); setBookingStatusFilter('Processing'); }}
          className={`p-5 rounded-xl border flex items-center justify-between shadow-sm cursor-pointer transition-all ${
            pendingOrdersCount > 0 
              ? 'bg-amber-500/10 border-amber-500/40 hover:bg-amber-500/15' 
              : 'bg-white dark:bg-luxury-lightcharcoal border-luxury-gold/15'
          }`}
          title="Click to view pending orders"
        >
          <div>
            <span className="text-[10px] uppercase font-bold text-luxury-gold block">Pending UPI Verifications</span>
            <span className={`text-xl font-bold mt-1 block ${pendingOrdersCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'dark:text-white'}`}>
              {pendingOrdersCount}
            </span>
          </div>
          <div className={`p-3 rounded-lg ${pendingOrdersCount > 0 ? 'bg-amber-500/20 text-amber-600' : 'bg-luxury-gold/10 text-luxury-gold'}`}>
            <Clock size={20} className={pendingOrdersCount > 0 ? 'animate-pulse' : ''} />
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-luxury-lightcharcoal border border-luxury-gold/15 rounded-xl flex items-center justify-between shadow-sm">
          <div>
            <span className="text-[10px] uppercase font-bold text-luxury-gold block">Boutiques</span>
            <span className="text-xl font-bold dark:text-white mt-1 block">
              {totalRegisteredBoutiques > 0 ? totalRegisteredBoutiques : '—'}
            </span>
          </div>
          <div className="p-3 bg-luxury-gold/10 text-luxury-gold rounded-lg">
            <Users size={20} />
          </div>
        </div>

        <div className="p-5 bg-white dark:bg-luxury-lightcharcoal border border-luxury-gold/15 rounded-xl flex items-center justify-between shadow-sm">
          <div>
            <span className="text-[10px] uppercase font-bold text-luxury-gold block">Open Disputes</span>
            <span className="text-xl font-bold text-red-500 mt-1 block">{activeDisputesCount}</span>
          </div>
          <div className="p-3 bg-red-500/10 text-red-500 rounded-lg">
            <ShieldAlert size={20} />
          </div>
        </div>

      </div>

      {/* PENDING VERIFICATION ACTION BANNER */}
      {pendingOrdersCount > 0 && (
        <div className="mb-8 p-5 bg-amber-500/10 border-2 border-amber-500/40 rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm animate-fade-in">
          <div className="flex items-center space-x-3.5">
            <div className="w-10 h-10 rounded-full bg-amber-500/20 text-amber-600 flex items-center justify-center flex-shrink-0 animate-pulse">
              <Clock size={22} />
            </div>
            <div>
              <h4 className="text-sm font-bold text-luxury-charcoal dark:text-white flex items-center">
                <span>{pendingOrdersCount} Order{pendingOrdersCount > 1 ? 's' : ''} Awaiting Payment Authorization</span>
                <span className="ml-2 text-[10px] bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold px-2 py-0.5 rounded-full uppercase">
                  Action Required
                </span>
              </h4>
              <p className="text-xs text-luxury-charcoal/70 dark:text-luxury-alabaster/70 mt-0.5 font-light">
                Customer payment screenshots via UPI QR have been submitted. Authorize the payments below to confirm the orders.
              </p>
            </div>
          </div>
          <button
            onClick={() => { setActiveTab('bookings'); setBookingStatusFilter('Processing'); }}
            className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold uppercase tracking-wider rounded-lg shadow-md transition-all cursor-pointer flex-shrink-0"
          >
            Review & Authorize Orders →
          </button>
        </div>
      )}

      {/* Global success banner */}
      {adminSuccess && (
        <div className="mb-6 p-3 bg-green-500/10 border border-green-500/30 text-green-600 rounded text-xs font-semibold flex items-center space-x-2">
          <CheckCircle size={14} />
          <span>{adminSuccess}</span>
          <button onClick={() => setAdminSuccess('')} className="ml-auto text-green-400 hover:text-green-600">✕</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Navigation Tabs */}
        <div className="lg:col-span-3 space-y-2 bg-white dark:bg-luxury-lightcharcoal rounded-xl border border-luxury-gold/15 p-4 shadow-sm">
          <p className="text-[9px] uppercase font-bold text-luxury-gold/60 tracking-widest px-2 pb-1">Admin Sections</p>
          {TABS.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                id={`admin-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full py-2.5 px-4 text-xs font-bold uppercase tracking-wider text-left rounded-lg flex items-center justify-between transition-all ${
                  activeTab === tab.id
                    ? 'bg-luxury-gold text-white'
                    : 'text-luxury-charcoal/65 hover:bg-luxury-cream dark:text-luxury-alabaster/65 dark:hover:bg-luxury-charcoal'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Icon size={12} />
                  {tab.label}
                </span>
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className={`text-[9px] px-2 py-0.5 rounded-full ${activeTab === tab.id ? 'bg-white text-luxury-gold' : 'bg-luxury-gold/15 text-luxury-gold'}`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Content Panel */}
        <div className="lg:col-span-9">

          {/* ── TAB 1: BOUTIQUE ONBOARDING ── */}
          {activeTab === 'boutiques' && (
            <div className="space-y-6">
              <h2 className="text-lg font-bold tracking-wider uppercase border-b border-luxury-gold/10 pb-3 dark:text-white">
                Boutique Verification Queue
              </h2>
              <div className="space-y-4">
                {boutiques.length === 0 && (
                  <div className="bg-white dark:bg-luxury-lightcharcoal border border-luxury-gold/15 rounded-xl p-12 text-center text-xs text-luxury-charcoal/50">
                    No boutiques registered yet.
                  </div>
                )}
                {boutiques.map(boutique => (
                  <div key={boutique.id} className="p-5 border border-luxury-gold/15 bg-white dark:bg-luxury-lightcharcoal rounded-xl text-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-sm">
                    <div className="flex items-center space-x-4">
                      <img src={boutique.logo} alt="" className="w-12 h-12 rounded-full object-cover border border-luxury-gold bg-white flex-shrink-0" />
                      <div className="text-left space-y-1">
                        <h4 className="font-bold text-sm dark:text-white">{boutique.name}</h4>
                        <p className="text-[10px] text-luxury-gold font-bold uppercase tracking-widest">{boutique.location} · Joined: {boutique.joinedDate}</p>
                        <p className="text-xs text-luxury-charcoal/60 dark:text-luxury-alabaster/60 font-light line-clamp-2">{boutique.description}</p>
                      </div>
                    </div>
                    <div className="flex-shrink-0 flex items-center space-x-3">
                      {boutique.verified ? (
                        <span className="inline-flex items-center px-3 py-1 bg-green-500/10 text-green-600 rounded-full font-semibold uppercase tracking-wider text-[9px] border border-green-500/20">
                          <ShieldCheck size={12} className="mr-1" /> Approved
                        </span>
                      ) : (
                        <button
                          onClick={() => handleApproveBoutique(boutique.id)}
                          className="px-4 py-2 bg-luxury-gold text-white hover:bg-luxury-bronze rounded text-[10px] font-bold uppercase tracking-widest transition-all"
                        >
                          Approve Store
                        </button>
                      )}
                      <button
                        onClick={() => handleDeleteUser({ uid: boutique.ownerId, role: 'store', boutiqueId: boutique.id, displayName: boutique.name })}
                        className="text-luxury-charcoal/40 hover:text-red-500 transition-colors p-2"
                        title="Delete Store"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── TAB 2: DISPUTE CLAIMS ── */}
          {activeTab === 'disputes' && (
            <div className="space-y-6">
              <h2 className="text-lg font-bold tracking-wider uppercase border-b border-luxury-gold/10 pb-3 dark:text-white">
                Platform Dispute & Claims Desk
              </h2>
              {disputes.length === 0 ? (
                <div className="bg-white dark:bg-luxury-lightcharcoal border border-luxury-gold/15 rounded-xl p-12 text-center text-xs text-luxury-charcoal/50">
                  Zero active platform dispute cases currently open. All security deposits verified and refunded.
                </div>
              ) : (
                <div className="space-y-4">
                  {disputes.map(disp => (
                    <div key={disp.id} className="p-5 border border-luxury-gold/15 bg-white dark:bg-luxury-lightcharcoal rounded-xl text-xs space-y-4 shadow-sm text-left">
                      <div className="flex justify-between items-start border-b border-luxury-gold/5 pb-2">
                        <div>
                          <strong className="font-bold text-sm dark:text-white">{disp.productTitle}</strong>
                          <p className="text-[9px] text-luxury-gold uppercase font-bold tracking-widest mt-0.5">Order Ref: {disp.bookingId} · Boutique: {disp.storeName} · Client: {disp.userName}</p>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase ${
                          disp.status === 'Open' ? 'bg-yellow-500/15 text-yellow-600' : 'bg-green-500/15 text-green-600'
                        }`}>
                          {disp.status}
                        </span>
                      </div>
                      <div className="space-y-1 bg-luxury-cream/15 p-3.5 rounded border border-luxury-gold/10 leading-relaxed font-light">
                        <p className="font-semibold text-luxury-gold text-[10px]">Nature of Claim:</p>
                        <p>{disp.reason} - {disp.description}</p>
                        {disp.damageFeeRequested && <p className="font-bold text-red-500 mt-2">Boutique Penalty Request: ₹{disp.damageFeeRequested.toLocaleString()}</p>}
                      </div>
                      {disp.status === 'Open' ? (
                        <div className="space-y-3 pt-3 border-t border-luxury-gold/5">
                          {activeDisputeId === disp.id ? (
                            <div className="space-y-3">
                              <span className="text-[9px] uppercase font-bold text-luxury-gold block">Log Settlement Verdict</span>
                              <textarea
                                rows="3"
                                value={resolutionNotes}
                                onChange={(e) => setResolutionNotes(e.target.value)}
                                placeholder="Explain resolution verdict (e.g. Approve penalty ₹1000, refund rest ₹4000 to customer...)"
                                className="w-full p-2 bg-transparent border border-luxury-gold/20 dark:text-white rounded text-xs"
                              />
                              <div className="flex space-x-2 flex-wrap gap-y-2">
                                <button onClick={() => handleResolveDispute(disp.id, "Penalty Approved")} className="px-4 py-2 bg-red-600 text-white rounded font-bold uppercase tracking-widest text-[9px]">
                                  Approve Boutique Claim
                                </button>
                                <button onClick={() => handleResolveDispute(disp.id, "Refund Client")} className="px-4 py-2 bg-green-600 text-white rounded font-bold uppercase tracking-widest text-[9px]">
                                  Refund Client In Full
                                </button>
                                <button onClick={() => setActiveDisputeId('')} className="px-4 py-2 border border-luxury-gold/30 text-luxury-gold rounded font-bold uppercase tracking-widest text-[9px]">
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              onClick={() => { setActiveDisputeId(disp.id); setResolutionNotes(''); }}
                              className="px-4 py-2 bg-luxury-charcoal text-white hover:bg-luxury-gold rounded font-bold uppercase tracking-widest text-[9px]"
                            >
                              Issue Verdict / Resolve Claim
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="p-3 bg-green-500/10 border border-green-500/30 text-green-600 rounded leading-relaxed">
                          <p className="font-bold text-[9px] uppercase">Case Settled & Closed</p>
                          <p className="font-light mt-0.5">{disp.resolutionNotes}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}



          {/* ── TAB 4: MASTER BOOKINGS & PAYMENTS MANAGER ── */}
          {activeTab === 'bookings' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-luxury-gold/10 pb-3">
                <div>
                  <h2 className="text-lg font-bold tracking-wider uppercase dark:text-white">Master Bookings & Payments</h2>
                  <p className="text-xs text-luxury-charcoal/50 dark:text-luxury-alabaster/50 mt-0.5">
                    Authorize UPI payments, verify proof screenshots, and manage fulfillment
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[10px]">
                  <span className="text-luxury-charcoal/50 dark:text-luxury-alabaster/50 flex items-center gap-1">
                    <ClipboardList size={12} />
                    <span>{bookings.length} total orders</span>
                  </span>
                  {bookings.length > 0 && (
                    <button
                      onClick={handleClearAllOrders}
                      className="px-2.5 py-1 text-red-500 hover:text-white hover:bg-red-500 border border-red-500/30 rounded font-bold uppercase tracking-wider flex items-center space-x-1 transition-all cursor-pointer"
                      title="Delete all orders completely"
                    >
                      <Trash2 size={11} />
                      <span>Clear All Orders</span>
                    </button>
                  )}
                </div>
              </div>

              {/* URGENT: PENDING AUTHORIZATION ORDERS ACCORDION */}
              {pendingOrders.length > 0 && (bookingStatusFilter === 'All' || bookingStatusFilter === 'Processing') && (
                <div className="space-y-3 p-4 bg-amber-500/10 border-2 border-amber-500/30 rounded-xl">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-700 dark:text-amber-300 uppercase tracking-widest flex items-center gap-2">
                      <Clock size={16} className="animate-pulse" />
                      <span>{pendingOrders.length} Order{pendingOrders.length > 1 ? 's' : ''} Awaiting Payment Authorization</span>
                    </span>
                    <span className="text-[10px] font-semibold text-amber-600 bg-amber-500/20 px-2 py-0.5 rounded">
                      Action Required
                    </span>
                  </div>

                  <div className="space-y-3 pt-2">
                    {pendingOrders.map(order => (
                      <div key={order.id} className="p-4 bg-white dark:bg-luxury-lightcharcoal rounded-lg border border-luxury-gold/25 text-xs space-y-3 shadow-sm">
                        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[10px] bg-luxury-gold/20 text-luxury-bronze px-2 py-0.5 rounded font-bold">
                                {order.id}
                              </span>
                              <span className="font-bold dark:text-white text-sm">{order.productTitle || 'Designer Outfit'}</span>
                              <span className="text-[9px] bg-luxury-cream text-luxury-charcoal px-2 py-0.5 rounded uppercase font-semibold">
                                {order.orderType === 'buy' ? 'Outright Purchase' : 'Rental'}
                              </span>
                            </div>
                            <p className="text-[10px] text-luxury-charcoal/50 dark:text-luxury-alabaster/50 mt-1">
                              Customer: <strong className="text-luxury-charcoal dark:text-white">{order.customerName}</strong> ({order.customerPhone}) · {order.shippingAddress?.city} ({order.shippingAddress?.zip})
                            </p>
                          </div>

                          <div className="text-right">
                            <span className="text-[9px] uppercase font-bold text-luxury-gold block">Amount Due</span>
                            <span className="text-base font-extrabold text-luxury-charcoal dark:text-white">
                              ₹{(order.grandTotal || order.rentalCost || 0).toLocaleString()}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-luxury-gold/10 text-[11px]">
                          <div>
                            <span className="text-[9px] uppercase font-bold text-luxury-gold block">Delivery Details</span>
                            <p className="text-luxury-charcoal/70 dark:text-luxury-alabaster/70">{order.customerEmail}</p>
                            <p className="text-luxury-charcoal/70 dark:text-luxury-alabaster/70">{order.shippingAddress?.street}</p>
                          </div>

                          <div>
                            <span className="text-[9px] uppercase font-bold text-luxury-gold block">UPI Transaction</span>
                            <p className="text-luxury-charcoal/70 dark:text-luxury-alabaster/70 font-mono">
                              UTR: <strong>{order.utrNumber || 'N/A'}</strong>
                            </p>
                            <p className="text-luxury-charcoal/50 dark:text-luxury-alabaster/50 text-[10px]">
                              Submitted: {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>

                          <div>
                            <span className="text-[9px] uppercase font-bold text-luxury-gold block mb-1">Payment Proof</span>
                            {order.paymentProofUrl ? (
                              <div className="flex items-center space-x-2">
                                <img 
                                  src={order.paymentProofUrl} 
                                  alt="Payment Proof" 
                                  className="w-14 h-14 object-cover rounded border border-luxury-gold/40 cursor-pointer shadow hover:opacity-90"
                                  onClick={() => setPreviewScreenshotUrl(order.paymentProofUrl)}
                                />
                                <button
                                  type="button"
                                  onClick={() => setPreviewScreenshotUrl(order.paymentProofUrl)}
                                  className="text-[10px] font-bold text-luxury-gold hover:underline flex items-center gap-1 cursor-pointer"
                                >
                                  <Eye size={12} /> Inspect
                                </button>
                              </div>
                            ) : (
                              <span className="text-red-500 text-[10px]">No screenshot attached</span>
                            )}
                          </div>
                        </div>

                        {/* Authorization Actions */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-luxury-gold/15">
                          <button
                            onClick={() => handleDeleteOrder(order.id)}
                            className="px-2.5 py-1.5 text-luxury-charcoal/40 hover:text-red-500 hover:bg-red-500/10 rounded text-xs font-semibold flex items-center space-x-1 transition-colors cursor-pointer"
                            title="Delete order"
                          >
                            <Trash2 size={12} />
                            <span>Delete Order</span>
                          </button>

                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleRejectPayment(order.id)}
                              className="px-3 py-1.5 border border-red-500 text-red-500 hover:bg-red-500/10 font-bold rounded text-xs flex items-center space-x-1 cursor-pointer"
                            >
                              <X size={12} />
                              <span>Reject</span>
                            </button>

                            <button
                              onClick={() => handleAuthorizePayment(order.id)}
                              className="px-4 py-1.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded text-xs flex items-center space-x-1.5 shadow transition-all cursor-pointer"
                            >
                              <CheckCircle size={14} />
                              <span>Authorize Payment & Confirm Order</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Filters */}
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  placeholder="Search by order ID, customer, or outfit..."
                  value={bookingSearch}
                  onChange={(e) => setBookingSearch(e.target.value)}
                  className="flex-1 px-4 py-2.5 border border-luxury-gold/25 bg-transparent dark:text-white rounded text-xs focus:outline-none focus:border-luxury-gold"
                />
                <select
                  value={bookingStatusFilter}
                  onChange={(e) => setBookingStatusFilter(e.target.value)}
                  className="px-3 py-2.5 border border-luxury-gold/25 bg-white dark:bg-luxury-lightcharcoal dark:text-white rounded text-xs focus:outline-none focus:border-luxury-gold"
                >
                  <option value="All">All Statuses</option>
                  {ORDER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              {bookings.length === 0 ? (
                <div className="bg-white dark:bg-luxury-lightcharcoal border border-luxury-gold/15 rounded-xl p-12 text-center text-xs text-luxury-charcoal/50">
                  No bookings on the platform yet. They will appear once customers checkout.
                </div>
              ) : filteredBookings.length === 0 ? (
                <div className="bg-white dark:bg-luxury-lightcharcoal border border-luxury-gold/15 rounded-xl p-10 text-center text-xs text-luxury-charcoal/50">
                  No bookings match your filters.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredBookings.map(booking => (
                    <div key={booking.id} className="p-5 border border-luxury-gold/15 bg-white dark:bg-luxury-lightcharcoal rounded-xl text-xs space-y-3 shadow-sm">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="font-bold dark:text-white text-sm">{booking.productTitle || 'Outfit Booking'}</p>
                            <span className="text-[9px] bg-luxury-gold/20 text-luxury-bronze px-2 py-0.5 rounded font-semibold uppercase">
                              {booking.orderType === 'buy' ? 'Buy' : 'Rent'}
                            </span>
                          </div>
                          <p className="text-[9px] text-luxury-gold uppercase font-semibold tracking-wider mt-0.5">
                            ID: {booking.id} · ₹{(booking.grandTotal || booking.rentalCost || 0).toLocaleString()} · {booking.startDate ? `${booking.startDate} → ${booking.endDate}` : 'Permanent Purchase'}
                          </p>
                          <p className="text-[10px] text-luxury-charcoal/60 dark:text-luxury-alabaster/60 mt-0.5">
                            Customer: {booking.customerName || booking.userName || 'Customer'} ({booking.customerPhone || 'N/A'}) · {booking.shippingAddress?.city || 'Mathura/Agra'}
                          </p>
                        </div>
                        
                        <div className="flex items-center gap-2">
                          <span className={`px-3 py-1 rounded-full text-[9px] font-bold uppercase flex-shrink-0 ${
                            booking.status === 'Confirmed' ? 'bg-green-500/15 text-green-600' :
                            booking.status === 'Processing' ? 'bg-amber-500/20 text-amber-600 font-extrabold' :
                            booking.status === 'Delivered' ? 'bg-blue-500/15 text-blue-600' :
                            booking.status === 'Cancelled' ? 'bg-red-500/15 text-red-600' :
                            booking.status === 'Available Again' ? 'bg-emerald-500/15 text-emerald-600' :
                            'bg-amber-500/15 text-amber-600'
                          }`}>
                            {booking.status === 'Processing' ? '⏳ Needs Verification' : booking.status}
                          </span>
                        </div>
                      </div>

                      {/* Payment proof thumbnail row if available */}
                      {booking.paymentProofUrl && (
                        <div className="flex items-center space-x-3 bg-luxury-cream/20 dark:bg-luxury-charcoal/50 p-2.5 rounded-lg border border-luxury-gold/15">
                          <img 
                            src={booking.paymentProofUrl} 
                            alt="Proof" 
                            className="w-10 h-10 object-cover rounded border border-luxury-gold/30 cursor-pointer"
                            onClick={() => setPreviewScreenshotUrl(booking.paymentProofUrl)}
                          />
                          <div className="flex-1">
                            <span className="text-[9px] font-bold uppercase text-luxury-gold block">UPI Proof Submitted</span>
                            <span className="text-[10px] text-luxury-charcoal/70 dark:text-luxury-alabaster/70 font-mono">
                              UTR: {booking.utrNumber || 'N/A'}
                            </span>
                          </div>
                          <button
                            onClick={() => setPreviewScreenshotUrl(booking.paymentProofUrl)}
                            className="text-[10px] font-bold text-luxury-gold hover:underline cursor-pointer"
                          >
                            View Proof
                          </button>
                        </div>
                      )}

                      {/* If Processing: Quick Authorize button right here */}
                      {booking.status === 'Processing' && (
                        <div className="flex justify-end gap-2 pt-2 border-t border-luxury-gold/10">
                          <button
                            onClick={() => handleRejectPayment(booking.id)}
                            className="px-3 py-1 border border-red-500 text-red-500 rounded text-[10px] font-bold uppercase cursor-pointer"
                          >
                            Reject
                          </button>
                          <button
                            onClick={() => handleAuthorizePayment(booking.id)}
                            className="px-4 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded text-[10px] font-bold uppercase tracking-wider flex items-center space-x-1 cursor-pointer"
                          >
                            <CheckCircle size={12} />
                            <span>Authorize Payment & Confirm Order</span>
                          </button>
                        </div>
                      )}

                      {/* Admin Status Override & Delete */}
                      <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-luxury-gold/10">
                        <div className="flex flex-wrap gap-1.5 items-center">
                          <span className="text-[9px] uppercase font-bold text-luxury-gold mr-1">Override Status →</span>
                          {ORDER_STATUSES.filter(s => s !== booking.status).map(s => (
                            <button
                              key={s}
                              onClick={() => handleOverrideOrderStatus(booking.id, s)}
                              className="px-2 py-1 bg-luxury-charcoal/10 dark:bg-luxury-alabaster/10 hover:bg-luxury-gold hover:text-white text-luxury-charcoal dark:text-luxury-alabaster rounded text-[8px] font-bold uppercase tracking-wider transition-colors cursor-pointer"
                            >
                              {s}
                            </button>
                          ))}
                        </div>

                        <button
                          onClick={() => handleDeleteOrder(booking.id)}
                          className="px-2.5 py-1 text-red-500 hover:bg-red-500/10 rounded text-[9px] font-bold uppercase tracking-wider flex items-center space-x-1 transition-colors cursor-pointer"
                          title="Permanently remove order"
                        >
                          <Trash2 size={11} />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── TAB: CUSTOMER PAYMENT NOTIFICATIONS & MESSAGES ── */}
          {activeTab === 'notifications' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-luxury-gold/10 pb-3">
                <div>
                  <h2 className="text-lg font-bold tracking-wider uppercase dark:text-white flex items-center">
                    <Bell className="text-luxury-gold mr-2" size={20} />
                    <span>Customer Payment Notifications</span>
                  </h2>
                  <p className="text-xs text-luxury-charcoal/50 dark:text-luxury-alabaster/50 mt-0.5">
                    Live notifications sent to store when customers complete payment proof submission
                  </p>
                </div>
                <span className="text-xs font-semibold px-3 py-1 bg-luxury-gold/15 text-luxury-gold rounded-full">
                  {notifications.length} Total Messages
                </span>
              </div>

              {notifications.length === 0 ? (
                <div className="bg-white dark:bg-luxury-lightcharcoal border border-dashed border-luxury-gold/20 rounded-xl p-16 text-center space-y-3">
                  <Bell size={32} className="mx-auto text-luxury-gold/30" />
                  <p className="text-sm font-semibold dark:text-white">No incoming payment messages</p>
                  <p className="text-xs text-luxury-charcoal/40 dark:text-luxury-alabaster/40">
                    When customers submit payment proof via UPI QR, order details and screenshots will appear here immediately.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {notifications.map(notif => (
                    <div 
                      key={notif.id}
                      className={`p-5 rounded-xl border text-xs space-y-3 transition-all ${
                        !notif.read 
                          ? 'bg-luxury-cream/15 dark:bg-luxury-lightcharcoal/90 border-luxury-gold shadow-md' 
                          : 'bg-white dark:bg-luxury-lightcharcoal border-luxury-gold/15'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                        <div className="flex items-center space-x-2">
                          <span className={`w-2 h-2 rounded-full ${!notif.read ? 'bg-luxury-gold' : 'bg-gray-400'}`}></span>
                          <h4 className="font-bold text-sm dark:text-white">{notif.title}</h4>
                        </div>
                        <span className="text-[10px] text-luxury-charcoal/50 dark:text-luxury-alabaster/50 font-light">
                          {new Date(notif.createdAt).toLocaleString()}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-luxury-gold/10 text-[11px]">
                        <div>
                          <span className="text-[9px] uppercase font-bold text-luxury-gold block">Customer</span>
                          <p className="font-semibold dark:text-white">{notif.customerName}</p>
                          <p className="text-luxury-charcoal/70 dark:text-luxury-alabaster/70">{notif.customerPhone}</p>
                          <p className="text-luxury-charcoal/70 dark:text-luxury-alabaster/70">{notif.customerEmail}</p>
                        </div>

                        <div>
                          <span className="text-[9px] uppercase font-bold text-luxury-gold block">Order Details</span>
                          <p className="text-luxury-charcoal/70 dark:text-luxury-alabaster/70">{notif.itemsSummary}</p>
                          <p className="font-bold text-luxury-gold mt-1">Total: ₹{(notif.grandTotal || 0).toLocaleString()}</p>
                          <p className="text-[10px] font-mono text-luxury-charcoal/60 dark:text-luxury-alabaster/60">
                            UTR: {notif.utrNumber || 'N/A'}
                          </p>
                        </div>

                        <div>
                          <span className="text-[9px] uppercase font-bold text-luxury-gold block mb-1">Payment Screenshot</span>
                          {notif.paymentProofUrl ? (
                            <div className="flex items-center space-x-2">
                              <img 
                                src={notif.paymentProofUrl} 
                                alt="Proof" 
                                className="w-14 h-14 object-cover rounded-lg border border-luxury-gold/30 cursor-pointer shadow-sm hover:opacity-90"
                                onClick={() => setPreviewScreenshotUrl(notif.paymentProofUrl)}
                              />
                              <button
                                onClick={() => setPreviewScreenshotUrl(notif.paymentProofUrl)}
                                className="text-[10px] text-luxury-gold font-bold hover:underline cursor-pointer"
                              >
                                Enlarge Proof
                              </button>
                            </div>
                          ) : (
                            <span className="text-gray-400 text-[10px]">No screenshot attached</span>
                          )}
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-2 border-t border-luxury-gold/10">
                        {notif.orderIds && notif.orderIds.length > 0 && (
                          <button
                            onClick={() => {
                              notif.orderIds.forEach(oid => handleAuthorizePayment(oid));
                              dbService.markAdminNotificationRead(notif.id);
                            }}
                            className="px-4 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer flex items-center space-x-1"
                          >
                            <Check size={12} />
                            <span>Authorize Order ({notif.orderIds.join(', ')})</span>
                          </button>
                        )}
                        {!notif.read && (
                          <button
                            onClick={async () => {
                              await dbService.markAdminNotificationRead(notif.id);
                              loadAdminData();
                            }}
                            className="px-3 py-1.5 border border-luxury-gold/30 text-luxury-gold hover:bg-luxury-gold/10 rounded text-xs font-semibold cursor-pointer"
                          >
                            Mark as Read
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── TAB 5: ANALYTICS ── */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              <h2 className="text-lg font-bold tracking-wider uppercase border-b border-luxury-gold/10 pb-3 dark:text-white">
                Platform Analytics
              </h2>

              {bookings.length === 0 ? (
                <div className="bg-white dark:bg-luxury-lightcharcoal border border-dashed border-luxury-gold/20 rounded-xl p-16 text-center space-y-3">
                  <BarChart size={32} className="mx-auto text-luxury-gold/30" />
                  <p className="text-sm font-semibold dark:text-white">No booking data yet</p>
                  <p className="text-xs text-luxury-charcoal/40 dark:text-luxury-alabaster/40">
                    Analytics charts will populate automatically as customers place orders.
                  </p>
                </div>
              ) : (
                <>
                  <div className="bg-white dark:bg-luxury-lightcharcoal border border-luxury-gold/15 p-6 rounded-xl shadow-sm">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-luxury-gold mb-4">Gross Rental Volume (GRV) by Month</h3>
                    {platformGrvData.length > 0 ? (
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <ReAreaChart data={platformGrvData}>
                            <defs>
                              <linearGradient id="colorGrv" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#C5A880" stopOpacity={0.8}/>
                                <stop offset="95%" stopColor="#C5A880" stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <XAxis dataKey="name" stroke="#C5A880" fontSize={10} />
                            <YAxis stroke="#C5A880" fontSize={10} />
                            <Tooltip formatter={(v) => [`₹${v.toLocaleString()}`, 'GRV']} />
                            <Area type="monotone" dataKey="grv" stroke="#C5A880" fillOpacity={1} fill="url(#colorGrv)" />
                          </ReAreaChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <p className="text-xs text-center text-luxury-charcoal/40 py-10">No revenue data yet.</p>
                    )}
                  </div>

                  <div className="bg-white dark:bg-luxury-lightcharcoal border border-luxury-gold/15 p-6 rounded-xl shadow-sm">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-luxury-gold mb-4">Bookings by Category</h3>
                    {bookingsByCategory.length > 0 ? (
                      <div className="h-56">
                        <ResponsiveContainer width="100%" height="100%">
                          <ReBarChart data={bookingsByCategory} barSize={32}>
                            <XAxis dataKey="name" stroke="#C5A880" fontSize={10} />
                            <YAxis stroke="#C5A880" fontSize={10} />
                            <Tooltip />
                            <Bar dataKey="count" fill="#C5A880" radius={[4, 4, 0, 0]} />
                          </ReBarChart>
                        </ResponsiveContainer>
                      </div>
                    ) : (
                      <p className="text-xs text-center text-luxury-charcoal/40 py-10">No category data yet.</p>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* CUSTOMERS TAB */}
          {activeTab === 'customers' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold dark:text-white flex items-center">
                  <Users className="text-luxury-gold mr-3" size={24} />
                  Platform Users
                </h2>
                <div className="text-xs font-semibold px-3 py-1 bg-luxury-gold/10 text-luxury-gold rounded-full">
                  {customers.length} Total
                </div>
              </div>

              {loadingCustomers ? (
                <div className="text-sm font-light text-luxury-charcoal/60 dark:text-luxury-alabaster/60 text-center py-8">
                  Loading users...
                </div>
              ) : customers.length === 0 ? (
                <div className="text-center py-12 bg-white dark:bg-luxury-charcoal rounded-xl border border-luxury-gold/15">
                  <Users size={40} className="mx-auto text-luxury-gold/40 mb-3" />
                  <p className="text-sm font-medium dark:text-white">No users found</p>
                </div>
              ) : (
                <div className="bg-white dark:bg-luxury-charcoal border border-luxury-gold/15 rounded-xl overflow-hidden shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                      <thead className="bg-luxury-cream dark:bg-luxury-lightcharcoal border-b border-luxury-gold/15">
                        <tr>
                          <th className="px-6 py-4 font-bold text-xs uppercase tracking-wider text-luxury-gold">User</th>
                          <th className="px-6 py-4 font-bold text-xs uppercase tracking-wider text-luxury-gold">Email</th>
                          <th className="px-6 py-4 font-bold text-xs uppercase tracking-wider text-luxury-gold">Role</th>
                          <th className="px-6 py-4 font-bold text-xs uppercase tracking-wider text-luxury-gold">Joined Date</th>
                          <th className="px-6 py-4 font-bold text-xs uppercase tracking-wider text-luxury-gold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-luxury-gold/10">
                        {customers.map((user) => (
                          <tr key={user.uid} className="hover:bg-luxury-gold/5 transition-colors">
                            <td className="px-6 py-4">
                              <div className="font-semibold dark:text-white">{user.displayName || 'Unknown'}</div>
                              <div className="text-[10px] text-luxury-charcoal/50 dark:text-luxury-alabaster/50 mt-0.5">UID: {user.uid}</div>
                            </td>
                            <td className="px-6 py-4 font-light dark:text-white">
                              {user.email}
                            </td>
                            <td className="px-6 py-4">
                              <span className={`px-2 py-1 text-[10px] font-bold uppercase tracking-wider rounded ${
                                user.role === 'admin' ? 'bg-red-500/10 text-red-500' :
                                user.role === 'store' ? 'bg-luxury-gold/10 text-luxury-gold' :
                                'bg-green-500/10 text-green-500'
                              }`}>
                                {user.role || 'customer'}
                              </span>
                            </td>
                            <td className="px-6 py-4 font-light text-luxury-charcoal/70 dark:text-luxury-alabaster/70">
                              {user.createdAt 
                                ? (typeof user.createdAt === 'string' 
                                    ? new Date(user.createdAt).toLocaleDateString() 
                                    : (user.createdAt.toDate 
                                        ? user.createdAt.toDate().toLocaleDateString() 
                                        : (user.createdAt.seconds 
                                            ? new Date(user.createdAt.seconds * 1000).toLocaleDateString() 
                                            : 'Invalid Date'))) 
                                : 'N/A'}
                            </td>
                            <td className="px-6 py-4 text-right">
                              {user.role !== 'admin' && (
                                <button 
                                  onClick={() => handleDeleteUser(user)}
                                  className="text-luxury-charcoal/40 hover:text-red-500 transition-colors"
                                  title="Delete User"
                                >
                                  <Trash2 size={16} />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

        </div>

      </div>

      {/* FULL-SIZE SCREENSHOT AUDIT MODAL */}
      {previewScreenshotUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-4 animate-fade-in">
          <div className="max-w-xl w-full bg-white dark:bg-luxury-charcoal rounded-2xl p-5 border border-luxury-gold/30 shadow-2xl space-y-4 text-left relative">
            <div className="flex justify-between items-center border-b border-luxury-gold/15 pb-2">
              <div className="flex items-center space-x-2">
                <QrCode size={16} className="text-luxury-gold" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-luxury-gold">UPI Payment Screenshot Inspection</h4>
              </div>
              <button 
                onClick={() => setPreviewScreenshotUrl(null)} 
                className="text-luxury-charcoal dark:text-white p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            
            <div className="bg-black/5 dark:bg-black/20 p-2 rounded-xl flex items-center justify-center">
              <img 
                src={previewScreenshotUrl} 
                alt="Payment Proof Full" 
                className="max-h-[72vh] w-auto mx-auto object-contain rounded-lg border border-luxury-gold/20 shadow"
              />
            </div>
            
            <div className="flex justify-between items-center pt-1 text-[11px] text-luxury-charcoal/60 dark:text-luxury-alabaster/60">
              <span>Inspect amount, timestamp & recipient UPI handle</span>
              <button 
                onClick={() => setPreviewScreenshotUrl(null)} 
                className="px-4 py-1.5 bg-luxury-gold text-white text-xs font-bold uppercase tracking-widest rounded hover:bg-luxury-bronze transition-colors cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AdminDashboard;
