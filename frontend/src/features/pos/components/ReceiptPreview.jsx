// ==============================================================================
// ARCHIVO: src/features/pos/components/ReceiptPreview.jsx
// DESCRIPCIÓN: Pantalla de finalización (Con fixes de rutas y Token 401).
// ==============================================================================
import React, { useState } from 'react';
import html2canvas from 'html2canvas';

// 🌟 FIX DE RUTAS: Subimos 3 niveles para encontrar las carpetas "shared" y "utils"
import { apiFetch } from '../../../shared/api/apiClient';
import { printTicketReal } from '../../../shared/utils/printerManager';

export const ReceiptPreview = ({ completedSale, customer, cashierName, onNewOrder, onRefund, token }) => {
  const [phoneNumber, setPhoneNumber] = useState(customer?.phone || "");
  const [isSending, setIsSending] = useState(false);

  const handleSendWhatsApp = async () => {
    if (!phoneNumber || phoneNumber.trim().length < 8) {
      alert("Por favor ingresa un número de teléfono válido (Ej: 595981234567).");
      return;
    }

    setIsSending(true);

    try {
      const ticketElement = document.getElementById("ticket-capture");
      let base64Image = null;
      
      if (ticketElement) {
        const canvas = await html2canvas(ticketElement, { scale: 2 });
        base64Image = canvas.toDataURL("image/png");
      }

      // 🌟 Usamos el cliente unificado (apiFetch) que maneja automáticamente el Token y el 401
      await apiFetch('/pos/send-whatsapp-receipt', {
        method: 'POST',
        body: JSON.stringify({
          phone_number: phoneNumber,
          contact_id: customer?.id || null,
          ticket_data: completedSale,
          ticket_image_base64: base64Image
        })
      });

      alert("✅ Recibo enviado exitosamente por WhatsApp.");
    } catch (error) {
      alert(`❌ Error al enviar: ${error.message}`);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-start pt-16 pb-8 px-4 bg-[#F3F4F6] fixed inset-0 z-[9999] overflow-y-auto w-full h-full">
      
      <div id="ticket-capture" className="bg-white p-8 w-full max-w-sm mb-6 font-mono text-sm border-t-8 border-[#714B67] shadow-lg shrink-0 relative">
        {completedSale.order_type === 'credit_note' && (
           <div className="absolute top-4 left-4 bg-red-100 text-red-700 font-bold px-2 py-1 text-xs rounded border border-red-200 uppercase">
              Nota de Devolución
           </div>
        )}
        <div className="text-center mb-6 mt-4">
          <h2 className="text-2xl font-black text-gray-800 uppercase">Rincón ERP</h2>
          <p className="text-gray-500 mt-1">Ticket Nro: {completedSale.invoice_number}</p>
          <p className="text-gray-500">Fecha: {new Date().toLocaleDateString()} {new Date().toLocaleTimeString()}</p>
        </div>

        <div className="border-b border-dashed border-gray-300 pb-4 mb-4">
          <p><strong>Cliente:</strong> {completedSale.client_name}</p>
          <p><strong>Doc:</strong> {completedSale.client_doc}</p>
          <p><strong>Cajero:</strong> {cashierName}</p>
        </div>

        <div className="space-y-2 mb-4">
          {(completedSale.lines || completedSale.items || []).map((line, idx) => {
            const qty = line.quantity || line.qty;
            const displayName = line.product?.name || line.name || line.product_name || "Producto sin nombre";
            return (
              <div key={idx} className="flex justify-between">
                <span className={qty < 0 ? 'text-red-500' : ''}>{qty}x {displayName}</span>
                <span className={`font-bold ${qty < 0 ? 'text-red-500' : ''}`}>{(line.subtotal).toLocaleString()} Gs</span>
              </div>
            );
          })}
        </div>

        <div className="border-t border-dashed border-gray-300 pt-4 flex justify-between text-lg font-black">
          <span>TOTAL:</span>
          <span className={completedSale.total_amount < 0 ? 'text-red-500' : ''}>{completedSale.total_amount.toLocaleString()} Gs</span>
        </div>
      </div>

      <div className="w-full max-w-sm bg-white p-5 rounded shadow-lg border border-gray-200 shrink-0 mb-10">
        <label className="block text-xs font-bold text-gray-500 uppercase mb-3">Enviar ticket digital</label>
        <div className="flex gap-2 mb-4">
          <input 
            type="text" 
            placeholder="Nro WhatsApp (Ej: 595981234567)" 
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            className="flex-1 p-3 border border-gray-300 rounded outline-none focus:border-[#714B67] bg-gray-50 font-bold text-gray-700"
          />
          <button 
            onClick={handleSendWhatsApp}
            disabled={isSending}
            className="px-6 bg-[#25D366] text-white font-black rounded hover:bg-[#1EBE57] transition-colors disabled:opacity-50 flex items-center justify-center min-w-[100px] shadow-sm"
          >
            {isSending ? 'Enviando...' : 'Enviar'}
          </button>
        </div>

        <div className="flex gap-2">
            <button 
              onClick={onNewOrder} 
              className="flex-1 py-4 bg-gray-800 text-white font-black rounded hover:bg-gray-900 transition-colors shadow-sm mt-2"
            >
              Nueva Venta
            </button>
            
            {/* Botón físico conectado al motor ESC/POS */}
            <button 
              onClick={() => printTicketReal(
                  completedSale, 
                  { name: "El Rincón del Sabor", ruc: "80000000-0", address: "Itaugua, Central", phone: "0981xxx", footerMessage: "¡Gracias por su compra!" },
                  { printer_transport: 'usb' } // Le decimos al manager que por defecto intente por USB
              )} 
              className="py-4 px-4 bg-gray-200 text-gray-700 font-black rounded hover:bg-gray-300 transition-colors shadow-sm mt-2"
              title="Imprimir Ticket Térmico"
            >
              🖨️
            </button>

            {onRefund && (
                <button 
                  onClick={() => onRefund(completedSale)} 
                  className="py-4 px-4 bg-red-100 text-red-600 font-black rounded hover:bg-red-200 transition-colors shadow-sm mt-2"
                  title="Procesar Devolución"
                >
                  ↩️
                </button>
            )}
        </div>
      </div>

    </div>
  );
};