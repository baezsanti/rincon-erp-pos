// ==============================================================================
// ARCHIVO: src/features/pos/components/RefundModal.jsx
// DESCRIPCIÓN: Modal para procesar devoluciones parciales o totales.
// ==============================================================================
import React, { useState } from 'react';

export const RefundModal = ({ sale, onClose, onConfirm }) => {
  // Extraemos las líneas de la venta original
  const originalLines = sale.lines || sale.items || sale.order_lines || [];
  
  // Estado para controlar cuántas unidades se devuelven por cada producto
  const [refundItems, setRefundItems] = useState(
    originalLines.map(item => ({
      ...item,
      qty: item.qty || item.quantity || 1,
      refund_qty: 0 // Empezamos en 0 a devolver
    }))
  );

  const handleIncrement = (index) => {
    const newItems = [...refundItems];
    if (newItems[index].refund_qty < newItems[index].qty) {
      newItems[index].refund_qty += 1;
      setRefundItems(newItems);
    }
  };

  const handleDecrement = (index) => {
    const newItems = [...refundItems];
    if (newItems[index].refund_qty > 0) {
      newItems[index].refund_qty -= 1;
      setRefundItems(newItems);
    }
  };

  const handleSelectAll = () => {
    setRefundItems(refundItems.map(item => ({ ...item, refund_qty: item.qty })));
  };

  // Calcular el total a devolver (se convertirá en negativo más adelante)
  const totalToRefund = refundItems.reduce((sum, item) => sum + (item.refund_qty * (item.unit_price || item.price || 0)), 0);

  const handleSubmit = () => {
    const itemsToRefund = refundItems.filter(item => item.refund_qty > 0);
    if (itemsToRefund.length === 0) {
      alert("Selecciona al menos un producto para devolver.");
      return;
    }
    onConfirm(itemsToRefund, totalToRefund);
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col animate-in zoom-in-95">
        
        <div className="p-6 border-b border-gray-200 bg-red-50 flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-black text-red-600 flex items-center gap-2">
              <span>↩️</span> Reembolsar Ticket
            </h2>
            <p className="text-xs font-bold text-red-400 mt-1 uppercase tracking-wider">
              {sale.invoice_number || sale.local_id}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-red-600 text-2xl font-black">&times;</button>
        </div>

        <div className="p-6 overflow-y-auto max-h-[50vh]">
          <div className="flex justify-end mb-4">
            <button onClick={handleSelectAll} className="text-sm font-bold text-blue-600 hover:text-blue-800 bg-blue-50 px-3 py-1 rounded-lg transition-colors">
              Devolver Todo el Ticket
            </button>
          </div>
          
          <div className="space-y-3">
            {refundItems.map((item, idx) => (
              <div key={idx} className={`flex items-center justify-between p-4 rounded-xl border-2 transition-colors ${item.refund_qty > 0 ? 'border-red-300 bg-red-50/30' : 'border-gray-100 bg-white'}`}>
                <div className="flex-1">
                  <h4 className="font-bold text-gray-800">{item.name || item.product_name}</h4>
                  <p className="text-xs text-gray-500 font-medium mt-1">
                    Comprado: {item.qty} unid. a {(item.unit_price || item.price || 0).toLocaleString()} Gs
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <div className="flex items-center bg-gray-100 rounded-lg p-1">
                    <button onClick={() => handleDecrement(idx)} className="w-8 h-8 rounded bg-white text-gray-600 font-black shadow-sm hover:bg-red-100 hover:text-red-600 transition-colors">-</button>
                    <span className="w-10 text-center font-black text-gray-800">{item.refund_qty}</span>
                    <button onClick={() => handleIncrement(idx)} className="w-8 h-8 rounded bg-white text-gray-600 font-black shadow-sm hover:bg-green-100 hover:text-green-600 transition-colors">+</button>
                  </div>
                  <div className="w-24 text-right font-black text-[#714B67]">
                    {(item.refund_qty * (item.unit_price || item.price || 0)).toLocaleString()} Gs
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 border-t border-gray-200 bg-gray-50 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">Total a Reembolsar</p>
            <p className="text-3xl font-black text-red-600">-{totalToRefund.toLocaleString()} Gs</p>
          </div>
          <div className="flex gap-3">
            <button onClick={onClose} className="px-6 py-4 bg-white border border-gray-300 text-gray-700 font-bold rounded-xl hover:bg-gray-100 transition-colors">
              Cancelar
            </button>
            <button onClick={handleSubmit} disabled={totalToRefund === 0} className="px-8 py-4 bg-red-500 text-white font-black rounded-xl hover:bg-red-600 disabled:opacity-50 transition-colors shadow-lg">
              Confirmar Devolución
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};