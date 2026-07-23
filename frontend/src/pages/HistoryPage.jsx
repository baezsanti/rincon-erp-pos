// ==============================================================================
// ARCHIVO: src/pages/HistoryPage.jsx
// DESCRIPCIÓN: Panel de Historial de Ventas Reactivo (Eventos Nativos)
// ==============================================================================

import React, { useState, useEffect } from 'react';
import { db } from '../shared/db/database';
import { ReceiptPreview } from '../features/pos/components/ReceiptPreview';
import { RefundModal } from '../features/pos/components/RefundModal';

const HistoryPage = () => {
  const [sales, setSales] = useState([]);
  const [selectedSale, setSelectedSale] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [saleToRefund, setSaleToRefund] = useState(null);

  useEffect(() => {
    const loadSales = async () => {
      const allSales = await db.sales.orderBy('created_at').reverse().toArray();
      setSales(allSales);
    };
    
    loadSales();
    window.addEventListener('sync-completed', loadSales);
    return () => { window.removeEventListener('sync-completed', loadSales); };
  }, []);

  const filteredSales = sales.filter(s => 
    s.invoice_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.client_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const processRefund = async (itemsToRefund, totalToRefund) => {
    try {
      const activeShift = await db.shifts.where('status').equals('open').first();
      if (!activeShift) {
        alert("⚠️ No puedes procesar devoluciones sin un Turno de Caja abierto.");
        return;
      }

      const refundId = `REFUND-${Date.now()}`;
      const idempotencyKey = `IDEMP-${Date.now()}`;

      const negativeLines = itemsToRefund.map(item => ({
        product_id: item.product_id || item.id,
        name: item.name || item.product_name,
        qty: -Math.abs(item.refund_qty), 
        unit_price: Number(item.unit_price || item.price),
        subtotal: -Math.abs(item.refund_qty * (item.unit_price || item.price)),
        discount_percentage: 0
      }));

      const refundRecord = {
        id: refundId,
        local_id: refundId,
        idempotency_key: idempotencyKey,
        session_id: activeShift.local_id,
        contact_id: saleToRefund.contact_id,
        client_name: saleToRefund.client_name,
        client_doc: saleToRefund.client_doc,
        cashier_name: localStorage.getItem('userName') || 'Administrador',
        invoice_number: `NC-${refundId.split('-')[1]}`, 
        // 🔴 FIX BUG 0.1: Unificado el nombre con el backend
        order_type: "credit_note", 
        global_note: `Reembolso del ticket ${saleToRefund.invoice_number}`,
        status: 'refunded',
        sync_status: 'pending',
        synced: 0,
        total_amount: -Math.abs(totalToRefund), 
        items: negativeLines,
        payments: [{
          payment_method_id: saleToRefund.payments?.[0]?.payment_method_id || 'cash',
          method_name: 'Efectivo (Devolución)',
          amount: -Math.abs(totalToRefund)
        }],
        created_at: new Date().toISOString()
      };

      await db.sales.add(refundRecord);
      const allSales = await db.sales.orderBy('created_at').reverse().toArray();
      setSales(allSales);
      
      setSaleToRefund(null);
      setSelectedSale(refundRecord); 

    } catch (error) {
      console.error("Error al procesar reembolso:", error);
      alert("Error crítico al generar la devolución.");
    }
  };

  if (selectedSale) {
    return (
      <div className="relative w-full h-full bg-white z-[100] animate-in slide-in-from-right-8 duration-300">
        <button 
          onClick={() => setSelectedSale(null)}
          className="absolute top-6 left-6 z-[110] px-6 py-3 bg-gray-800 text-white font-bold rounded-xl shadow-2xl hover:bg-gray-700 transition-colors flex items-center gap-3 hover:-translate-x-1 print:hidden"
        >
          <span className="text-xl">←</span> Volver al Historial
        </button>
        
        <ReceiptPreview 
          completedSale={selectedSale} 
          customer={selectedSale.customer || { name: selectedSale.client_name, document_number: selectedSale.client_doc }} 
          cashierName={selectedSale.cashier_name} 
          onNewOrder={() => setSelectedSale(null)} 
          
          onRefund={(sale) => {
             if (sale.order_type === 'credit_note' || sale.order_type === 'pos_refund') {
                alert("No puedes reembolsar una Nota de Devolución.");
                return;
             }
             setSaleToRefund(sale);
          }}
        />

        {saleToRefund && (
          <RefundModal 
            sale={saleToRefund} 
            onClose={() => setSaleToRefund(null)} 
            onConfirm={processRefund} 
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#F9F9F9] font-sans">
      <div className="flex items-center justify-between px-6 py-4 bg-white border-b border-gray-200">
        <h2 className="text-2xl font-black text-gray-800">📜 Historial Local de Órdenes</h2>
        
        <div className="flex items-center bg-gray-100 rounded-md px-4 py-2 border border-transparent focus-within:border-[#714B67] focus-within:bg-white transition-all w-80">
          <span className="text-gray-400 mr-2">🔍</span>
          <input 
            type="text" 
            placeholder="Buscar por Ticket (FAC-) o Cliente..." 
            className="bg-transparent outline-none w-full text-sm font-medium"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button onClick={() => setSearchTerm("")} className="text-gray-400 hover:text-gray-600 font-bold ml-2">×</button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-xs uppercase tracking-wider text-gray-500 font-bold">
                <th className="p-4 w-48">Referencia / Ticket</th>
                <th className="p-4">Fecha y Hora</th>
                <th className="p-4">Cliente</th>
                <th className="p-4 text-right">Total (Gs)</th>
                <th className="p-4 text-center">Estado Sinc.</th>
                <th className="p-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan="6" className="p-8 text-center text-gray-400 font-medium">
                    No se encontraron ventas en el historial local.
                  </td>
                </tr>
              ) : (
                filteredSales.map((sale) => (
                  <tr key={sale.local_id} className="hover:bg-blue-50/50 transition-colors group">
                    <td className="p-4">
                      <div className="font-black text-gray-900 text-sm">
                        {sale.invoice_number || 'Pendiente'}
                      </div>
                      <div className="font-mono text-[10px] text-gray-400 mt-1">
                        Ref: {sale.local_id?.split('-')[0].toUpperCase() || 'N/A'}
                      </div>
                    </td>
                    <td className="p-4 text-sm text-gray-600 font-medium">
                      {new Date(sale.created_at).toLocaleString('es-PY', { 
                        day: '2-digit', month: 'short', year: 'numeric', 
                        hour: '2-digit', minute:'2-digit' 
                      })}
                    </td>
                    <td className="p-4 text-sm font-bold text-gray-800">
                      {sale.client_name || "Consumidor Final"}
                    </td>
                    <td className="p-4 text-sm font-black text-gray-900 text-right">
                      {(sale.total_amount || sale.total || 0).toLocaleString('es-PY')}
                    </td>
                    <td className="p-4 text-center">
                      {sale.synced === 1 ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-800 transition-all">
                          Sincronizado
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-yellow-100 text-yellow-800 transition-all">
                          Pendiente
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-center">
                      <button 
                        onClick={() => setSelectedSale(sale)}
                        className="px-4 py-2 bg-gray-100 text-gray-700 hover:bg-[#714B67] hover:text-white font-bold rounded text-xs transition-colors shadow-sm"
                      >
                        Ver Factura
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default HistoryPage;