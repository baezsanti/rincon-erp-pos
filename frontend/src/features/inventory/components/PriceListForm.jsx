// ==============================================================================
// ARCHIVO: src/features/inventory/components/PriceListForm.jsx
// DESCRIPCIÓN: Creador de Listas de Precios y Reglas de Tarifas.
// ==============================================================================
import React, { useState, useEffect } from 'react';
import { useInventoryLogic } from '../hooks/useInventoryLogic';

export const PriceListForm = () => {
  const { getCategories, getProductVariants, getPriceLists, createPriceList, deletePriceList, isLoading } = useInventoryLogic();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [priceLists, setPriceLists] = useState([]);

  const [formData, setFormData] = useState({ name: '', is_active: true, rules: [] });

  const loadData = async () => {
      const [cats, prods, pls] = await Promise.all([getCategories(), getProductVariants(), getPriceLists()]);
      setCategories(cats || []);
      setProducts(prods || []);
      setPriceLists(pls || []);
  };

  useEffect(() => { loadData(); }, []);

  const handleAddRule = () => {
      setFormData({
          ...formData,
          rules: [...formData.rules, { apply_on: 'global', compute_type: 'discount', target_id: '', amount: 0 }]
      });
  };

  const handleRuleChange = (index, field, value) => {
      const newRules = [...formData.rules];
      newRules[index][field] = value;
      if (field === 'apply_on') newRules[index].target_id = '';
      setFormData({ ...formData, rules: newRules });
  };

  const handleRemoveRule = (index) => {
      const newRules = [...formData.rules];
      newRules.splice(index, 1);
      setFormData({ ...formData, rules: newRules });
  };

  const handleSubmit = async (e) => {
      e.preventDefault();
      if (!formData.name) return alert("El nombre es obligatorio");

      const payload = {
          name: formData.name,
          is_active: formData.is_active,
          rules: formData.rules.map(r => ({
              product_id: r.apply_on === 'product' ? r.target_id : null,
              category_id: r.apply_on === 'category' ? r.target_id : null,
              compute_type: r.compute_type,
              discount_percentage: r.compute_type === 'discount' ? parseFloat(r.amount) : 0,
              fixed_price: r.compute_type === 'fixed' ? parseFloat(r.amount) : null,
              min_quantity: 1
          }))
      };

      const res = await createPriceList(payload);
      if (res.success) {
          alert("✅ Tarifa creada con éxito");
          setFormData({ name: '', is_active: true, rules: [] });
          loadData();
      } else {
          alert(`❌ Error: ${res.error}`);
      }
  };

  const handleDelete = async (id) => {
      if(!window.confirm("¿Eliminar esta tarifa?")) return;
      const res = await deletePriceList(id);
      if (res.success) loadData();
      else alert("Error al eliminar");
  };

  return (
    <div className="flex flex-col xl:flex-row gap-6 w-full max-w-7xl h-full">
      {/* FORMULARIO */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 xl:w-1/2 overflow-y-auto">
        <h2 className="text-2xl font-black text-gray-800 mb-6">🏷️ Nueva Tarifa</h2>
        
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Nombre de la Lista (Ej: Mayoristas) *</label>
            <input required type="text" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-[#714B67]" />
          </div>

          <div className="border-t pt-4">
              <div className="flex justify-between items-center mb-4">
                  <h3 className="font-bold text-gray-700">Reglas de Cálculo</h3>
                  <button type="button" onClick={handleAddRule} className="text-[#714B67] font-bold text-sm bg-purple-50 px-3 py-1 rounded hover:bg-purple-100">+ Añadir Regla</button>
              </div>

              <div className="space-y-4">
                  {formData.rules.map((rule, idx) => (
                      <div key={idx} className="p-4 bg-gray-50 border border-gray-200 rounded-lg flex flex-col gap-3 relative">
                          <button type="button" onClick={() => handleRemoveRule(idx)} className="absolute top-2 right-2 text-red-400 hover:text-red-600 font-bold">X</button>
                          
                          <div className="grid grid-cols-2 gap-4">
                              <div>
                                  <label className="text-xs font-bold text-gray-500 uppercase">Aplicar sobre</label>
                                  <select value={rule.apply_on} onChange={(e) => handleRuleChange(idx, 'apply_on', e.target.value)} className="w-full p-2 mt-1 border rounded">
                                      <option value="global">Toda la Tienda</option>
                                      <option value="category">Categoría Específica</option>
                                      <option value="product">Producto Específico</option>
                                  </select>
                              </div>
                              {rule.apply_on !== 'global' && (
                                  <div>
                                      <label className="text-xs font-bold text-gray-500 uppercase">Selección</label>
                                      <select required value={rule.target_id} onChange={(e) => handleRuleChange(idx, 'target_id', e.target.value)} className="w-full p-2 mt-1 border rounded">
                                          <option value="">Elegir...</option>
                                          {rule.apply_on === 'category' 
                                            ? categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)
                                            : products.map(p => <option key={p.id} value={p.id}>{p.template?.name}</option>)
                                          }
                                      </select>
                                  </div>
                              )}
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                              <div>
                                  <label className="text-xs font-bold text-gray-500 uppercase">Cálculo</label>
                                  <select value={rule.compute_type} onChange={(e) => handleRuleChange(idx, 'compute_type', e.target.value)} className="w-full p-2 mt-1 border rounded">
                                      <option value="discount">Descuento (%)</option>
                                      <option value="fixed">Precio Fijo (Gs)</option>
                                  </select>
                              </div>
                              <div>
                                  <label className="text-xs font-bold text-gray-500 uppercase">Monto / Porcentaje</label>
                                  <input required type="number" step="0.01" value={rule.amount} onChange={(e) => handleRuleChange(idx, 'amount', e.target.value)} className="w-full p-2 mt-1 border rounded text-right font-bold text-[#714B67]" />
                              </div>
                          </div>
                      </div>
                  ))}
                  {formData.rules.length === 0 && <p className="text-xs text-gray-400 text-center">No hay reglas. Agrega una para dar descuentos.</p>}
              </div>
          </div>

          <button type="submit" disabled={isLoading} className="w-full py-4 bg-[#714B67] hover:bg-[#5C3D54] text-white font-black rounded-xl shadow-lg disabled:opacity-50">
            {isLoading ? 'Guardando...' : 'Crear Tarifa'}
          </button>
        </form>
      </div>

      {/* LISTA DE TARIFAS */}
      <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 xl:w-1/2 overflow-y-auto">
        <h2 className="text-xl font-black text-gray-800 mb-6">Tarifas Activas</h2>
        <div className="space-y-4">
            {priceLists.length === 0 && <p className="text-gray-400 text-center py-10">No has creado ninguna Tarifa Especial.</p>}
            {priceLists.map(pl => (
                <div key={pl.id} className="p-4 border border-gray-200 rounded-xl hover:shadow-md transition-shadow relative">
                    <button onClick={() => handleDelete(pl.id)} className="absolute top-4 right-4 text-red-400 hover:text-red-600 font-bold text-sm">Eliminar</button>
                    <h3 className="font-black text-lg text-gray-800">{pl.name}</h3>
                    <div className="mt-3 space-y-1">
                        {pl.rules?.map(r => (
                            <p key={r.id} className="text-xs text-gray-600 flex justify-between bg-gray-50 px-2 py-1 rounded">
                                <span>{r.product_id ? 'Un Producto' : r.category_id ? 'Una Categoría' : 'Toda la Tienda'}</span>
                                <span className="font-bold text-[#714B67]">
                                    {r.compute_type === 'discount' ? `-${r.discount_percentage}%` : `Fijo: ${r.fixed_price} Gs`}
                                </span>
                            </p>
                        ))}
                    </div>
                </div>
            ))}
        </div>
      </div>
    </div>
  );
};