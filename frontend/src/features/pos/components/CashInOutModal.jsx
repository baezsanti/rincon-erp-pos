import React, { useState } from 'react';

export const CashInOutModal = ({ onSave, onClose }) => {
  const [type, setType] = useState('in'); 
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  return (
    <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm flex items-center justify-center z-[70] p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md flex flex-col overflow-hidden animate-in zoom-in-95">
        <div className="p-6 bg-gray-900 text-white"><h3 className="text-xl font-black">Ingresos y Retiros</h3></div>
        <div className="p-6 space-y-4">
          <div className="flex gap-2">
            <button onClick={() => setType('in')} className={`flex-1 py-3 font-bold rounded-xl border-2 ${type === 'in' ? 'border-green-500 bg-green-50 text-green-700' : 'border-gray-200 text-gray-400'}`}>⬇️ INGRESO</button>
            <button onClick={() => setType('out')} className={`flex-1 py-3 font-bold rounded-xl border-2 ${type === 'out' ? 'border-red-500 bg-red-50 text-red-700' : 'border-gray-200 text-gray-400'}`}>⬆️ RETIRO</button>
          </div>
          <div>
            <label className="text-xs font-bold text-gray-400 uppercase">Monto (Gs)</label>
            <input type="number" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full p-4 mt-1 bg-gray-50 border-2 border-gray-200 rounded-xl outline-none focus:border-[#714B67] text-2xl font-black text-gray-800" placeholder="0" />
          </div>
          <div>
            <label className="text-xs font-bold text-gray-400 uppercase">Motivo</label>
            <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} className="w-full p-4 mt-1 bg-gray-50 border-2 border-gray-200 rounded-xl outline-none focus:border-[#714B67] font-medium text-gray-800" placeholder="Ej: Pago de agua, Sencillo..." />
          </div>
        </div>
        <div className="p-6 bg-gray-50 border-t flex gap-3">
          <button onClick={onClose} className="flex-1 py-4 bg-gray-200 text-gray-700 font-bold rounded-xl hover:bg-gray-300">CANCELAR</button>
          <button onClick={() => { onSave(type, amount, reason); onClose(); }} disabled={!amount || !reason} className="flex-1 py-4 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 disabled:opacity-50">REGISTRAR</button>
        </div>
      </div>
    </div>
  );
};