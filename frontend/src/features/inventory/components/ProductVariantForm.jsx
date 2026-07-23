// ==============================================================================
// ARCHIVO: src/features/inventory/components/ProductVariantForm.jsx
// DESCRIPCIÓN: Formulario de Variantes con soporte para Packs/Combos.
// ==============================================================================
import React, { useState, useEffect } from 'react';
import { useInventoryLogic } from '../hooks/useInventoryLogic';

// 🌟 Recibimos las props del Dashboard
export const ProductVariantForm = ({ externalEditVariant, clearExternalEdit }) => {
  const { createProductVariant, updateProductVariant, getProductTemplates, getProductVariants, isLoading } = useInventoryLogic();
  
  const [templates, setTemplates] = useState([]);
  const [variantList, setVariantList] = useState([]);
  const [message, setMessage] = useState(null);
  
  const [editingVariantId, setEditingVariantId] = useState(null);

  const [formData, setFormData] = useState({
    template_id: '', sku: '', barcode: '', extra_price: 0, cost: 0, min_stock_alert: 5, ideal_stock: 20, attribute_value_ids: [],
    is_pack: false, pack_size: 1, parent_product_id: ''
  });

  const loadData = async () => {
    const [tmpls, vars] = await Promise.all([getProductTemplates(), getProductVariants()]);
    setTemplates(tmpls);
    setVariantList(vars);
    if (tmpls.length > 0 && !formData.template_id && !editingVariantId) {
      setFormData(prev => ({ ...prev, template_id: tmpls[0].id }));
    }
  };

  useEffect(() => { loadData(); }, [getProductTemplates, getProductVariants]);

  // 🌟 ESCUCHAMOS SI VIENE UN PRODUCTO DESDE LA TABLA MAESTRA
  useEffect(() => {
    if (externalEditVariant) {
      handleEditClick(externalEditVariant);
      if (clearExternalEdit) clearExternalEdit();
    }
  }, [externalEditVariant, clearExternalEdit]);

  const handleEditClick = (variant) => {
    setEditingVariantId(variant.id);
    setFormData({
      template_id: variant.template_id,
      sku: variant.sku || '',
      barcode: variant.barcode || '',
      extra_price: variant.extra_price || 0,
      cost: variant.cost || 0,
      min_stock_alert: variant.min_stock_alert || 5,
      ideal_stock: variant.ideal_stock || 20,
      attribute_value_ids: [],
      is_pack: variant.is_pack || false,
      pack_size: variant.pack_size || 1,
      parent_product_id: variant.parent_product_id || ''
    });
    setMessage({ type: 'info', text: 'Editando variante. Haz tus cambios y guarda.' });
  };

  const handleCancelEdit = () => {
    setEditingVariantId(null);
    setFormData({
      template_id: templates.length > 0 ? templates[0].id : '', sku: '', barcode: '', extra_price: 0, cost: 0, min_stock_alert: 5, ideal_stock: 20, attribute_value_ids: [],
      is_pack: false, pack_size: 1, parent_product_id: ''
    });
    setMessage(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);

    if (!formData.template_id || !formData.barcode) {
      setMessage({ type: 'error', text: 'El Producto Base y el Código de Barras son obligatorios.' });
      return;
    }

    const payload = {
      ...formData,
      extra_price: parseFloat(formData.extra_price) || 0,
      cost: parseFloat(formData.cost) || 0,
      min_stock_alert: parseInt(formData.min_stock_alert) || 0,
      ideal_stock: parseInt(formData.ideal_stock) || 0,
      pack_size: parseFloat(formData.pack_size) || 1,
      parent_product_id: formData.is_pack && formData.parent_product_id ? formData.parent_product_id : null
    };

    let result;
    if (editingVariantId) {
      result = await updateProductVariant(editingVariantId, payload);
    } else {
      result = await createProductVariant(payload);
    }

    if (result.success) {
      setMessage({ type: 'success', text: editingVariantId ? `✅ Variante actualizada.` : `✅ Variante creada (Barcode: ${payload.barcode}).` });
      handleCancelEdit(); 
      loadData(); 
    } else {
      setMessage({ type: 'error', text: `❌ ${result.error}` });
    }
  };

  return (
    <div className="flex flex-col xl:flex-row gap-6 w-full max-w-7xl">
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 flex-1 h-max">
        <h2 className="text-2xl font-black text-gray-800 mb-6">
          {editingVariantId ? 'Editar Variante' : 'Nueva Variante (Stock)'}
        </h2>
        {message && <div className={`p-4 mb-6 rounded-xl font-bold text-sm ${message.type === 'success' ? 'bg-green-100 text-green-800' : message.type === 'info' ? 'bg-blue-100 text-blue-800' : 'bg-red-100 text-red-800'}`}>{message.text}</div>}

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Producto Base *</label>
            <select value={formData.template_id} onChange={(e) => setFormData({...formData, template_id: e.target.value})} disabled={editingVariantId} className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-[#714B67] disabled:opacity-50 disabled:cursor-not-allowed" required>
              <option value="">Seleccione el producto...</option>
              {templates.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            {editingVariantId && <span className="text-[10px] text-gray-400 mt-1 block">No puedes cambiar la base al editar.</span>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Código de Barras *</label>
              <input type="text" placeholder="Ej: 775..." value={formData.barcode} onChange={(e) => setFormData({...formData, barcode: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-[#714B67]" required />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-2">SKU (Interno)</label>
              <input type="text" value={formData.sku} onChange={(e) => setFormData({...formData, sku: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-[#714B67]" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Costo (Compra)</label>
              <input type="number" value={formData.cost} onChange={(e) => setFormData({...formData, cost: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-[#714B67]" />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Precio Extra (Sobre Base)</label>
              <input type="number" value={formData.extra_price} onChange={(e) => setFormData({...formData, extra_price: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-[#714B67]" />
            </div>
          </div>
          
          <div className="p-4 bg-purple-50 rounded-xl border border-purple-100 mt-2">
            <label className="flex items-center gap-3 cursor-pointer mb-4">
              <input 
                type="checkbox" 
                checked={formData.is_pack}
                onChange={(e) => setFormData({...formData, is_pack: e.target.checked})}
                className="w-5 h-5 text-purple-600 rounded focus:ring-purple-500"
              />
              <span className="font-bold text-gray-800">¿Esta variante es un Pack que contiene otras unidades?</span>
            </label>

            {formData.is_pack && (
              <div className="grid grid-cols-2 gap-4 animate-in fade-in">
                <div>
                  <label className="block text-xs font-bold text-purple-800 uppercase mb-2">Unidades que trae</label>
                  <input type="number" min="2" value={formData.pack_size} onChange={(e) => setFormData({...formData, pack_size: e.target.value})} className="w-full p-3 bg-white border border-purple-200 rounded-xl outline-none focus:border-[#714B67]" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-purple-800 uppercase mb-2">Unidad Base</label>
                  <select value={formData.parent_product_id} onChange={(e) => setFormData({...formData, parent_product_id: e.target.value})} className="w-full p-3 bg-white border border-purple-200 rounded-xl outline-none focus:border-[#714B67]">
                    <option value="">Seleccionar producto suelto...</option>
                    {variantList.filter(v => !v.is_pack).map(v => (
                      <option key={v.id} value={v.id}>{v.template?.name} {v.sku ? `(${v.sku})` : ''}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="flex gap-2 mt-4">
             {editingVariantId && (
               <button type="button" onClick={handleCancelEdit} className="w-1/3 py-4 bg-gray-200 hover:bg-gray-300 text-gray-700 font-black rounded-xl transition-all">
                 CANCELAR
               </button>
             )}
            <button type="submit" disabled={isLoading} className={`flex-1 py-4 ${editingVariantId ? 'bg-blue-600 hover:bg-blue-700' : 'bg-[#714B67] hover:bg-[#5C3D54]'} text-white font-black rounded-xl transition-all disabled:opacity-50`}>
              {isLoading ? 'GUARDANDO...' : (editingVariantId ? 'ACTUALIZAR VARIANTE' : 'GUARDAR VARIANTE')}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 flex-1">
        <h2 className="text-xl font-black text-gray-800 mb-4">Variantes Activas</h2>
        <div className="overflow-x-auto max-h-[500px]">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-500 uppercase sticky top-0">
              <tr>
                <th className="p-3">Producto (Base)</th>
                <th className="p-3">Barcode</th>
                <th className="p-3">Stock</th>
                <th className="p-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody>
              {variantList.length === 0 ? <tr><td colSpan="4" className="p-4 text-center text-gray-400">Sin registros</td></tr> : null}
              {variantList.map(variant => {
                const baseName = variant.template?.name || 'Desconocido';
                
                return (
                  <tr key={variant.id} className={`border-b border-gray-100 hover:bg-gray-50 ${editingVariantId === variant.id ? 'bg-blue-50' : ''}`}>
                    <td className="p-3 font-bold text-gray-800">
                      {baseName} 
                      {variant.is_pack && <span className="ml-2 bg-purple-100 text-purple-800 text-[10px] px-2 py-0.5 rounded-full uppercase">Pack x{variant.pack_size}</span>}
                      <span className="text-xs text-gray-400 font-normal block">{variant.sku || 'Sin SKU'}</span>
                    </td>
                    <td className="p-3 font-mono text-gray-600">{variant.barcode || <span className="text-red-400 italic">Falta Barcode</span>}</td>
                    <td className={`p-3 font-black ${variant.stock_quantity <= variant.min_stock_alert ? 'text-red-500' : 'text-gray-700'}`}>{variant.stock_quantity || 0}</td>
                    <td className="p-3 text-right">
                       <button onClick={() => handleEditClick(variant)} className="text-blue-600 hover:text-blue-800 font-bold px-3 py-1 bg-blue-100 rounded">
                         ✏️ Editar
                       </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};