// ==============================================================================
// ARCHIVO: src/features/inventory/components/TaxForm.jsx
// ==============================================================================
import React, { useState } from 'react';
import { useInventoryLogic } from '../hooks/useInventoryLogic';

export const TaxForm = () => {
  const { createTax, isLoading } = useInventoryLogic();
  
  // Por defecto inicializamos con un IVA del 10% típico en Paraguay
  const [formData, setFormData] = useState({ name: 'IVA 10%', rate: 10, type: 'percentage' });
  const [message, setMessage] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);
    
    if (!formData.name || formData.rate === '') {
      setMessage({ type: 'error', text: 'Nombre y Tasa son obligatorios.' });
      return;
    }

    // Convertimos la tasa a número flotante antes de enviar
    const payload = { ...formData, rate: parseFloat(formData.rate) };
    const result = await createTax(payload);
    
    if (result.success) {
      setMessage({ type: 'success', text: `✅ Impuesto "${result.data.name}" creado con éxito.` });
      setFormData({ name: '', rate: '', type: 'percentage' });
    } else {
      setMessage({ type: 'error', text: `❌ Error: ${result.error}` });
    }
  };

  return (
    <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 max-w-md">
      <h2 className="text-2xl font-black text-gray-800 mb-6">Nuevo Impuesto</h2>
      
      {message && (
        <div className={`p-4 mb-6 rounded-xl font-bold text-sm ${message.type === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Nombre del Impuesto *</label>
          <input 
            type="text" 
            placeholder="Ej: IVA 10%, IVA 5%, Exento" 
            value={formData.name}
            onChange={(e) => setFormData({...formData, name: e.target.value})}
            className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 transition-all text-gray-800 font-medium"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Tasa (%) *</label>
            <input 
              type="number" 
              step="0.01"
              placeholder="10.0" 
              value={formData.rate}
              onChange={(e) => setFormData({...formData, rate: e.target.value})}
              className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-blue-600 transition-all text-gray-800 font-bold"
            />
          </div>
          
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Tipo</label>
            <select 
              value={formData.type}
              onChange={(e) => setFormData({...formData, type: e.target.value})}
              className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-blue-600 transition-all text-gray-800 font-medium"
            >
              <option value="percentage">Porcentaje</option>
              <option value="fixed">Monto Fijo</option>
            </select>
          </div>
        </div>

        <button 
          type="submit" 
          disabled={isLoading}
          className="mt-4 w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl shadow-lg transition-all disabled:opacity-50"
        >
          {isLoading ? 'GUARDANDO...' : 'GUARDAR IMPUESTO'}
        </button>
      </form>
    </div>
  );
};