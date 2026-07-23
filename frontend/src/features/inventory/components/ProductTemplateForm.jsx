// ==============================================================================
// ARCHIVO: src/features/inventory/components/ProductTemplateForm.jsx
// ==============================================================================
import React, { useState, useEffect } from 'react';
import { useInventoryLogic } from '../hooks/useInventoryLogic';

export const ProductTemplateForm = () => {
  const { createProductTemplate, getCategories, getTaxes, getProductTemplates, isLoading } = useInventoryLogic();
  
  const [categories, setCategories] = useState([]);
  const [taxes, setTaxes] = useState([]);
  const [templateList, setTemplateList] = useState([]);
  
  const [formData, setFormData] = useState({ name: '', description: '', base_price: 0, category_id: '', tax_id: '' });
  const [message, setMessage] = useState(null);

  const loadData = async () => {
    const [cats, txs, tmpls] = await Promise.all([getCategories(), getTaxes(), getProductTemplates()]);
    setCategories(cats);
    setTaxes(txs);
    setTemplateList(tmpls);
    
    // Autoseleccionar el primer elemento si existen
    setFormData(prev => ({
      ...prev,
      category_id: prev.category_id || (cats.length > 0 ? cats[0].id : ''),
      tax_id: prev.tax_id || (txs.length > 0 ? txs[0].id : '')
    }));
  };

  useEffect(() => { loadData(); }, [getCategories, getTaxes, getProductTemplates]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);
    
    if (!formData.name || !formData.category_id || !formData.tax_id) {
      setMessage({ type: 'error', text: 'Nombre, Categoría e Impuesto son obligatorios.' });
      return;
    }

    const payload = { ...formData, base_price: parseFloat(formData.base_price) || 0 };
    const result = await createProductTemplate(payload);
    
    if (result.success) {
      setMessage({ type: 'success', text: `✅ Producto Base creado.` });
      setFormData({ ...formData, name: '', description: '', base_price: 0 });
      loadData(); // Actualizar la tabla
    } else {
      setMessage({ type: 'error', text: `❌ ${result.error}` });
    }
  };

  return (
    <div className="flex flex-col xl:flex-row gap-6 w-full max-w-7xl">
      {/* FORMULARIO */}
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 flex-1 h-max">
        <h2 className="text-2xl font-black text-gray-800 mb-6">Nuevo Producto Base</h2>
        {message && <div className={`p-4 mb-6 rounded-xl font-bold text-sm ${message.type === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>{message.text}</div>}

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Nombre del Producto *</label>
            <input type="text" placeholder="Ej: Gaseosa Cola..." value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-[#714B67]" required />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Categoría *</label>
              <select value={formData.category_id} onChange={(e) => setFormData({...formData, category_id: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-[#714B67]" required>
                <option value="">Seleccione...</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Impuesto *</label>
              <select value={formData.tax_id} onChange={(e) => setFormData({...formData, tax_id: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-[#714B67]" required>
                <option value="">Seleccione...</option>
                {taxes.map(t => <option key={t.id} value={t.id}>{t.name} ({t.rate}%)</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Precio Base de Venta</label>
            <input type="number" value={formData.base_price} onChange={(e) => setFormData({...formData, base_price: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-[#714B67]" />
          </div>

          <button type="submit" disabled={isLoading} className="mt-4 w-full py-4 bg-[#714B67] hover:bg-[#5C3D54] text-white font-black rounded-xl transition-all disabled:opacity-50">
            {isLoading ? 'GUARDANDO...' : 'GUARDAR PRODUCTO BASE'}
          </button>
        </form>
      </div>

      {/* TABLA GET */}
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 flex-1">
        <h2 className="text-xl font-black text-gray-800 mb-4">Productos Base Registrados</h2>
        <div className="overflow-x-auto max-h-[500px]">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-500 uppercase sticky top-0">
              <tr>
                <th className="p-3">Nombre</th>
                <th className="p-3">Precio Base</th>
                <th className="p-3 text-right">ID</th>
              </tr>
            </thead>
            <tbody>
              {templateList.length === 0 ? <tr><td colSpan="3" className="p-4 text-center text-gray-400">Sin registros</td></tr> : null}
              {templateList.map(tmpl => (
                <tr key={tmpl.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="p-3 font-bold text-gray-800">{tmpl.name}</td>
                  <td className="p-3 text-green-600 font-bold">{tmpl.base_price?.toLocaleString() || 0} Gs</td>
                  <td className="p-3 text-right text-xs text-gray-400 font-mono">{tmpl.id.split('-')[0]}...</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};