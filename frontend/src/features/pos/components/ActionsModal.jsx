// ==============================================================================
// ARCHIVO: src/features/pos/components/ActionsModal.jsx
// DESCRIPCIÓN: El menú "⋮" de Odoo que agrupa acciones secundarias.
// ==============================================================================
import React from 'react';

// 🌟 Añadimos las funciones en los props
export const ActionsModal = ({ onClose, onCashInOut, onClearOrder, onGoToHistory }) => {
  const ActionBtn = ({ icon, text, onClick }) => (
    <button onClick={onClick} className="bg-white p-6 rounded shadow-sm border border-gray-200 flex flex-col items-center justify-center gap-3 hover:bg-gray-50 hover:-translate-y-0.5 transition-all">
      <span className="text-3xl">{icon}</span>
      <span className="font-semibold text-gray-700 text-sm text-center">{text}</span>
    </button>
  );

  return (
    <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-sm flex items-center justify-center z-[70] p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl flex flex-col overflow-hidden animate-in zoom-in-95">
        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-white">
          <h3 className="text-lg font-bold text-gray-800">Acciones Adicionales</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-800 text-2xl font-black">×</button>
        </div>
        <div className="p-6 grid grid-cols-2 md:grid-cols-4 gap-4 bg-gray-50/50">
          
          {/* 🌟 Botón 1: Movimientos de Caja */}
          <ActionBtn icon="💵" text="Ingresos / Retiros" onClick={() => { onClose(); onCashInOut(); }} />
          
          {/* 🌟 Botón 2: El atajo para buscar tickets y reembolsar */}
          <ActionBtn icon="↩️" text="Buscar y Reembolsar" onClick={() => { onClose(); onGoToHistory(); }} />
          
          <ActionBtn icon="📋" text="Lista de Precios" onClick={() => alert("Módulo de Precios en desarrollo")} />
          
          {/* 🌟 Botón 3: Vaciar el carrito de compras */}
          <ActionBtn icon="🗑️" text="Cancelar Orden" onClick={() => { 
             if(window.confirm("¿Estás seguro de querer vaciar el carrito actual?")) {
                 onClearOrder();
                 onClose();
             }
          }} />
          
          <ActionBtn icon="ℹ️" text="Información" onClick={() => alert("Versión del Sistema: 1.0. Rincón ERP")} />
        </div>
      </div>
    </div>
  );
};