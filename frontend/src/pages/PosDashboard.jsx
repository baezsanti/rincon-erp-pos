// ==============================================================================
// ARCHIVO: src/pages/PosDashboard.jsx
// DESCRIPCIÓN: Panel de selección de Cajas. Muestra los POS asignados al usuario.
// ==============================================================================
import React, { useState, useEffect } from 'react';

export const PosDashboard = ({ token, onSelectPos, onClose }) => {
  const [configs, setConfigs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchConfigs = async () => {
      try {
        setIsLoading(true);
        const res = await fetch('/api/v1/pos/configs', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setConfigs(data);
        }
      } catch (error) {
        console.error("Error cargando cajas:", error);
      } finally {
        setIsLoading(false);
      }
    };

    if (token) fetchConfigs();
  }, [token]);

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col font-sans text-gray-800 animate-in fade-in">
      
      {/* HEADER */}
      <header className="bg-white border-b border-gray-300 p-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-4">
          <button onClick={onClose} className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded transition-colors">
            ← Volver al Menú
          </button>
          <h1 className="text-2xl font-black text-gray-800">Puntos de Venta</h1>
        </div>
      </header>

      {/* CONTENIDO (Tarjetas de Cajas) */}
      <main className="flex-1 p-8">
        {isLoading ? (
          <div className="flex justify-center items-center h-64"><span className="animate-spin text-4xl">⏳</span></div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 max-w-6xl mx-auto">
            {configs.map(config => (
              <div key={config.id} className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden hover:shadow-md transition-shadow">
                {/* Cabecera de la tarjeta */}
                <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                  <h3 className="font-black text-xl text-gray-800">{config.name}</h3>
                  <span className="px-3 py-1 bg-green-100 text-green-700 text-xs font-bold rounded uppercase tracking-wider">
                    {config.is_active ? 'Activo' : 'Inactivo'}
                  </span>
                </div>
                
                {/* Cuerpo de la tarjeta */}
                <div className="p-6 flex flex-col gap-4">
                  <div className="text-sm text-gray-500 font-semibold flex items-center gap-2">
                    <span>🏪</span> Tipo: {config.is_restaurant ? 'Bar / Restaurante' : 'Tienda / Kiosko'}
                  </div>
                  
                  {/* Botón de Acción Estilo Odoo */}
                  <button 
                    onClick={() => onSelectPos(config.id)}
                    className="w-full mt-4 py-4 bg-[#714B67] hover:bg-[#5C3D54] text-white font-black rounded-lg shadow transition-colors text-lg"
                  >
                    Nueva Sesión
                  </button>
                </div>
              </div>
            ))}

            {configs.length === 0 && (
              <div className="col-span-full text-center p-12 bg-white rounded-xl border border-dashed border-gray-300">
                <h3 className="text-xl font-bold text-gray-700">No hay cajas configuradas</h3>
                <p className="text-gray-500">Contacta al administrador para que te asigne un Punto de Venta.</p>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default PosDashboard;