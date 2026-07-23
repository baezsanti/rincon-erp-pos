// ==============================================================================
// ARCHIVO: src/features/pos/components/SalesHistoryTable.jsx
// DESCRIPCIÓN: Historial Global del Servidor (Dashboard). 
// ==============================================================================
import React, { useState, useEffect } from 'react';
import { useInventoryLogic } from '../../inventory/hooks/useInventoryLogic';
import { ReceiptPreview } from './ReceiptPreview';

export const SalesHistoryTable = () => {
  const { getSalesHistory } = useInventoryLogic();
  const [sales, setSales] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const [selectedSale, setSelectedSale] = useState(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  useEffect(() => {
    const fetchSales = async () => {
      setIsLoading(true);
      try {
        const response = await getSalesHistory();
        // 🔴 FIX BUG 0.2: Leer la forma anidada { data, total, page... } del backend
        if (response && Array.isArray(response.data)) {
            setSales(response.data);
        } else if (Array.isArray(response)) {
            setSales(response);
        }
      } catch (error) {
        console.error("Error cargando historial del servidor:", error);
      }
      setIsLoading(false);
    };
    fetchSales();
  }, [getSalesHistory]);

  const handleViewDetail = async (sale) => {
    if (sale.lines && sale.lines.length > 0) {
      setSelectedSale(sale);
      return;
    }

    setIsLoadingDetail(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/v1/pos/sales/${sale.id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (res.ok) {
        const fullSaleData = await res.json();
        setSelectedSale(fullSaleData);
      } else {
        setSelectedSale(sale);
      }
    } catch (error) {
      console.error("Error obteniendo el detalle original:", error);
      setSelectedSale(sale);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Desconocida';
    try {
      const date = new Date(dateString);
      return new Intl.DateTimeFormat('es-PY', { dateStyle: 'short', timeStyle: 'short' }).format(date);
    } catch (e) {
      return dateString;
    }
  };

  if (selectedSale) {
    return (
      <div className="relative w-full h-full bg-white z-[100] animate-in slide-in-from-right-8 duration-300">
        <button 
          onClick={() => setSelectedSale(null)}
          className="absolute top-6 left-6 z-[110] px-6 py-3 bg-gray-800 text-white font-bold rounded-xl shadow-2xl hover:bg-gray-700 transition-colors flex items-center gap-3 hover:-translate-x-1"
        >
          <span className="text-xl">←</span> Volver a la Tabla
        </button>

        <ReceiptPreview 
          completedSale={selectedSale} 
          customer={selectedSale.customer} 
          cashierName={selectedSale?.user?.full_name || selectedSale?.cashier_name || 'Cajero'}
          onNewOrder={() => setSelectedSale(null)} 
        />
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto p-8 animate-in fade-in slide-in-from-bottom-4">
      <div className="bg-white rounded-3xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-100 bg-gray-50 flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-black text-gray-800 tracking-tight">Historial Global (Servidor)</h2>
            <p className="text-xs font-bold text-gray-500 mt-1 uppercase tracking-wider">Haz clic en "Ver detalle" para abrir la factura original</p>
          </div>
          <div className="px-4 py-2 bg-blue-100 text-blue-800 rounded-xl font-bold text-sm">
            Total Registros: {sales.length}
          </div>
        </div>

        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="p-12 text-center text-gray-400 font-bold">Descargando historial del servidor...</div>
          ) : sales.length === 0 ? (
            <div className="p-12 text-center text-gray-400">
              <span className="text-4xl block mb-3">📭</span>
              <p>El servidor no tiene ventas registradas.</p>
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-white text-gray-400 uppercase text-xs font-bold border-b border-gray-100">
                <tr>
                  <th className="p-4">Fecha y Hora</th>
                  <th className="p-4">Ticket ID / Ref</th>
                  <th className="p-4 text-right">Monto Total</th>
                  <th className="p-4 text-center">Estado</th>
                  <th className="p-4 text-center">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {sales.map((sale, index) => (
                  <tr key={sale?.id || index} className="hover:bg-blue-50 transition-colors group">
                    <td className="p-4 font-medium text-gray-600">{formatDate(sale?.created_at)}</td>
                    <td className="p-4">
                      <div className="font-black text-gray-900 text-sm">
                        {sale?.invoice_number || 'Borrador'}
                      </div>
                      <div className="font-mono text-[10px] text-gray-400 mt-1">
                        Ref: {sale?.id ? String(sale.id).split('-')[0].toUpperCase() : 'N/A'}
                      </div>
                    </td>
                    <td className="p-4 text-right font-black text-[#714B67] text-base">
                      {(sale?.total_amount || 0).toLocaleString()} Gs
                    </td>
                    <td className="p-4 text-center">
                      <span className={`px-3 py-1 rounded-full text-xs font-black ${
                        sale?.status === 'paid' ? 'bg-green-100 text-green-700' :
                        sale?.status === 'pending_payment' ? 'bg-orange-100 text-orange-700' :
                        sale?.status === 'void' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-700'
                      }`}>
                        {sale?.status === 'paid' ? '✅ Pagado' : sale?.status === 'pending_payment' ? '📝 Crédito (Fiado)' : sale?.status === 'void' ? '❌ Anulado' : sale?.status}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <button 
                        onClick={() => handleViewDetail(sale)}
                        disabled={isLoadingDetail}
                        className="px-4 py-2 text-blue-600 font-bold hover:bg-blue-100 rounded transition-colors disabled:opacity-50"
                      >
                        Ver detalle →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};