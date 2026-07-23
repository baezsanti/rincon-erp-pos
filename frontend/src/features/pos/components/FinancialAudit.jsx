// ==============================================================================
// ARCHIVO: src/features/pos/components/FinancialAudit.jsx
// DESCRIPCIÓN: Generador de Reporte de Auditoría estilo Ticket Térmico.
// ==============================================================================
import React, { useState } from 'react';

export const FinancialAudit = ({ token }) => {
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  
  const [auditData, setAuditData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const fetchAudit = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`/api/v1/pos/analytics/audit?start_date=${startDate}&end_date=${endDate}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setAuditData(data);
      }
    } catch (error) {
      console.error("Error al obtener la auditoría", error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString) => {
    const [y, m, d] = dateString.split('-');
    return `${d}/${m}/${y.slice(-2)}`;
  };

  const formatMoney = (amount) => {
    return Math.round(amount).toLocaleString('es-PY');
  };

  return (
    <div className="w-full font-sans bg-[#f9f7f1] p-4 md:p-6 rounded-xl border border-[#e5e0d8] shadow-inner flex flex-col items-center">
      
      {/* Controles Superiores */}
      <div className="flex flex-wrap items-center justify-center gap-4 mb-6 bg-white p-3 rounded-lg border border-gray-200 shadow-sm w-full max-w-2xl">
        <input 
          type="date" 
          value={startDate} 
          onChange={(e) => setStartDate(e.target.value)}
          className="border border-gray-300 rounded p-2 text-sm font-bold text-gray-700 outline-none focus:border-[#714B67]"
        />
        <input 
          type="date" 
          value={endDate} 
          onChange={(e) => setEndDate(e.target.value)}
          className="border border-gray-300 rounded p-2 text-sm font-bold text-gray-700 outline-none focus:border-[#714B67]"
        />
        <button 
          onClick={fetchAudit}
          disabled={isLoading}
          className="bg-[#3b82f6] hover:bg-[#2563eb] text-white px-8 py-2 rounded text-sm font-bold transition-colors shadow-sm disabled:opacity-50"
        >
          {isLoading ? 'Calculando...' : 'Actualizar'}
        </button>
      </div>

      {/* Papel de Auditoría (Estilo Ticket) */}
      <div className="bg-white p-8 rounded shadow-sm border border-gray-200 w-full max-w-2xl overflow-x-auto">
        {auditData ? (
          <pre className="font-mono text-sm leading-relaxed text-gray-800 whitespace-pre-wrap">
{`AUDITORIA FINANCIERA - EL RINCON DEL SABOR
Periodo: ${formatDate(startDate)} al ${formatDate(endDate)}
=================================================
INGRESOS BRUTOS:         ${formatMoney(auditData.ingresos_brutos).padStart(12)} Gs.
Costo Mercaderia (CMV): -${formatMoney(auditData.costo_mercaderia).padStart(11)} Gs.
Gastos Operativos:      -${formatMoney(auditData.gastos_operativos).padStart(11)} Gs.
-------------------------------------------------
GANANCIA REAL NETA:      ${formatMoney(auditData.ganancia_neta).padStart(12)} Gs.
Margen de Rentabilidad:  ${auditData.margen_rentabilidad.toFixed(1).padStart(12)}%
=================================================
DESGLOSE DE COBROS:
* Efectivo:              ${formatMoney(auditData.desglose['Efectivo'] || 0).padStart(12)} Gs.
* Transferencia:         ${formatMoney(auditData.desglose['Transferencia'] || 0).padStart(12)} Gs.
* Tarjeta / POS:         ${formatMoney(auditData.desglose['Tarjeta / POS'] || (auditData.desglose['Tarjeta'] || 0)).padStart(12)} Gs.
* A Credito:             ${formatMoney(auditData.desglose['Crédito (Fiado)'] || 0).padStart(12)} Gs.
=================================================
ULTIMO ARQUEO: Caja Abierta
=================================================
Generado: ${auditData.generated_at}`}
          </pre>
        ) : (
          <div className="h-64 flex flex-col items-center justify-center text-gray-400 font-mono text-sm gap-4">
            <span className="text-4xl">🖨️</span>
            Selecciona un rango de fechas y presiona Actualizar.
          </div>
        )}
      </div>
    </div>
  );
};