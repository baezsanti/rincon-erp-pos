// ==============================================================================
// ARCHIVO: src/features/pos/hooks/usePosLogic.js
// DESCRIPCIÓN: Controlador principal de lógica de POS con Sincronización CRM Local.
// ==============================================================================
import { useState, useEffect, useRef } from 'react';
import { db, saveSaleOffline } from '../../../shared/db/database';
import { playBeep } from '../../../shared/utils/audio';
import { apiFetch } from '../../../shared/api/apiClient';
import { usePOSStore } from '../../../app/store'; 

// 🌟 FIX: Ahora recibimos el configId que viene del Dashboard
export const usePosLogic = (token, configId) => {
  const [paymentMethods, setPaymentMethods] = useState([]); 
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [catalog, setCatalog] = useState([]);
  const [categories, setCategories] = useState(['Todas']);
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [searchQuery, setSearchQuery] = useState('');
  
  // 🌟 Estado que guardará la configuración real de la caja
  const [activePosConfig, setActivePosConfig] = useState(null);  
  const [priceLists, setPriceLists] = useState([]);
  
  const [customer, setLocalCustomer] = useState(() => {
      const saved = localStorage.getItem('activeCustomer');
      return saved ? JSON.parse(saved) : null;
  });

  const setCustomer = (cust) => {
      if (cust) {
          localStorage.setItem('activeCustomer', JSON.stringify(cust));
      } else {
          localStorage.removeItem('activeCustomer');
      }
      setLocalCustomer(cust);
  };

  const cart = usePOSStore(state => state.cart);
  const payments = usePOSStore(state => state.payments);
  
  const setLineNote = usePOSStore(state => state.setLineNote);
  const addToCart = usePOSStore(state => state.addToCart);
  const updateQuantity = usePOSStore(state => state.updateQuantity);
  const applyDiscount = usePOSStore(state => state.applyDiscount); 
  const updatePrice = usePOSStore(state => state.updatePrice); 
  const addPayment = usePOSStore(state => state.addPayment);
  const removePayment = usePOSStore(state => state.removePayment);
  const clearSale = usePOSStore(state => state.clearSale);
  const total = usePOSStore(state => state.getTotal());
  const remaining = usePOSStore(state => state.getRemainingBalance());
  const removeFromCart = usePOSStore(state => state.removeFromCart);
  
  const [selectedItemIndex, setSelectedItemIndex] = useState(null);
  const [currentShift, setCurrentShift] = useState(null);
  const orderListRef = useRef(null);

  const [numpadMode, setNumpadMode] = useState('qty'); 
  const [isTypingNew, setIsTypingNew] = useState(true);

  const [showCamera, setShowCamera] = useState(false);
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showCashInOutModal, setShowCashInOutModal] = useState(false);
  const [showActionsModal, setShowActionsModal] = useState(false);
  const [showVariantModal, setShowVariantModal] = useState(false);
  const [selectedProductGroup, setSelectedProductGroup] = useState(null);

  const [outflows, setOutflows] = useState("");
  const [finalAmount, setFinalAmount] = useState("");
  const [amountReceived, setAmountReceived] = useState(0);
  
  const [paymentMethod, setPaymentMethod] = useState(null); 
  const [paymentReference, setPaymentReference] = useState(""); 
  const [completedSale, setCompletedSale] = useState(null);

  const totalPaid = payments.reduce((acc, line) => acc + line.amount, 0);
  const change = Math.max(0, (totalPaid + amountReceived) - total);
  const isPaymentComplete = (totalPaid + amountReceived) >= total;

  useEffect(() => {
    const initSystem = async () => {
      // 🌟 BLINDAJE: try/catch separados para que un error no cancele toda la inicialización
      try {
        const methods = await apiFetch('/pos/payment-methods');
        setPaymentMethods(methods);
        if (methods.length > 0) setPaymentMethod(methods[0].id);
      } catch (err) { console.error("Error cargando métodos de pago:", err); }

      try {
        const configs = await apiFetch('/pos/configs');
        if (configs && configs.length > 0) {
           // 🌟 FIX CLAVE: Buscamos la caja que el usuario seleccionó en el dashboard
           const selectedConf = configId ? configs.find(c => c.id === configId) : configs[0];
           const activeConf = selectedConf || configs[0];
           
           setActivePosConfig(activeConf);

           localStorage.setItem('establishment_code', activeConf.establishment_code || '001');
           localStorage.setItem('emission_point_code', activeConf.emission_point_code || '001');
           localStorage.setItem('current_sequence', activeConf.current_sequence || 1);

           if (!localStorage.getItem('pos_ticket_seq')) {
              localStorage.setItem('pos_ticket_seq', (activeConf.current_sequence - 1).toString());
           }
        }
      } catch (err) { console.error("Error cargando configs de caja:", err); }

      if (token) {
          try {
            const users = await apiFetch('/base/users');
            const payload = JSON.parse(atob(token.split('.')[1]));
            const me = users.find(u => u.id === payload.sub);
            if (me) localStorage.setItem('userName', me.full_name || me.email);
          } catch(e) {}
      }

      const activeLocal = await db.shifts.where('status').equals('open').first();
      if (activeLocal) setCurrentShift(activeLocal);
      
      if (token && navigator.onLine) {
        try {
          const data = await apiFetch('/pos/sessions/active');
          if (data && data.has_active_session) {
            const sessionObj = { local_id: data.session_id, start_time: new Date(), initial_amount: data.opening_balance, status: 'open' };
            const exists = await db.shifts.get(data.session_id);
            if (!exists) await db.shifts.add(sessionObj);
            setCurrentShift(sessionObj);
          }
        } catch (error) { console.error("Error al buscar sesión activa:", error); }
      }

      if (token && navigator.onLine) {
        try {
          const rawProducts = await apiFetch('/inventory/products/sync');
          if(Array.isArray(rawProducts)){
            const formattedProducts = rawProducts.map(p => ({
              id: p.id, 
              template_id: p.template_id || p.template?.id || 'unknown',
              name: p.template?.name || 'Sin nombre', 
              sku: p.sku || '',
              price: (p.template?.base_price || 0) + (p.extra_price || 0),
              barcode: p.barcode || '', 
              category_id: p.template?.category_id || null, // Guardamos UUID real
              category_name: p.category_name || 'General',
              stock_quantity: p.stock_quantity || 0 
            }));
            await db.products.clear();
            await db.products.bulkPut(formattedProducts);
          }

          const rawCustomers = await apiFetch('/partners/');
          if (Array.isArray(rawCustomers)) {
              await db.customers.clear();
              await db.customers.bulkPut(rawCustomers);
          }

          const rawPriceLists = await apiFetch('/inventory/price-lists/');
          if (Array.isArray(rawPriceLists)) setPriceLists(rawPriceLists);

        } catch (error) { console.error("Error en sincronización inicial:", error); }
      }
      
      const localProducts = await db.products.toArray();
      setCatalog(localProducts);
      setCategories(['Todas', ...new Set(localProducts.map(p => p.category_name))]);
    };
    
    initSystem();
    
    const handleOnline = () => setIsOnline(true); const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline); window.addEventListener('offline', handleOffline);
    return () => { window.removeEventListener('online', handleOnline); window.removeEventListener('offline', handleOffline); }
  }, [token, configId]);

  const handleOpenShift = async (initialAmount) => {
    try {
      if (!activePosConfig) { alert("⚠️ No hay configuración activa cargada. Cierra y vuelve a intentar."); return; }
      
      const result = await apiFetch('/pos/sessions/open', {
        method: 'POST',
        body: JSON.stringify({ pos_config_id: activePosConfig.id, opening_balance: parseFloat(initialAmount) })
      });

      const sessionObj = { local_id: result.session_id, start_time: new Date(), initial_amount: initialAmount, status: 'open' };
      await db.shifts.add(sessionObj);
      setCurrentShift(sessionObj);
      setShowShiftModal(false);
    } catch (error) { alert(`❌ Error al abrir turno: ${error.message}`); }
  };

  const handleCashMove = async (type, amount, reason) => {
    if (!currentShift) { alert("⚠️ Abre el Turno de caja primero."); return; }
    const moveAmount = parseFloat(amount);
    if (isNaN(moveAmount) || moveAmount <= 0) return;

    const moveRecord = {
      id: `CASH-${Date.now()}`,
      session_id: currentShift.local_id,
      type: type,
      amount: moveAmount,
      reason: reason || (type === 'in' ? 'Ingreso Manual' : 'Retiro Manual'),
      created_at: new Date().toISOString()
    };

    try {
      await db.cash_moves.add(moveRecord);
      alert(`✅ Movimiento guardado localmente.`);
    } catch (error) { alert("❌ Error al registrar el movimiento."); }
  };

  const processCloseShift = async () => {
    if (!navigator.onLine) { alert("⚠️ Necesitas internet para cerrar la caja."); return; }
    if (!currentShift) return;

    try {
      const cashMoves = await db.cash_moves.where('session_id').equals(currentShift.local_id).toArray();
      const totalCashIn = cashMoves.filter(m => m.type === 'in').reduce((sum, m) => sum + m.amount, 0);
      const totalCashOut = cashMoves.filter(m => m.type === 'out').reduce((sum, m) => sum + m.amount, 0);
      const netCashMoves = totalCashIn - totalCashOut;

      const closingBalance = parseFloat(finalAmount || 0);
      
      const result = await apiFetch(`/pos/sessions/${currentShift.local_id}/close`, {
        method: 'POST',
        body: JSON.stringify({ closing_balance: closingBalance, closing_note: "", net_cash_moves: netCashMoves })
      });

      await db.shifts.update(currentShift.local_id, { end_time: new Date(), final_amount: closingBalance, status: 'closed' });
      alert(`✅ CIERRE EXITOSO\n\nDinero Esperado: ${result.expected_cash} Gs`);
      setCurrentShift(null); setShowCloseModal(false); setFinalAmount(""); setOutflows("");
    } catch (error) { 
        if(error.message.includes("404")) {
           await db.shifts.delete(currentShift.local_id);
           setCurrentShift(null); window.location.reload(); return;
        }
        alert(`❌ Error durante el cierre: ${error.message}`); 
    }
  };

  const filteredVariants = catalog.filter(p => { 
    return (selectedCategory === 'Todas' || p.category_name === selectedCategory) && 
           (p.name.toLowerCase().includes(searchQuery.toLowerCase()) || p.barcode?.includes(searchQuery)); 
  });

  const groupedCatalog = Object.values(filteredVariants.reduce((acc, variant) => {
    if (!acc[variant.template_id]) acc[variant.template_id] = { id: variant.template_id, name: variant.name, category_id: variant.category_id, variants: [] };
    acc[variant.template_id].variants.push(variant);
    return acc;
  }, {}));

  const handleSelectItem = (index) => { setSelectedItemIndex(index); setNumpadMode('qty'); setIsTypingNew(true); };

  const addProductToCart = (product) => {
    if (!currentShift) { alert("⚠️ Abre el Turno primero."); setShowShiftModal(true); return; }
    playBeep('success'); 
    
    addToCart(product); 
    
    if (customer && customer.price_list_id && priceLists.length > 0) {
        const pl = priceLists.find(p => p.id === customer.price_list_id);
        
        if (pl && pl.is_active) {
            let rule = pl.rules.find(r => r.product_id === product.id);
            if (!rule) rule = pl.rules.find(r => r.category_id === product.category_id);
            if (!rule) rule = pl.rules.find(r => !r.product_id && !r.category_id);

            if (rule) {
                if (rule.compute_type === 'discount' && rule.discount_percentage > 0) {
                    applyDiscount(product.id, rule.discount_percentage);
                } else if (rule.compute_type === 'fixed' && rule.fixed_price !== null) {
                    updatePrice(product.id, rule.fixed_price);
                }
            }
        }
    }

    setSelectedItemIndex(cart.length); 
    setNumpadMode('qty'); 
    setIsTypingNew(true);
    setTimeout(() => { if (orderListRef.current) orderListRef.current.scrollTop = orderListRef.current.scrollHeight; }, 50);
  };

  const handleProductClick = (group) => {
    if (group.variants.length === 1) addProductToCart(group.variants[0]); 
    else { setSelectedProductGroup(group); setShowVariantModal(true); }
  };

  const handleScan = async (e) => {
    if (e.key === 'Enter' && searchQuery.trim() !== '') {
      const product = await db.products.where('barcode').equals(searchQuery.trim()).first();
      if (product) { addProductToCart(product); setSearchQuery(""); } else { playBeep('error'); alert("No encontrado."); }
    }
  };

  const handleNumpadInput = (val) => {
    const targetIdx = selectedItemIndex !== null ? selectedItemIndex : cart.length - 1;
    if (targetIdx < 0 || !cart[targetIdx]) return;
    setSelectedItemIndex(targetIdx);
    const itm = cart[targetIdx];
    if (['qty', 'disc', 'price'].includes(val)) { setNumpadMode(val); setIsTypingNew(true); return; }
    let currentStr = numpadMode === 'qty' ? itm.quantity.toString() : numpadMode === 'disc' ? itm.discount_percentage.toString() : itm.unit_price.toString();
    if (val === '⌫') { currentStr = currentStr.slice(0, -1) || '0'; setIsTypingNew(false); } 
    else if (val === '+/-') { currentStr = (parseFloat(currentStr || '0') * -1).toString(); setIsTypingNew(false); } 
    else if (val === '.') { if (isTypingNew) { currentStr = '0.'; setIsTypingNew(false); } else if (!currentStr.includes('.')) currentStr += '.'; } 
    else { if (isTypingNew) { currentStr = val.toString(); setIsTypingNew(false); } else { currentStr = currentStr === '0' ? val.toString() : currentStr + val.toString(); } }
    const numVal = parseFloat(currentStr || '0');
    
    if (numpadMode === 'qty') updateQuantity(itm.product_id, numVal);
    else if (numpadMode === 'disc') applyDiscount(itm.product_id, numVal > 100 ? 100 : numVal);
    else if (numpadMode === 'price') updatePrice(itm.product_id, numVal);
  };


  const handleFinalizeSale = async () => {
    try {
      const allPayments = [...payments];
      if (amountReceived > 0) allPayments.push({ payment_method_id: paymentMethod, amount: amountReceived, reference_code: paymentReference });
      const validCart = cart.filter(item => item.quantity > 0);
      
      let cajeroId = "CAJERO-DESCONOCIDO";
      if (token) {
        try { cajeroId = JSON.parse(atob(token.split('.')[1])).sub; } 
        catch (error) { console.error(error); }
      }

      const hasCredit = allPayments.some(p => {
         const match = paymentMethods.find(m => m.id === p.payment_method_id);
         return match && match.type === 'credit';
      });
      const saleStatus = hasCredit ? 'pending_payment' : 'paid';

      const record = await saveSaleOffline(customer, validCart, total, cajeroId, allPayments, currentShift.local_id, saleStatus);
      
      const enrichedPayments = allPayments.map(p => {
         const match = paymentMethods.find(m => m.id === p.payment_method_id);
         return { 
             ...p, 
             method_name: match ? match.name : 'Pago' 
         };
      });

      const nombreCajeroReal = localStorage.getItem('userName') || 'Administrador';
      const nombreClienteReal = customer ? (customer.name || customer.full_name) : 'Consumidor Final';
      const docClienteReal = customer ? (customer.document_number || customer.ruc || customer.identification_number) : 'Sin documento';
      
      // 🌟 FIX: Extraemos el UUID real del cliente para no perder la asociación
      const contactIdReal = customer?.id || null;

      await db.sales.update(record.local_id, {
          contact_id: contactIdReal, // 🌟 FIX: Mantiene el UUID del cliente en Dexie
          client_name: nombreClienteReal,
          client_doc: docClienteReal,
          cashier_name: nombreCajeroReal,
          payments: enrichedPayments
      });

      setCompletedSale({ 
          ...record, 
          contact_id: contactIdReal, // 🌟 FIX: Lo inyecta al estado de la venta completada
          client_name: nombreClienteReal,
          client_doc: docClienteReal,
          cashier_name: nombreCajeroReal,
          payments: enrichedPayments,
          changeGiven: change,
          lines: validCart
      });

    } catch (e) { 
      console.error(e);
      alert(`Error crítico al guardar la venta.`); 
    }
  };

  const handleAddPaymentLineOrFinalize = () => {
    if (!isPaymentComplete && amountReceived > 0) {
      
      const selected = paymentMethods.find(m => m.id === paymentMethod);
      
      if (selected && selected.type === 'credit' && !customer) { 
          alert("⚠️ ALERTA: Debes seleccionar un cliente del sistema para poder fiar / vender a crédito."); 
          return; 
      }

      if (selected && selected.requires_reference && (!paymentReference || paymentReference.trim() === "")) { 
          alert(`⚠️ El método "${selected.name}" exige un número de comprobante o referencia.`); 
          return; 
      }

      addPayment(paymentMethod, amountReceived, paymentReference); 
      setAmountReceived(0); 
      setPaymentReference("");
    } else { 
      handleFinalizeSale(); 
    }
  };

  const resetOrder = () => { clearSale(); setSelectedItemIndex(null); setAmountReceived(0); setCompletedSale(null); setPaymentReference(""); setCustomer(null); };

  return {
    isOnline, categories, selectedCategory, setSelectedCategory,
    searchQuery, setSearchQuery, cart, total, selectedItemIndex, handleSelectItem, numpadMode,
    customer, setCustomer, setLineNote,
    currentShift, setCurrentShift, showCamera, setShowCamera, showShiftModal, setShowShiftModal,
    showCustomerModal, setShowCustomerModal, showNoteModal, setShowNoteModal, showCashInOutModal, setShowCashInOutModal, 
    showActionsModal, setShowActionsModal,
    showCloseModal, setShowCloseModal, outflows, setOutflows, finalAmount, setFinalAmount,
    showHistory, setShowHistory, amountReceived, setAmountReceived, paymentMethod, setPaymentMethod,
    paymentReference, setPaymentReference, payments, change, completedSale, setCompletedSale,
    orderListRef, groupedCatalog, remaining, isPaymentComplete, removePayment, paymentMethods, 
    addProductToCart, handleProductClick, handleScan, handleNumpadInput, handleAddPaymentLineOrFinalize, 
    handleOpenShift, processCloseShift, handleFinalizeSale, resetOrder, removeFromCart,
    showVariantModal, setShowVariantModal, selectedProductGroup, setSelectedProductGroup,
    handleCashMove, activePosConfig, setActivePosConfig
  };
};