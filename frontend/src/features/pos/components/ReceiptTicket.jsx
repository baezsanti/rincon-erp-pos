// ==============================================================================
// ARCHIVO: src/features/pos/components/ReceiptTicket.jsx
// DESCRIPCIÓN: Componente puro que renderiza el diseño del ticket térmico.
// (VERSIÓN TICKET INTERNO - Facturación SIFEN oculta temporalmente)
// ==============================================================================
import React from 'react';

export const ReceiptTicket = ({ completedSale }) => {
  if (!completedSale) return null;

  const customerName = completedSale?.client_name || 'Consumidor Final';
  const customerDoc = completedSale?.client_doc || 'Sin documento';
  const printCashier = completedSale?.cashier_name || 'Cajero';
  const invoiceNumber = completedSale?.invoice_number || '00000000';  
  
  const lines = completedSale?.lines || completedSale?.items || completedSale?.order_lines || completedSale?.cart || completedSale?.details || [];  
  const total = completedSale?.total_amount || completedSale?.total || 0;
  const payments = completedSale?.payments || [];
  
  const formattedDate = completedSale?.created_at ? new Date(completedSale.created_at).toLocaleString('es-PY') : new Date().toLocaleString('es-PY');
  const isCredit = payments.some(p => p.type === 'credit_card' || p.method_id === 'credit' || p.method_id === 'transfer');
  const condicionVenta = isCredit ? 'CRÉDITO' : 'CONTADO';

  const isRefund = total < 0 || completedSale?.order_type === 'pos_refund';
  
  // Variables SIFEN (Se mantienen en memoria pero no se dibujan por ahora)
  // const iva10 = isRefund ? 0 : Math.round(Math.abs(total) / 11); 
  // const cdc = completedSale?.sifen_cdc;

  return (
    <div className="bg-white p-8 w-full max-w-md shadow-2xl font-mono text-sm text-gray-800 mx-auto print:shadow-none print:max-w-full print:p-0 print:m-0">
      
      {/* 1. CABECERA DEL LOCAL */}
      <div className="text-center mb-6 mt-2 print:mt-0 flex flex-col items-center">
        <img 
            src="/logo_negativo.png" 
            alt="Logo Rincón del Sabor" 
            className="w-32 object-contain mb-2 print:grayscale print:contrast-200" 
        />
        
        <h2 className="font-black text-xl uppercase tracking-wider">El Rincón del Sabor</h2>
        <p className="text-xs mt-1">Ticket de Venta Interno</p>
        {isRefund && <div className="border border-red-500 text-red-600 font-black uppercase tracking-widest text-sm my-2 py-1">Nota de Devolución</div>}
        
        {/* ELEMENTOS SIFEN OCULTOS
        <p className="text-xs font-bold mt-1">RUC: 80012345-6</p>
        <p className="text-[10px] font-bold mt-1 uppercase">KuDE: Factura Electrónica</p>
        */}
      </div>

      <div className="border-b-2 border-dashed border-gray-400 mb-4"></div>

      {/* 2. DATOS DE LA VENTA Y CLIENTE */}
      <div className="text-xs space-y-1 mb-4">
        <div className="flex justify-between font-bold"><span>CONDICIÓN:</span> <span>{condicionVenta}</span></div>
        <div className="flex justify-between"><span>FECHA:</span> <span>{formattedDate}</span></div>
        
        <div className="mt-3 pt-3 border-t border-gray-200">
          <div className="flex justify-between"><span>CLIENTE:</span> <span className="font-bold truncate max-w-[180px] text-right">{customerName}</span></div>
          {customerDoc !== 'Sin documento' && (
            <div className="flex justify-between"><span>DOC:</span> <span>{customerDoc}</span></div>
          )}
        </div>
      </div>

      <div className="border-b-2 border-dashed border-gray-400 mb-4"></div>

      {/* 3. DETALLE DE PRODUCTOS */}
      <div className="mb-4">
        <div className="flex justify-between text-[10px] font-bold border-b border-gray-300 pb-1 mb-2 text-gray-500">
          <span className="w-10">CANT</span><span className="flex-1">ARTÍCULO</span><span className="w-20 text-right">IMPORTE</span>
        </div>
        {lines.map((line, idx) => {
          const rawQty = line.qty !== undefined ? line.qty : line.quantity !== undefined ? line.quantity : 1;
          const qty = Math.abs(rawQty); 
          const rawPrice = line.price !== undefined ? line.price : line.unit_price !== undefined ? line.unit_price : line.unitPrice !== undefined ? line.unitPrice : 0;
          const price = Math.abs(rawPrice || ((line.subtotal || 0) / qty));              
          return (
            <div key={idx} className="flex justify-between items-start text-[11px] mb-2">
              <span className="w-10 pt-0.5">{qty}</span>
              <span className="flex-1 font-bold pr-2 leading-tight">{line.name || line.product_name}</span>
              <span className="w-20 text-right font-black pt-0.5">{(qty * price).toLocaleString('es-PY')} Gs</span>
            </div>
          )
        })}
      </div>

      <div className="border-b-2 border-dashed border-gray-400 mb-4"></div>

      {/* 4. TOTALES */}
      <div className="space-y-1 mb-5">
        <div className="flex justify-between text-2xl font-black mb-3 text-gray-900">
          <span>TOTAL:</span><span>{Math.abs(total).toLocaleString('es-PY')} Gs</span>
        </div>
        
        {/* DESGLOSE DE IVA OCULTO
        <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 text-[10px] print:bg-transparent print:border-none print:p-0">
          <div className="flex justify-between border-t border-gray-300 mt-1.5 pt-1.5 font-bold text-gray-800"><span>TOTAL IVA (10%):</span> <span>{iva10.toLocaleString('es-PY')} Gs</span></div>
        </div>
        */}
      </div>

      {/* 5. FORMAS DE PAGO */}
      <div className="text-[10px] space-y-1 border-t border-dashed border-gray-400 pt-4">
        <p className="font-bold text-gray-700">PAGADO CON:</p>
        {payments.map((p, i) => (
          <div key={i} className="flex justify-between text-gray-600">
            <span className="uppercase font-bold">{p.method_name || 'EFECTIVO'}</span>
            <span>{Math.abs(p.amount || 0).toLocaleString('es-PY')} Gs</span>
          </div>
        ))}
      </div>

      {/* 6. SECCIÓN SIFEN / DNIT COMPLETAMENTE OCULTA
      <div className="mt-6 pt-4 border-t-2 border-black flex flex-col items-center text-center">
         <p className="text-[11px] font-black uppercase mb-1">Consulte la validez de esta Factura</p>
         ... (código QR y CDC) ...
      </div>
      */}

      {/* 7. PIE DE TICKET (AUDITORÍA INTERNA) */}
      <div className="text-center text-[10px] text-gray-500 mt-6 pt-4 border-t border-gray-200">            
        <p className="font-mono">TICKET REF: {invoiceNumber}</p>
        <p className="font-mono text-black font-bold mt-1">CAJERO: {printCashier}</p>
        <p className="mt-4 font-bold italic text-black">¡Gracias por tu compra!</p>
      </div>

    </div>
  );
};