// ==============================================================================
// ARCHIVO: src/features/inventory/components/CategoryForm.jsx
// ==============================================================================
import React, { useState } from 'react';
import { useInventoryLogic } from '../hooks/useInventoryLogic';

export const CategoryForm = () => {
  const { createCategory, isLoading } = useInventoryLogic();
  const [formData, setFormData] = useState({ name: '', description: '' });
  const [message, setMessage] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);
    
    if (!formData.name) {
      setMessage({ type: 'error', text: 'El nombre es obligatorio.' });
      return;
    }

    const result = await createCategory(formData);
    
    if (result.success) {
      setMessage({ type: 'success', text: `✅ Categoría "${result.data.name}" creada con éxito.` });
      setFormData({ name: '', description: '' }); // Limpiar formulario
    } else {
      setMessage({ type: 'error', text: `❌ Error: ${result.error}` });
    }
  };

  return (
    <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 max-w-md">
      <h2 className="text-2xl font-black text-gray-800 mb-6">Nueva Categoría</h2>
      
      {message && (
        <div className={`p-4 mb-6 rounded-xl font-bold text-sm ${message.type === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Nombre de Categoría *</label>
          <input 
            type="text" 
            placeholder="Ej: Bebidas, Panadería, Electrónica..." 
            value={formData.name}
            onChange={(e) => setFormData({...formData, name: e.target.value})}
            className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 transition-all text-gray-800 font-medium"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Descripción (Opcional)</label>
          <textarea 
            placeholder="Detalles sobre esta categoría..." 
            value={formData.description}
            onChange={(e) => setFormData({...formData, description: e.target.value})}
            rows="3"
            className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-[#714B67] focus:ring-2 focus:ring-[#714B67]/20 transition-all text-gray-800 resize-none"
          />
        </div>

        <button 
          type="submit" 
          disabled={isLoading}
          className="mt-4 w-full py-4 bg-[#714B67] hover:bg-[#5C3D54] text-white font-black rounded-xl shadow-lg transition-all disabled:opacity-50"
        >
          {isLoading ? 'GUARDANDO...' : 'GUARDAR CATEGORÍA'}
        </button>
      </form>
    </div>
  );
};