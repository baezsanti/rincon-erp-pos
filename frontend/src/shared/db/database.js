// ==============================================================================
// ARCHIVO: src/shared/db/database.js
// ==============================================================================
import Dexie from 'dexie';

export const db = new Dexie('RinconERP_POS');

db.version(9).stores({
  products: 'id, name, barcode, category_id', 
  sales: 'local_id, sync_status, created_at, idempotency_key, synced',
  shifts: 'local_id, status, start_time',
  order_drafts: 'id',
  cash_moves: 'id, session_id, type, created_at',
  customers: 'id, name, document_number, phone'
});

export const saveSaleOffline = async (clientName, cartItems, totalAmount, cashierId, paymentsArray, sessionId, saleStatus = 'paid') => {
  
  const generateId = () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return `OFFLINE-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
  };

  const localId = generateId(); 
  const idempotencyKey = generateId(); 

  let seq = parseInt(localStorage.getItem('pos_ticket_seq') || '0') + 1;
  localStorage.setItem('pos_ticket_seq', seq);

  let devicePrefix = localStorage.getItem('device_prefix');
  if (!devicePrefix) {
     devicePrefix = Math.random().toString(36).substring(2, 5).toUpperCase();
     localStorage.setItem('device_prefix', devicePrefix);
  }

  const est = localStorage.getItem('establishment_code') || '001';
  const emi = localStorage.getItem('emission_point_code') || '001';
  const paddedSeq = String(seq).padStart(7, '0');

  const friendlyInvoice = `${est}-${emi}-${paddedSeq}`;

  // 🌟 FIX: Garantizar la extracción del ID del cliente
  const contactIdReal = (clientName && typeof clientName === 'object') ? (clientName.id || clientName.contact_id || null) : null;

  const newSale = {
    id: localId,
    local_id: localId,
    idempotency_key: idempotencyKey,
    session_id: sessionId || null, 
    contact_id: contactIdReal, // 🌟 ID de cliente asegurado
    customer: clientName || null,
    invoice_number: friendlyInvoice,
    payments: paymentsArray.map(pay => ({
      payment_method_id: pay.payment_method_id, 
      amount: Number(pay.amount),
      method_name: pay.method_name || 'Pago',
      reference_code: pay.reference_code || null
    })),
    
    items: cartItems.map(item => ({
      product_id: item.product_id,
      name: item.name, 
      qty: Number(item.quantity), 
      unit_price: Number(item.unit_price),
      subtotal: Number(item.subtotal),
      discount_percentage: Number(item.discount_percentage || 0)
    })),
    
    total_amount: Number(totalAmount),
    status: saleStatus,
    sync_status: 'pending', 
    synced: 0,
    created_at: new Date().toISOString()
  };

  await db.sales.add(newSale);
  return newSale;
};