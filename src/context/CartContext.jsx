import React, { createContext, useContext, useState, useEffect } from 'react';

const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState(() => {
    const saved = localStorage.getItem('tussuto-cart');
    return saved ? JSON.parse(saved) : [];
  });

  const [wishlist, setWishlist] = useState(() => {
    const saved = localStorage.getItem('tussuto-wishlist');
    return saved ? JSON.parse(saved) : [];
  });

  const [coupon, setCoupon] = useState(null);
  const [discountPercent, setDiscountPercent] = useState(0);

  useEffect(() => {
    localStorage.setItem('tussuto-cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    localStorage.setItem('tussuto-wishlist', JSON.stringify(wishlist));
  }, [wishlist]);

  const addToCart = (product, size, color, rentalDays, startDate, endDate, isBuy = false) => {
    let cartItem;
    if (isBuy) {
      const buyPrice = product.buyPrice || product.originalRetailPrice || (product.rentalPricePerDay * 8);
      cartItem = {
        cartItemId: `${product.id}-buy-${size}`,
        orderType: 'buy',
        product,
        size,
        color,
        buyPrice,
        rentalDays: 0,
        startDate: null,
        endDate: null,
        rentalCost: 0,
        securityDeposit: 0
      };
    } else {
      const days = Number(rentalDays) || 1;
      cartItem = {
        cartItemId: `${product.id}-rent-${size}-${startDate || 'default'}`,
        orderType: 'rent',
        product,
        size,
        color,
        rentalDays: days,
        startDate,
        endDate,
        rentalCost: product.rentalPricePerDay * days,
        securityDeposit: product.securityDeposit || 0
      };
    }
    
    setCart(prev => {
      const existsIdx = prev.findIndex(item => item.cartItemId === cartItem.cartItemId);
      if (existsIdx !== -1) {
        const updated = [...prev];
        updated[existsIdx] = cartItem; // Overwrite
        return updated;
      }
      return [...prev, cartItem];
    });
  };

  const removeFromCart = (cartItemId) => {
    setCart(prev => prev.filter(item => item.cartItemId !== cartItemId));
  };

  const clearCart = () => {
    setCart([]);
    setCoupon(null);
    setDiscountPercent(0);
  };

  // Wishlist
  const toggleWishlist = (productId) => {
    setWishlist(prev => {
      if (prev.includes(productId)) {
        return prev.filter(id => id !== productId);
      } else {
        return [...prev, productId];
      }
    });
  };

  const isInWishlist = (productId) => wishlist.includes(productId);

  // Coupon System
  const applyCoupon = (code) => {
    const uppercaseCode = code.toUpperCase();
    if (uppercaseCode === 'WELCOME10') {
      setCoupon('WELCOME10');
      setDiscountPercent(10);
      return { success: true, message: "10% Discount applied successfully!" };
    } else if (uppercaseCode === 'FESTIVE20') {
      setCoupon('FESTIVE20');
      setDiscountPercent(20);
      return { success: true, message: "20% Festive discount applied!" };
    } else if (uppercaseCode === 'LUXRENT30') {
      setCoupon('LUXRENT30');
      setDiscountPercent(30);
      return { success: true, message: "Premium 30% discount applied!" };
    }
    return { success: false, message: "Invalid Coupon Code" };
  };

  const removeCoupon = () => {
    setCoupon(null);
    setDiscountPercent(0);
  };

  // Pricing calculations: GST and Logistics fees removed for early customers in Mathura & Agra
  const subtotal = cart.reduce((acc, item) => acc + (item.orderType === 'buy' ? item.buyPrice : item.rentalCost), 0);
  const totalSecurityDeposit = cart.reduce((acc, item) => acc + (item.orderType === 'buy' ? 0 : (item.securityDeposit || 0)), 0);
  const discountAmount = Math.round((subtotal * discountPercent) / 100);
  // GST removed (₹0)
  const gstAmount = 0;
  // Logistics / Handling fee removed (FREE for Mathura & Agra early customers)
  const serviceFee = 0;
  // Total payment required = subtotal - discount + Refundable Deposit (for rentals)
  const grandTotal = Math.max(0, subtotal - discountAmount) + totalSecurityDeposit;

  return (
    <CartContext.Provider value={{
      cart,
      wishlist,
      coupon,
      discountPercent,
      subtotal,
      totalSecurityDeposit,
      discountAmount,
      gstAmount,
      serviceFee,
      grandTotal,
      addToCart,
      removeFromCart,
      clearCart,
      toggleWishlist,
      isInWishlist,
      applyCoupon,
      removeCoupon
    }}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => useContext(CartContext);
