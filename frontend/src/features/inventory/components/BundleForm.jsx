// ==============================================================================
// ARCHIVO: src/features/inventory/components/BundleForm.jsx
// DESCRIPCIÓN: Creador de Combos y Recetas (Lista de Materiales - BOM).
// ==============================================================================
import React, { useState, useEffect } from 'react';
import { useInventoryLogic } from '../hooks/useInventoryLogic';

export const BundleForm = () => {
  const { getProductVariants, addBundleLine, getBundleLines, removeBundleLine, isLoading } = useInventoryLogic();
  
  const [variants, setVariants] = useState([]);
  const [parentId, setParentId] = useState('');
  const [bundleLines, setBundleLines] = useState([]);
  
  const [compId, setCompId] = useState('');
  const [qty, setQty] = useState(1);

  // Cargar todos los productos disponibles
  useEffect(() => {
    const loadProducts = async () => {
      const data = await getProductVariants();
      setVariants(data || []);
    };
    loadProducts();
  }, [getProductVariants]);

  // Si cambia el producto padre, cargar sus componentes
  useEffect(() => {
    if (parentId) {
      loadLines(parentId);
    } else {
      setBundleLines([]);
    }
  }, [parentId]);

  const loadLines = async (pId) => {
    const lines = await getBundleLines(pId);
    setBundleLines(lines || []);
  };

  const handleAddLine = async (e) => {
    e.preventDefault();
    if (!parentId || !compId || qty <= 0) return alert("Verifica los datos seleccionados.");
    if (parentId === compId) return alert("Un producto no puede ser componente de sí mismo.");

    const res = await addBundleLine({
      parent_product_id: parentId,
      component_product_id: compId,
      quantity: parseFloat(qty)
    });

    if (res.success) {
      setCompId('');
      setQty(1);
      loadLines(parentId);
    } else {
      alert("Error: " + res.error);
    }
  };

  const handleRemoveLine = async (bundleId) => {
    if (!window.confirm("¿Seguro que deseas quitar este componente del combo?")) return;
    const res = await removeBundleLine(bundleId);
    if (res.success) {
      loadLines(parentId);
    } else {
      alert("Error al eliminar: " + res.error);
    }
  };

  // Helpers para obtener nombres en base al ID
  const getProductName = (id) => {
    const prod = variants.find(v => v.id === id);
    return prod ? `${prod.template?.name} ${prod.sku ? `(${prod.sku})` : ''}` : 'Producto Desconocido';
  };

  return (
    <div className="flex flex-col xl:flex-row gap-6 w-full max-w-6xl">
      
      {/* SECCIÓN IZQUIERDA: SELECCIÓN DEL COMBO (PADRE) */}
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 xl:w-1/3 h-max">
        <h2 className="text-2xl font-black text-gray-800 mb-2">🔗 Combos y Recetas</h2>
        <p className="text-xs text-gray-500 font-bold uppercase tracking-wider mb-6">Lista de Materiales (BOM)</p>
        
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">Selecciona el Producto Final (Combo) *</label>
            <select 
              value={parentId} 
              onChange={(e) => setParentId(e.target.value)} 
              className="w-full p-3 bg-gray-50 border border-gray-300 rounded-xl outline-none focus:border-[#714B67] font-bold text-gray-700"
            >
              <option value="">Seleccionar Combo...</option>
              {variants.map(v => (
                <option key={v.id} value={v.id}>{v.template?.name} {v.sku ? `[${v.sku}]` : ''}</option>
              ))}
            </select>
            <p className="text-[10px] text-gray-400 mt-2">
              Al vender este producto en caja, se descontarán los componentes de la lista de abajo automáticamente.
            </p>
          </div>
        </div>
      </div>

      {/* SECCIÓN DERECHA: GESTIÓN DE COMPONENTES */}
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 flex-1">
        
        {!parentId ? (
           <div className="h-full flex flex-col items-center justify-center text-gray-400 min-h-[300px]">
              <span className="text-5xl mb-4">👈</span>
              <p className="text-lg font-bold">Selecciona un Producto Combo a la izquierda</p>
           </div>
        ) : (
           <div className="animate-in fade-in">
              <h3 className="text-xl font-black text-[#714B67] mb-6 border-b pb-4">
                Componentes de: {getProductName(parentId)}
              </h3>

              {/* Formulario para agregar componente */}
              <form onSubmit={handleAddLine} className="flex gap-3 mb-6 bg-gray-50 p-4 rounded-xl border border-gray-200">
                <div className="flex-1">
                  <select 
                    required 
                    value={compId} 
                    onChange={(e) => setCompId(e.target.value)} 
                    className="w-full p-3 bg-white border border-gray-300 rounded-lg outline-none focus:border-[#714B67] text-sm font-semibold"
                  >
                    <option value="">Buscar componente (Materia Prima)...</option>
                    {variants.filter(v => v.id !== parentId).map(v => (
                      <option key={v.id} value={v.id}>{v.template?.name} {v.sku ? `[${v.sku}]` : ''}</option>
                    ))}
                  </select>
                </div>
                <div className="w-32">
                  <input 
                    required 
                    type="number" 
                    min="0.01" step="0.01" 
                    placeholder="Cant." 
                    value={qty} 
                    onChange={(e) => setQty(e.target.value)} 
                    className="w-full p-3 bg-white border border-gray-300 rounded-lg outline-none focus:border-[#714B67] text-center font-bold" 
                  />
                </div>
                <button 
                  type="submit" 
                  disabled={isLoading} 
                  className="px-6 py-3 bg-[#714B67] hover:bg-[#5C3D54] text-white font-black rounded-lg transition-colors disabled:opacity-50"
                >
                  {isLoading ? '...' : '+ Agregar'}
                </button>
              </form>

              {/* Lista de Componentes Actuales */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-gray-500 uppercase text-xs font-bold border-b border-gray-200">
                    <tr>
                      <th className="p-4">Materia Prima / Componente</th>
                      <th className="p-4 text-center">Cantidad a Descontar</th>
                      <th className="p-4 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {bundleLines.length === 0 ? (
                      <tr>
                        <td colSpan="3" className="p-8 text-center text-gray-400 font-medium border-b border-gray-100">
                          Este combo no tiene componentes. Es un producto simple.
                        </td>
                      </tr>
                    ) : (
                      bundleLines.map(line => (
                        <tr key={line.id} className="hover:bg-gray-50 transition-colors">
                          <td className="p-4 font-bold text-gray-800">
                            {getProductName(line.component_product_id)}
                          </td>
                          <td className="p-4 text-center font-black text-[#714B67] text-base">
                            {line.quantity} <span className="text-xs font-normal text-gray-500">Unidades</span>
                          </td>
                          <td className="p-4 text-right">
                            <button 
                              onClick={() => handleRemoveLine(line.id)} 
                              className="text-red-400 hover:text-red-600 font-bold px-3 py-1 bg-red-50 rounded"
                            >
                              Eliminar
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              
           </div>
        )}
      </div>
    </div>
  );
};