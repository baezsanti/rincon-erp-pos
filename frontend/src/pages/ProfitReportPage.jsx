// ==============================================================================
// ARCHIVO: src/pages/ProfitReportPage.jsx
// DESCRIPCIÓN: Reporte Gerencial de Ganancias, Márgenes y Cobros.
// ==============================================================================
import React, { useState, useEffect } from 'react';
import { apiFetch } from '../shared/api/apiClient';

const ProfitReportPage = ({ token, onClose }) => {
  // Por defecto, carga desde el primer día del mes actual
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchReport = async () => {
    setIsLoading(true);
    try {
      // Reutilizamos el endpoint de auditoría del backend
      const res = await apiFetch(`/pos/analytics/audit?start_date=${startDate}&end_date=${endDate}`);
      setData(res);
    } catch (error) {
      console.error("Error cargando reporte:", error);
      alert("Error al cargar los datos.");
    } finally {
      setIsLoading(false);
    }
  };

  // Se recarga automáticamente si cambian las fechas
  useEffect(() => {
    if (token) fetchReport();
  }, [startDate, endDate, token]);

  const formatMoney = (val) => Math.round(val || 0).toLocaleString('es-PY');

  // Función para asignar íconos automáticamente según el nombre del método de pago
  const getIconForMethod = (methodName) => {
    const name = methodName.toLowerCase();
    if (name.includes('efectivo')) return '💵';
    if (name.includes('qr') || name.includes('transf')) return '📲';
    if (name.includes('credit') || name.includes('fiado')) return '📝';
    return '💳';
  };

  return (
    <div className="min-h-screen bg-[#F3F4F6] flex flex-col font-sans text-gray-800 animate-in fade-in duration-300 absolute inset-0 z-50">
      
      {/* HEADER */}
      <header className="bg-white border-b border-gray-300 px-6 py-4 flex items-center justify-between shadow-sm sticky top-0 z-10">
        <div className="flex items-center gap-6">
          <button onClick={onClose} className="text-gray-500 hover:text-gray-800 font-bold transition-colors">
            ← Volver al Dashboard
          </button>
          <div className="flex items-center gap-2">
            <span className="text-2xl">💰</span>
            <h1 className="text-xl font-black text-gray-800">Reporte de Ganancias y Ventas</h1>
          </div>
        </div>
      </header>

      <main className="flex-1 p-6 md:p-8 overflow-auto">
        <div className="max-w-6xl mx-auto space-y-6">
          
          {/* BARRA DE FILTROS DE FECHA */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 flex flex-wrap items-center gap-6">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Desde la fecha</label>
              <input 
                type="date" 
                value={startDate} 
                onChange={(e) => setStartDate(e.target.value)}
                className="p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-[#714B67] font-bold text-gray-700"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">Hasta la fecha</label>
              <input 
                type="date" 
                value={endDate} 
                onChange={(e) => setEndDate(e.target.value)}
                className="p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-[#714B67] font-bold text-gray-700"
              />
            </div>
            <div className="mt-6 flex-1 text-right">
              <button onClick={fetchReport} disabled={isLoading} className="px-8 py-3 bg-[#714B67] text-white font-black rounded-xl hover:bg-[#5C3D54] transition-colors shadow-md disabled:opacity-50">
                {isLoading ? 'Calculando...' : 'Actualizar Reporte'}
              </button>
            </div>
          </div>

          {isLoading || !data ? (
             <div className="flex justify-center items-center h-64"><span className="animate-spin text-5xl">⏳</span></div>
          ) : (
            <div className="space-y-6 animate-in slide-in-from-bottom-4">
              
              {/* TARJETAS PRINCIPALES (KPIs) */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 border-t-4 border-t-blue-500">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Ventas Totales</p>
                  <h3 className="text-3xl font-black text-gray-800 mt-2">{formatMoney(data.ingresos_brutos)} Gs</h3>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 border-t-4 border-t-red-500">
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Costos + Gastos</p>
                  <h3 className="text-3xl font-black text-red-500 mt-2">-{formatMoney(data.costo_mercaderia + data.gastos_operativos)} Gs</h3>
                  <p className="text-[10px] text-gray-400 mt-1">CMV: {formatMoney(data.costo_mercaderia)} | OP: {formatMoney(data.gastos_operativos)}</p>
                </div>

                <div className="bg-green-50 p-6 rounded-2xl shadow-sm border border-green-200 border-t-4 border-t-green-600">
                  <p className="text-xs font-bold text-green-700 uppercase tracking-widest">Ganancia Neta (Limpia)</p>
                  <h3 className="text-3xl font-black text-green-800 mt-2">{formatMoney(data.ganancia_neta)} Gs</h3>
                </div>

                <div className="bg-[#714B67] p-6 rounded-2xl shadow-md border-t-4 border-t-purple-300 text-white">
                  <p className="text-xs font-bold text-purple-200 uppercase tracking-widest">Margen de Ganancia</p>
                  <h3 className="text-4xl font-black mt-2">{data.margen_rentabilidad.toFixed(1)}%</h3>
                </div>

              </div>

              {/* SECCIÓN DE MÉTODOS DE PAGO (EFECTIVO, QR, CRÉDITO) */}
              <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200">
                <h3 className="text-xl font-black text-gray-800 mb-6 border-b pb-4">Desglose por Métodos de Pago</h3>
                
                {Object.keys(data.desglose).length === 0 ? (
                  <p className="text-gray-400 text-center py-8 font-bold">No hay ventas registradas en este periodo.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {Object.entries(data.desglose).map(([methodName, amount], idx) => (
                      <div key={idx} className="bg-gray-50 p-5 rounded-xl border border-gray-200 flex flex-col justify-center items-center text-center hover:bg-gray-100 transition-colors">
                        <span className="text-4xl mb-3">{getIconForMethod(methodName)}</span>
                        <span className="font-bold text-gray-600 text-sm uppercase tracking-wider mb-1">{methodName}</span>
                        <span className="text-xl font-black text-gray-900">{formatMoney(amount)} Gs</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          )}

        </div>
      </main>
    </div>
  );
};

export default ProfitReportPage;