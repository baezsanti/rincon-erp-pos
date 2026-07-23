// ==============================================================================
// ARCHIVO: src/app/store.js
// ==============================================================================
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const usePOSStore = create(
  persist(
    (set, get) => ({
      sessionId: null,
      posConfigId: null,
      
      setSession: (sessionId, posConfigId) => set({ sessionId, posConfigId }),
      closeSession: () => set({ sessionId: null, posConfigId: null }),

      customerId: null,
      orderType: 'pos_regular',
      globalNote: '',
      
      cart: [],
      payments: [],

      setCustomer: (customerId) => set({ customerId }),
      setOrderType: (type) => set({ orderType: type }),
      setGlobalNote: (note) => set({ globalNote: note }),

      setLineNote: (productId, note) => {
        set({ cart: get().cart.map((item) => item.product_id === productId ? { ...item, line_note: note } : item ) });
      },

      _recalculateLine: (item, updates) => {
        const updated = { ...item, ...updates };
        updated.subtotal = updated.quantity * updated.unit_price * (1 - updated.discount_percentage / 100);
        return updated;
      },

      addToCart: (product, variantPrice = 0) => {
        const cart = get().cart;
        const existingItem = cart.find((item) => item.product_id === product.id);
        const finalPrice = (product.template?.base_price || product.price) + variantPrice;

        if (existingItem) {
          set({
            cart: cart.map((item) =>
              item.product_id === product.id 
                ? get()._recalculateLine(item, { quantity: item.quantity + 1 })
                : item
            ),
          });
        } else {
          set({
            cart: [
              ...cart,
              {
                product_id: product.id,
                name: product.name, 
                quantity: 1,
                unit_price: finalPrice,
                discount_percentage: 0,
                subtotal: finalPrice,
                line_note: null,
                stock_quantity: product.stock_quantity ?? product.stock
              },
            ],
          });
        }
      },

      updateQuantity: (productId, newQuantity) => {
        set({ cart: get().cart.map((item) => item.product_id === productId ? get()._recalculateLine(item, { quantity: newQuantity }) : item ) });
      },

      applyDiscount: (productId, discountPercentage) => {
        set({ cart: get().cart.map((item) => item.product_id === productId ? get()._recalculateLine(item, { discount_percentage: discountPercentage }) : item ) });
      },

      updatePrice: (productId, newPrice) => {
        set({ cart: get().cart.map((item) => item.product_id === productId ? get()._recalculateLine(item, { unit_price: newPrice }) : item ) });
      },

      removeFromCart: (productId) => {
        set({ cart: get().cart.filter((item) => item.product_id !== productId) });
      },

      addPayment: (paymentMethodId, amount, referenceCode = null) => {
        set({ payments: [...get().payments, { payment_method_id: paymentMethodId, amount, reference_code: referenceCode }] });
      },

      removePayment: (index) => {
        set({ payments: get().payments.filter((_, i) => i !== index) });
      },

      clearSale: () => {
        set({ cart: [], payments: [], customerId: null, orderType: 'pos_regular', globalNote: '' });
      },

      getTotal: () => get().cart.reduce((total, item) => total + item.subtotal, 0),
      getRemainingBalance: () => get().getTotal() - get().payments.reduce((sum, p) => sum + p.amount, 0)
    }),
    { name: 'pos-storage' }
  )
);