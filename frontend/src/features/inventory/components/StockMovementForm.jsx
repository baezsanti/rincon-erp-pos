// ==============================================================================
// ARCHIVO: src/features/inventory/components/StockMovementForm.jsx
// DESCRIPCIÓN: Pantalla de Carga de Stock Inicial (Sin Facturas)
// ==============================================================================
import React, { useState, useEffect } from 'react';

export const StockMovementForm = () => {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [realQuantity, setRealQuantity] = useState('');
  const [note, setNote] = useState('Carga de Stock Inicial');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await fetch('/api/v1/inventory/products/sync', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setProducts(data);
        }
      } catch (error) { console.error("Error cargando productos", error); }
    };
    fetchProducts();
  }, []);

  const filteredProducts = products.filter(p => 
    p.template?.name?.toLowerCase().includes(search.toLowerCase()) || 
    p.sku?.toLowerCase().includes(search.toLowerCase())
  );

  const handleAdjustStock = async (e) => {
    e.preventDefault();
    if (!selectedProduct || realQuantity === '') return alert("Selecciona un producto y pon la cantidad.");
    
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      // 🌟 MEJORA: Llama a tu endpoint de backend /api/v1/inventory/adjust (Asegúrate de crearlo en inventory/router.py)
      const res = await fetch('/api/v1/inventory/adjust', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product_id: selectedProduct.id,
          real_quantity: parseFloat(realQuantity),
          note: note
        })
      });

      if (res.ok) {
        alert(`✅ Stock actualizado a ${realQuantity} unidades.`);
        setSearch('');
        setSelectedProduct(null);
        setRealQuantity('');
        
        // Recargar stock visual
        const updatedRes = await fetch('/api/v1/inventory/products/sync', { headers: { 'Authorization': `Bearer ${token}` } });
        if(updatedRes.ok) setProducts(await updatedRes.json());
      } else {
        alert("❌ Error al actualizar el stock.");
      }
    } catch (error) {
      alert("Error de red.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 w-full max-w-4xl mx-auto flex flex-col h-[75vh]">
      <div className="p-6 border-b border-gray-100 bg-gray-50 rounded-t-2xl">
        <h2 className="text-xl font-black text-gray-800">⚖️ Ajuste Físico (Carga Inicial)</h2>
        <p className="text-xs text-gray-500 font-bold mt-1 uppercase tracking-wider">
          Actualiza el stock real del estante sin exigir facturas.
        </p>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="w-1/2 border-r border-gray-200 flex flex-col bg-gray-50/50">
          <div className="p-4 border-b border-gray-200">
            <input 
              type="text" 
              placeholder="🔍 Buscar producto o SKU..." 
              className="w-full p-3 bg-white border border-gray-300 rounded-lg focus:border-[#714B67] outline-none font-medium text-sm shadow-inner"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            {filteredProducts.map(p => (
              <button 
                key={p.id}
                onClick={() => { setSelectedProduct(p); setRealQuantity(p.stock_quantity || 0); }}
                className={`w-full text-left p-3 mb-1 rounded-lg transition-colors border ${selectedProduct?.id === p.id ? 'bg-[#714B67] text-white border-[#714B67]' : 'bg-white border-transparent hover:border-gray-200 text-gray-700'}`}
              >
                <div className="font-bold text-sm truncate">{p.template?.name}</div>
                <div className={`text-xs mt-0.5 font-mono ${selectedProduct?.id === p.id ? 'text-purple-200' : 'text-gray-400'}`}>
                  SKU: {p.sku || 'N/A'} | Stock en sistema: {p.stock_quantity}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="w-1/2 p-8 bg-white flex flex-col justify-center">
          {!selectedProduct ? (
            <div className="text-center text-gray-400">
              <span className="text-5xl block mb-4 opacity-50">👈</span>
              <p className="font-bold">Selecciona un producto del catálogo</p>
              <p className="text-xs mt-1">Para actualizar su inventario actual</p>
            </div>
          ) : (
            <form onSubmit={handleAdjustStock} className="space-y-6 animate-in fade-in">
              <div>
                <label className="block text-xs font-bold text-[#714B67] uppercase mb-1">Producto Seleccionado</label>
                <div className="text-xl font-black text-gray-800 border-b border-gray-200 pb-2">{selectedProduct.template?.name}</div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-2 tracking-wider">Cantidad Física (Contada) *</label>
                <input 
                  type="number" 
                  step="0.01"
                  required 
                  value={realQuantity} 
                  onChange={(e) => setRealQuantity(e.target.value)} 
                  className="w-full p-4 bg-gray-50 border border-gray-200 rounded-xl focus:border-[#714B67] text-3xl font-black text-center transition-all outline-none" 
                  autoFocus 
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-2 tracking-wider">Motivo del Ajuste</label>
                <select 
                  value={note} 
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full p-3 bg-gray-50 border border-gray-200 rounded-lg outline-none font-bold text-gray-700"
                >
                  <option value="Carga de Stock Inicial">Carga de Stock Inicial</option>
                  <option value="Ajuste por Merma/Pérdida">Ajuste por Merma / Pérdida</option>
                  <option value="Auditoría Física">Auditoría Física</option>
                </select>
              </div>

              <div className="pt-4 flex gap-4">
                <button type="button" onClick={() => setSelectedProduct(null)} className="flex-1 py-4 text-gray-600 font-bold bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors">Cancelar</button>
                <button type="submit" disabled={isSubmitting} className="flex-[2] py-4 bg-[#714B67] text-white font-black rounded-xl shadow-lg hover:bg-[#5C3D54] disabled:opacity-50 transition-all">
                  {isSubmitting ? 'Aplicando...' : 'Fijar Nuevo Stock'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};