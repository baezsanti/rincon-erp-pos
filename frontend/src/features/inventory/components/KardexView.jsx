import React, { useState, useEffect } from 'react';
import { useInventoryLogic } from '../hooks/useInventoryLogic';

export const KardexView = () => {
  const { getProductVariants, getProductKardex } = useInventoryLogic();
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [history, setHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const loadProds = async () => setProducts(await getProductVariants());
    loadProds();
  }, [getProductVariants]);

  const loadKardex = async (productId) => {
    setIsLoading(true);
    setHistory(await getProductKardex(productId));
    setIsLoading(false);
  };

  return (
    <div className="flex flex-col md:flex-row gap-6 h-full">
      <div className="w-full md:w-1/3 bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden flex flex-col">
        <div className="p-4 bg-gray-50 border-b"><h3 className="font-bold text-gray-700">Seleccionar Producto</h3></div>
        <div className="flex-1 overflow-y-auto p-2">
          {products.map(p => (
            <button 
              key={p.id} 
              onClick={() => { setSelectedProduct(p); loadKardex(p.id); }}
              className={`w-full text-left p-3 rounded-lg font-bold text-sm transition-colors ${selectedProduct?.id === p.id ? 'bg-[#714B67] text-white' : 'hover:bg-gray-100 text-gray-700'}`}
            >
              {p.template?.name} <span className="block text-xs font-normal opacity-70">Stock: {p.stock_quantity}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="w-full md:w-2/3 bg-white border border-gray-200 rounded-2xl shadow-sm p-6 overflow-y-auto relative">
        <h2 className="text-2xl font-black text-gray-800 mb-6">Kardex de Movimientos</h2>
        {!selectedProduct ? (
          <div className="text-center text-gray-400 mt-20">👈 Selecciona un producto para ver su auditoría</div>
        ) : isLoading ? (
          <div className="text-center text-gray-400 mt-20 animate-pulse">Cargando historial...</div>
        ) : (
          <div className="space-y-4 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-gray-300 before:to-transparent">
            {history.length === 0 && <p className="text-center text-gray-400">Sin movimientos registrados.</p>}
            {history.map((move, i) => (
              <div key={move.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-white bg-blue-100 text-blue-600 font-bold shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 shadow-sm z-10">
                  {move.type === 'entrada' ? '⬇️' : move.type === 'salida' ? '⬆️' : '⚖️'}
                </div>
                <div className="w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] bg-white p-4 rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
                  <div className="flex items-center justify-between mb-1">
                    <span className={`font-black ${move.type === 'entrada' ? 'text-green-600' : move.type === 'salida' ? 'text-red-500' : 'text-blue-500'}`}>
                      {move.quantity > 0 ? '+' : ''}{move.quantity} Uds.
                    </span>
                    <time className="text-[10px] font-bold text-gray-400 uppercase">{new Date(move.created_at).toLocaleDateString()}</time>
                  </div>
                  <p className="text-sm font-semibold text-gray-700">{move.description || 'Movimiento del Sistema'}</p>
                  <p className="text-[10px] text-gray-400 font-mono mt-2 bg-gray-50 p-1 rounded inline-block">Ref: {move.reference_document || 'N/A'}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};