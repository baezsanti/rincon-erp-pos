// ==============================================================================
// ARCHIVO: src/features/pos/components/PaymentScreen.jsx
// ==============================================================================
import React, { useEffect } from 'react';

export const PaymentScreen = ({ pos, onBack }) => {
  // 🌟 FALLBACK: Si la BD no trae métodos, usamos estos por defecto
  const defaultMethods = [
    { id: 'cash', name: 'Efectivo', type: 'cash' },
    { id: 'card', name: 'Tarjeta / POS', type: 'card' },
    { id: 'transfer', name: 'Transferencia Bancaria', type: 'transfer' }
  ];

  // Determinamos qué lista usar
  const methodsToDisplay = pos.paymentMethods?.length > 0 ? pos.paymentMethods : defaultMethods;

  // 🌟 PREVENCIÓN DE ERROR 422: Auto-seleccionar el primer método al abrir la pantalla
  useEffect(() => {
    if (!pos.paymentMethod && methodsToDisplay.length > 0) {
      pos.setPaymentMethod(methodsToDisplay[0].id);
    }
  }, [pos.paymentMethod, methodsToDisplay, pos]);

  // Saber qué método está activo actualmente para cambiar la interfaz
  const activeMethod = methodsToDisplay.find(m => m.id === pos.paymentMethod);

  return (
    <div className="flex-1 flex bg-white animate-in fade-in zoom-in-95 duration-200">
      <div className="w-1/3 border-r border-gray-200 bg-gray-50 p-6 flex flex-col gap-3">
        <h3 className="font-black text-gray-400 mb-4 uppercase tracking-wider text-sm">Métodos de Pago</h3>
        
        {/* Usamos methodsToDisplay en lugar de pos.paymentMethods */}
        {methodsToDisplay.filter(m => m.is_active !== false).map(method => (
          <button 
            key={method.id}
            onClick={() => { 
                pos.setPaymentMethod(method.id); 
                if(!method.allows_change) pos.setAmountReceived(pos.remaining); 
            }}
            className={`w-full py-6 rounded-2xl font-bold text-xl text-left px-6 transition-all border-4 ${
              pos.paymentMethod === method.id 
                ? 'border-[#714B67] bg-white text-[#714B67] shadow-md scale-105' 
                : 'border-transparent text-gray-600 hover:bg-gray-200'
            }`}
          >
            {method.icon || '💳'} {method.name}
          </button>
        ))}
      </div>
      
      <div className="w-2/3 p-8 flex flex-col">
        <div className="flex justify-between items-center mb-8 p-6 bg-gray-100 rounded-3xl border border-gray-200 shadow-inner">
          <div>
            <p className="text-gray-400 uppercase font-black text-sm tracking-widest">{pos.remaining > 0 ? 'Faltante' : 'Total'}</p>
            <h2 className={`text-6xl font-black ${pos.remaining > 0 ? 'text-red-500' : 'text-gray-900'}`}>{pos.remaining > 0 ? pos.remaining.toLocaleString() : pos.total.toLocaleString()} Gs</h2>
          </div>
          <div className="text-right">
            <p className="text-gray-400 uppercase font-black text-sm tracking-widest">Vuelto</p>
            <h2 className={`text-6xl font-black ${pos.change > 0 ? 'text-green-600' : 'text-gray-300'}`}>{pos.change.toLocaleString()} Gs</h2>
          </div>
        </div>

        <div className="flex-1 flex gap-8">
          <div className="flex-1 flex flex-col">
            {pos.payments.length > 0 && (
              <div className="mb-6">
                <h4 className="text-xs font-bold text-gray-400 mb-3 uppercase tracking-wider">Pagos Procesados</h4>
                <div className="space-y-2">
                  {pos.payments.map((line, idx) => (
                    <div key={idx} className="flex justify-between items-center bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                      <span className="font-bold text-gray-700 text-lg">Pago</span>
                      <div className="flex items-center gap-4">
                        <span className="font-black text-xl">{line.amount.toLocaleString()} Gs</span>
                        <button onClick={() => pos.removePayment(idx)} className="text-red-400 hover:text-red-600 font-bold px-2 text-2xl">×</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {pos.remaining > 0 && (
              <div className="mt-auto">
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">Monto a Entregar</label>
                <input 
                    type="number" value={pos.amountReceived === 0 ? '' : pos.amountReceived} 
                    onChange={(e) => pos.setAmountReceived(e.target.value === '' ? 0 : Number(e.target.value))} 
                    className="w-full text-5xl font-black p-4 bg-gray-100 rounded-2xl mb-4 outline-none focus:ring-4 focus:ring-[#714B67]/20 transition-all text-gray-800"
                    placeholder="0"
                />
                
                {/* Lógica dinámica basada en el activeMethod seguro */}
                {activeMethod?.allows_change === 'cash' ? (
                  <div className="grid grid-cols-2 gap-3">
                    {[10000, 20000, 50000, 100000].map(val => (
                      <button key={val} onClick={() => pos.setAmountReceived(prev => (prev || 0) + val)} className="py-4 bg-white border-2 border-gray-200 rounded-xl font-bold text-xl text-gray-700 hover:border-gray-800 transition-all">+{val.toLocaleString()}</button>
                    ))}
                  </div>
                ) : (
                  <input type="text" value={pos.paymentReference || ''} onChange={(e) => pos.setPaymentReference(e.target.value)} className="w-full text-xl font-bold p-4 bg-blue-50 border-2 border-blue-200 rounded-xl outline-none focus:border-blue-600 transition-all" placeholder="Nro de Comprobante / Lote" />
                )}
              </div>
            )}
          </div>

          <div className="w-[200px] flex flex-col justify-end gap-3">
            <button onClick={onBack} className="w-full py-4 rounded-2xl text-lg font-bold text-gray-600 bg-gray-200 hover:bg-gray-300 transition-all">Volver</button>
            <button 
              onClick={pos.handleAddPaymentLineOrFinalize} 
              disabled={pos.amountReceived <= 0 && pos.remaining > 0} 
              className={`w-full py-8 rounded-2xl text-2xl font-black text-white shadow-xl transition-all ${ pos.isPaymentComplete ? 'bg-[#714B67] hover:bg-[#5C3D54] scale-105' : 'bg-blue-600 hover:bg-blue-700' }`}
            >
              {pos.isPaymentComplete ? 'VALIDAR' : 'AÑADIR'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};