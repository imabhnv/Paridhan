import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { 
  Heart, Calendar, Truck, Sparkles, ShieldCheck, MapPin, ArrowLeft, Star, ShoppingBag, Info
} from 'lucide-react';
import dbService from '../services/db';
import SeoHelper from '../components/SeoHelper';
import { checkPincodeServiceable } from '../utils/serviceableZones';

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart, toggleWishlist, isInWishlist } = useCart();
  const { isAuthenticated } = useAuth();

  // Product State
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState('');
  
  // Booking Parameters
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [rentalDays, setRentalDays] = useState(3); // Default 3 days
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  
  // Checking scheduling conflicts
  const [schedulingError, setSchedulingError] = useState('');

  // Delivery check state
  const [pincode, setPincode] = useState('');
  const [deliveryStatus, setDeliveryStatus] = useState('');

  // Recommendations
  const [recommendations, setRecommendations] = useState([]);

  useEffect(() => {
    const fetchProductDetails = async () => {
      setLoading(true);
      const match = await dbService.getProduct(id);
      if (match) {
        setProduct(match);
        setActiveImage(match.images[0]);
        setSelectedSize(match.sizes[0]);
        setSelectedColor(match.colors[0]);

        // Load similar category recommendation items
        const allProds = await dbService.getProducts();
        const recs = allProds.filter(p => p.category === match.category && p.id !== match.id).slice(0, 4);
        setRecommendations(recs);
      }
      setLoading(false);
    };
    fetchProductDetails();
  }, [id]);

  // Calculate duration whenever Start Date or End Date changes
  useEffect(() => {
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      if (end < start) {
        setSchedulingError('⚠️ Return date cannot be earlier than start date.');
        setRentalDays(1);
        return;
      }

      // Calculate days inclusive (e.g. Nov 1 to Nov 3 = 3 days)
      const diffTime = end.getTime() - start.getTime();
      const calculatedDays = Math.max(1, Math.round(diffTime / (1000 * 3600 * 24)) + 1);
      setRentalDays(calculatedDays);

      // Verify Scheduling Conflict
      if (product) {
        const conflict = checkConflict(startDate, endDate, product.bookedDates || []);
        if (conflict) {
          setSchedulingError('⚠️ These dates conflict with an existing booking. Please pick another slot.');
        } else {
          setSchedulingError('');
        }
      }
    } else if (startDate && !endDate) {
      setEndDate(startDate);
      setRentalDays(1);
    }
  }, [startDate, endDate, product]);

  // Conflict Checking Logic
  const checkConflict = (startStr, endStr, bookedDates) => {
    const start = new Date(startStr);
    const end = new Date(endStr);
    let current = new Date(start);
    while (current <= end) {
      const dateStr = current.toISOString().split('T')[0];
      if (bookedDates.includes(dateStr)) {
        return true;
      }
      current.setDate(current.getDate() + 1);
    }
    return false;
  };

  const handleCheckDelivery = (e) => {
    e.preventDefault();
    const result = checkPincodeServiceable(pincode);
    setDeliveryStatus(result.message);
  };

  const buyPrice = product?.buyPrice || product?.originalRetailPrice || ((product?.rentalPricePerDay || 0) * 8);

  const handleRentNow = () => {
    if (!startDate || !endDate) {
      alert("Please select both a Rental Start Date and End Date.");
      return;
    }
    if (schedulingError) {
      alert(schedulingError);
      return;
    }
    
    addToCart(product, selectedSize, selectedColor, rentalDays, startDate, endDate, false);
    navigate('/cart');
  };

  const handleBuyNow = () => {
    addToCart(product, selectedSize, selectedColor, 0, null, null, true);
    navigate('/cart');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-luxury-alabaster dark:bg-luxury-charcoal">
        <div className="w-12 h-12 border-2 border-luxury-gold border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="text-2xl font-bold dark:text-white">Outfit Not Found</h2>
        <p className="text-sm text-luxury-charcoal/60 dark:text-luxury-alabaster/60">This luxury item may have been archives by the store boutique.</p>
        <Link to="/catalog" className="inline-block px-5 py-2.5 bg-luxury-gold text-white text-xs font-bold uppercase tracking-widest rounded">
          Back to Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-16 text-left">
      
      {/* Dynamic SEO Meta Tags */}
      <SeoHelper 
        title={`Rent ${product.title} by ${product.storeName} | Tussuto Luxury Rental`}
        description={`Rent authentic ${product.title} on Tussuto from verified boutique ${product.storeName}. Available in sizes ${product.sizes.join(', ')} at ₹${product.rentalPricePerDay}/day with 5-stage UV sanitization and custom tailoring.`}
        keywords={`Rent ${product.title}, ${product.title} Tussuto, Tussuto ${product.category}, ${product.storeName} rental, designer ${product.category} rent India`}
        ogImage={product.images[0]}
        ogType="product"
        breadcrumbs={[
          { name: "Home", item: "https://tussuto-rental.web.app/" },
          { name: "Catalog", item: "https://tussuto-rental.web.app/catalog" },
          { name: product.title, item: `https://tussuto-rental.web.app/product/${product.id}` }
        ]}
        schemaMarkup={{
          "@context": "https://schema.org",
          "@type": "Product",
          "name": `${product.title} (Rental)`,
          "image": product.images,
          "description": product.description,
          "category": product.category,
          "brand": {
            "@type": "Brand",
            "name": "Tussuto"
          },
          "offers": {
            "@type": "Offer",
            "priceCurrency": "INR",
            "price": product.rentalPricePerDay,
            "priceValidUntil": "2027-12-31",
            "availability": "https://schema.org/InStock",
            "itemCondition": "https://schema.org/UsedCondition",
            "url": typeof window !== 'undefined' ? window.location.href : `https://tussuto-rental.web.app/product/${product.id}`,
            "seller": {
              "@type": "LocalBusiness",
              "name": product.storeName
            }
          }
        }}
      />

      {/* Back button */}
      <div>
        <Link to="/catalog" className="inline-flex items-center text-xs font-semibold uppercase tracking-widest text-luxury-gold hover:text-luxury-bronze">
          <ArrowLeft size={14} className="mr-1.5" /> Back to Catalog
        </Link>
      </div>

      {/* Grid: Gallery (Left) & Config Details (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        
        {/* LEFT COLUMN: Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[3/4] rounded-xl overflow-hidden bg-luxury-cream border border-luxury-gold/15 shadow-md relative">
            
            {/* Sanitization badge */}
            <div className="absolute top-4 left-4 z-10 luxury-glass-dark px-3 py-1.5 rounded flex items-center space-x-2 text-white">
              <ShieldCheck size={16} className="text-luxury-brightgold" />
              <span className="text-[9px] uppercase font-bold tracking-widest">UV Sanitized & QC Passed</span>
            </div>

            <img src={activeImage} alt={`Rent ${product.title} on Tussuto - ${product.storeName}`} className="w-full h-full object-cover transition-all" />
          </div>

          {/* Thumbnail list */}
          <div className="flex space-x-3 overflow-x-auto pb-1">
            {product.images.map((img, idx) => (
              <button
                key={idx}
                onClick={() => setActiveImage(img)}
                className={`w-20 h-24 rounded-lg overflow-hidden border bg-luxury-cream flex-shrink-0 transition-all ${
                  activeImage === img ? 'border-luxury-gold ring-1 ring-luxury-gold/30' : 'border-luxury-gold/10 opacity-70 hover:opacity-100'
                }`}
              >
                <img src={img} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        {/* RIGHT COLUMN: Configuration */}
        <div className="lg:col-span-5 space-y-6">
          
          <div className="space-y-2">
            <p className="text-[10px] uppercase font-bold tracking-widest text-luxury-gold flex items-center justify-between">
              <span>{product.storeName}</span>
              <span className="bg-luxury-gold/20 text-luxury-bronze px-2 py-0.5 rounded text-[8px]">Verified Partner</span>
            </p>
            <h1 className="text-2xl md:text-3.5xl font-bold dark:text-white leading-tight">{product.title}</h1>
            <div className="flex items-center space-x-3 text-xs">
              <div className="flex text-amber-500 space-x-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} size={14} fill={i < Math.floor(product.rating) ? "currentColor" : "none"} />
                ))}
              </div>
              <span className="text-luxury-charcoal/40 dark:text-luxury-alabaster/40 font-light">({product.reviewsCount} verified bookings)</span>
            </div>
          </div>

          <div className="pt-4 border-t border-b border-luxury-gold/15 py-4 flex flex-wrap justify-between items-end gap-3">
            <div>
              <p className="text-[9px] uppercase tracking-wider text-luxury-charcoal/50 dark:text-luxury-alabaster/50">Rental Price</p>
              <p className="text-2xl font-bold text-luxury-charcoal dark:text-white">₹{product.rentalPricePerDay.toLocaleString()} <span className="text-xs font-normal text-luxury-charcoal/50 dark:text-luxury-alabaster/50">/ day</span></p>
            </div>
            <div>
              <p className="text-[9px] uppercase tracking-wider text-luxury-charcoal/50 dark:text-luxury-alabaster/50">Buy to Own</p>
              <p className="text-xl font-bold text-luxury-gold">₹{buyPrice.toLocaleString()}</p>
            </div>
            <div className="text-right">
              <div className="inline-flex items-center text-[9px] uppercase tracking-wider text-luxury-charcoal/50 dark:text-luxury-alabaster/50">
                Refundable Deposit <Info size={10} className="ml-1 text-luxury-gold cursor-pointer" title="Only applies to rentals. 100% refunded upon return inspection." />
              </div>
              <p className="text-base font-semibold text-luxury-charcoal dark:text-white">₹{product.securityDeposit.toLocaleString()}</p>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <h3 className="text-[10px] uppercase tracking-widest font-bold text-luxury-gold">Outfit Description</h3>
            <p className="text-xs md:text-sm text-luxury-charcoal/75 dark:text-luxury-alabaster/75 font-light leading-relaxed">
              {product.description}
            </p>
          </div>

          {/* Configuration Forms */}
          <div className="space-y-4 pt-2">
            
            {/* Size & Color Choice */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-widest font-bold text-luxury-gold block">1. Selected Size</label>
                <select
                  value={selectedSize}
                  onChange={(e) => setSelectedSize(e.target.value)}
                  className="w-full p-2.5 border border-luxury-gold/25 bg-white dark:bg-luxury-charcoal dark:text-white rounded text-xs focus:outline-none focus:border-luxury-gold"
                >
                  {product.sizes.map(s => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-widest font-bold text-luxury-gold block">2. Selected Color</label>
                <select
                  value={selectedColor}
                  onChange={(e) => setSelectedColor(e.target.value)}
                  className="w-full p-2.5 border border-luxury-gold/25 bg-white dark:bg-luxury-charcoal dark:text-white rounded text-xs focus:outline-none focus:border-luxury-gold"
                >
                  {product.colors.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Rental Duration & Dates */}
            <div className="space-y-3 bg-luxury-cream/35 dark:bg-luxury-lightcharcoal/40 p-4 rounded-lg border border-luxury-gold/15">
              <div className="flex items-center justify-between">
                <h3 className="text-[10px] uppercase tracking-widest font-bold text-luxury-gold flex items-center">
                  <Calendar size={12} className="mr-1.5 text-luxury-gold" />
                  3. Rental Schedule & Duration
                </h3>
                {startDate && endDate && !schedulingError && (
                  <span className="text-[10px] font-bold bg-luxury-gold/20 text-luxury-gold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                    {rentalDays} {rentalDays === 1 ? 'Day' : 'Days'} Duration
                  </span>
                )}
              </div>

              {/* Date Inputs */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <span className="text-[9px] uppercase font-semibold text-luxury-charcoal/50 dark:text-luxury-alabaster/50">Start Date</span>
                  <input
                    type="date"
                    required
                    min={new Date().toISOString().split('T')[0]}
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      if (endDate && new Date(e.target.value) > new Date(endDate)) {
                        setEndDate(e.target.value);
                      }
                    }}
                    className="w-full p-2 border border-luxury-gold/25 bg-white dark:bg-luxury-charcoal dark:text-white rounded text-xs focus:outline-none focus:border-luxury-gold"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] uppercase font-semibold text-luxury-charcoal/50 dark:text-luxury-alabaster/50">End Date</span>
                  <input
                    type="date"
                    required
                    min={startDate || new Date().toISOString().split('T')[0]}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full p-2 border border-luxury-gold/25 bg-white dark:bg-luxury-charcoal dark:text-white rounded text-xs focus:outline-none focus:border-luxury-gold"
                  />
                </div>
              </div>

              {startDate && endDate && !schedulingError && (
                <div className="flex justify-between items-center text-xs pt-1 px-1 text-luxury-charcoal/80 dark:text-luxury-alabaster/80 border-t border-luxury-gold/10">
                  <span>Rental Total ({rentalDays} {rentalDays === 1 ? 'day' : 'days'} × ₹{product.rentalPricePerDay.toLocaleString()}):</span>
                  <span className="font-bold text-luxury-gold">₹{(product.rentalPricePerDay * rentalDays).toLocaleString()}</span>
                </div>
              )}

              {schedulingError && (
                <p className="text-[10px] text-red-500 font-semibold tracking-wide animate-pulse">
                  {schedulingError}
                </p>
              )}
            </div>

            {/* Delivery Estimation Checker */}
            <form onSubmit={handleCheckDelivery} className="space-y-2 border border-luxury-gold/10 p-4 rounded-lg">
              <div className="flex items-center justify-between">
                <label className="text-[10px] uppercase tracking-widest font-bold text-luxury-gold flex items-center">
                  <Truck size={12} className="mr-1.5 text-luxury-gold" />
                  4. Location Delivery Check
                </label>
                <span className="text-[9px] text-luxury-charcoal/60 dark:text-luxury-alabaster/60 font-medium">
                  Mathura & Agra Operational
                </span>
              </div>
              <div className="flex space-x-2">
                <input
                  type="text"
                  maxLength="6"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit Pincode (e.g. 281001 or 282001)"
                  className="flex-1 px-3 py-2 border border-luxury-gold/25 bg-transparent dark:text-white rounded text-xs focus:outline-none focus:border-luxury-gold"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-luxury-charcoal hover:bg-luxury-gold text-white text-[10px] font-bold uppercase tracking-widest rounded transition-colors"
                >
                  Verify
                </button>
              </div>
              {deliveryStatus && (
                <p className="text-[10px] font-medium tracking-wide mt-1 animate-fade-in text-luxury-charcoal/80 dark:text-luxury-alabaster/80">
                  {deliveryStatus}
                </p>
              )}
            </form>

          </div>

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-luxury-gold/15">
            <button
              onClick={() => toggleWishlist(product.id)}
              className={`p-4 border rounded-md transition-colors flex items-center justify-center ${
                isInWishlist(product.id)
                  ? 'bg-red-50 border-red-200 text-red-500'
                  : 'border-luxury-gold text-luxury-gold hover:bg-luxury-cream dark:hover:bg-luxury-charcoal'
              }`}
              title="Add to Wishlist"
            >
              <Heart size={18} fill={isInWishlist(product.id) ? "currentColor" : "none"} />
            </button>
            <button
              onClick={handleRentNow}
              className="flex-1 py-4 bg-luxury-charcoal text-white hover:bg-luxury-gold transition-colors text-center text-xs font-bold uppercase tracking-widest rounded-md flex items-center justify-center space-x-2 shadow-sm"
            >
              <Calendar size={16} />
              <span>Rent Outfit</span>
            </button>
            <button
              onClick={handleBuyNow}
              className="flex-1 py-4 bg-luxury-gold text-white hover:bg-luxury-bronze transition-colors text-center text-xs font-bold uppercase tracking-widest rounded-md flex items-center justify-center space-x-2 shadow-sm"
            >
              <ShoppingBag size={16} />
              <span>Buy Outfit (₹{buyPrice.toLocaleString()})</span>
            </button>
          </div>

        </div>

      </div>

      {/* METRICS & DETAILS DETAIL CARD */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-10 border-t border-luxury-gold/15">
        
        <div className="space-y-2">
          <span className="text-[10px] uppercase font-bold text-luxury-gold">Fabrication Details</span>
          <p className="text-sm dark:text-white font-medium">{product.fabric}</p>
          <p className="text-xs text-luxury-charcoal/50 dark:text-luxury-alabaster/50 font-light">Professionally dry-cleaned after every single rental usage.</p>
        </div>

        <div className="space-y-2">
          <span className="text-[10px] uppercase font-bold text-luxury-gold">Stylist Fit Consultation</span>
          <p className="text-sm dark:text-white font-medium">{product.stylistNotes}</p>
          <p className="text-xs text-luxury-charcoal/50 dark:text-luxury-alabaster/50 font-light">Need personal fits? Our local boutique partner will stitch-adjust this for you.</p>
        </div>

        <div className="space-y-2">
          <span className="text-[10px] uppercase font-bold text-luxury-gold">Cleanliness Standard SLA</span>
          <div className="flex items-center space-x-1.5 text-sm dark:text-white font-medium">
            <ShieldCheck className="text-green-500" size={16} />
            <span>Grade {product.cleanlinessRating.toFixed(1)} / 5.0 Hygiene</span>
          </div>
          <p className="text-xs text-luxury-charcoal/50 dark:text-luxury-alabaster/50 font-light">Passed professional fabric and cleanliness quality testing inspection.</p>
        </div>

      </div>

      {/* RECOMMENDATIONS (Similar outfits) */}
      {recommendations.length > 0 && (
        <div className="space-y-6 pt-10 border-t border-luxury-gold/15">
          <h2 className="text-xl font-bold dark:text-white">Similar Couture Pieces</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {recommendations.map(p => (
              <Link 
                key={p.id} 
                to={`/product/${p.id}`}
                className="group space-y-3 block"
              >
                <div className="aspect-[3/4] bg-luxury-cream rounded-lg overflow-hidden border border-luxury-gold/10 group-hover:border-luxury-gold/30 transition-all">
                  <img src={p.images[0]} alt={p.title} className="w-full h-full object-cover group-hover:scale-105 transition-all duration-500" />
                </div>
                <div className="text-left">
                  <p className="text-[9px] text-luxury-gold font-bold uppercase tracking-widest">{p.storeName}</p>
                  <h4 className="text-xs font-semibold truncate dark:text-white">{p.title}</h4>
                  <p className="text-xs font-bold dark:text-white mt-1">₹{p.rentalPricePerDay}/day</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

    </div>
  );
};

export default ProductDetail;
