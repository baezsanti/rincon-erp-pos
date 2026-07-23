// ==============================================================================
// ARCHIVO: src/features/pos/components/PaymentModal.jsx
// ==============================================================================
import React from 'react';

export const PaymentModal = ({
  paymentMethods, // 🌟 MEJORA: Recibimos los métodos reales de la base de datos
  total, remaining, change, paymentLines, paymentMethod, setPaymentMethod,
  amountReceived, setAmountReceived, paymentReference, setPaymentReference,
  handleAddPaymentLineOrFinalize, removePaymentLine, isPaymentComplete, onClose
}) => {
  
  // 🌟 Identificamos el tipo de método que seleccionó el cajero
  const selectedMethodObj = paymentMethods?.find(m => m.id === paymentMethod);
  const isCash = selectedMethodObj?.type === 'cash';
  const isCredit = selectedMethodObj?.type === 'credit';

  return (
    <div className="fixed inset-0 bg-gray-900/90 backdrop-blur-md flex items-center justify-center z-[60] p-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-4xl flex flex-col md:flex-row overflow-hidden min-h-[500px]">
        
        <div className="w-full md:w-1/3 bg-gray-50 p-6 border-r flex flex-col">
          <h3 className="text-xl font-black text-gray-800 mb-6">Medio de Pago</h3>
          <div className="space-y-4 flex-1">
            {/* 🌟 MEJORA: Renderizado dinámico de todos los métodos de pago */}
            {paymentMethods?.map(method => {
                let icon = '💳';
                let color = 'bg-blue-600';
                
                if (method.type === 'cash') { icon = '💵'; color = 'bg-green-600'; }
                if (method.type === 'transfer') { icon = '📲'; color = 'bg-purple-600'; }
                if (method.type === 'credit') { icon = '📝'; color = 'bg-orange-500'; }

                return (
                  <button 
                    key={method.id}
                    onClick={() => { 
                        setPaymentMethod(method.id); 
                        if (method.type !== 'cash') setAmountReceived(remaining); 
                    }}
                    className={`w-full py-6 rounded-2xl font-bold text-lg transition-all border-4 flex items-center justify-center gap-2 ${ paymentMethod === method.id ? `border-gray-800 ${color} text-white scale-105` : 'border-transparent bg-white text-gray-600 hover:bg-gray-100' }`}
                  >
                    <span>{icon}</span> {method.name}
                  </button>
                )
            })}
          </div>
          <button onClick={onClose} className="w-full mt-4 py-3 text-gray-500 font-bold hover:bg-gray-200 rounded-xl transition-colors">CANCELAR / VOLVER</button>
        </div>

        <div className="w-full md:w-2/3 p-8 flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <div>
                <p className="text-gray-400 uppercase font-black text-xs tracking-widest">{remaining > 0 ? 'Faltante' : 'Total'}</p>
                <h2 className={`text-4xl font-black ${remaining > 0 ? 'text-red-500' : 'text-gray-900'}`}>{remaining > 0 ? remaining.toLocaleString() : total.toLocaleString()} Gs</h2>
            </div>
            <div className="text-right">
                <p className="text-gray-400 uppercase font-black text-xs tracking-widest">Vuelto</p>
                <h2 className={`text-4xl font-black ${change > 0 ? 'text-green-600' : 'text-gray-300'}`}>{change.toLocaleString()} Gs</h2>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto pr-2">
            {paymentLines.length > 0 && (
              <div className="mb-6 bg-gray-50 p-4 rounded-2xl border border-gray-200">
                <h4 className="text-xs font-bold text-gray-400 mb-2 uppercase">Líneas de Pago</h4>
                <div className="space-y-2">
                  {paymentLines.map((line, idx) => (
                    <div key={idx} className="flex justify-between items-center bg-white p-3 rounded-xl border">
                      {/* 🌟 MEJORA: Nombre real del método leído de la BD */}
                      <div><span className="font-bold text-gray-700">{paymentMethods?.find(m => m.id === line.payment_method_id)?.name || 'Pago'}</span></div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold">{line.amount.toLocaleString()} Gs</span>
                        <button onClick={() => removePaymentLine(idx)} className="text-red-400 hover:text-red-600 font-bold px-2">X</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {remaining > 0 && (
              <div className="animate-in fade-in slide-in-from-bottom-2">
                <label className="text-xs font-bold text-gray-500 uppercase">Monto a Añadir</label>
                <input 
                    type="number" value={amountReceived === 0 ? '' : amountReceived} 
                    onChange={(e) => setAmountReceived(e.target.value === '' ? 0 : Number(e.target.value))} 
                    className="w-full text-5xl font-black p-4 bg-gray-100 rounded-2xl mb-4 outline-none focus:ring-4 focus:ring-accent-emerald/20 transition-all" placeholder="0"
                />
                
                {/* 🌟 MEJORA: El crédito no necesita Nro de comprobante porque es deuda interna */}
                {activeMethod?.requires_reference && (
                  <div className="mb-4">
                    <label className="text-xs font-bold text-blue-600 uppercase tracking-widest">Nro Comprobante</label>
                    <input type="text" value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} className="w-full text-xl font-bold p-3 bg-blue-50 border-2 border-blue-200 rounded-2xl outline-none focus:border-blue-600 transition-all mt-1" placeholder="Ej: 123456" />
                  </div>
                )}
                
                {isCash && (
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    {[10000, 20000, 50000, 100000].map(val => (
                      <button key={val} onClick={() => setAmountReceived(prev => (prev || 0) + val)} className="py-3 bg-white border-2 border-gray-200 rounded-xl font-bold hover:border-gray-800 transition-all">+{val.toLocaleString()}</button>
                    ))}
                    <button onClick={() => setAmountReceived(remaining)} className="py-3 bg-gray-800 text-white rounded-xl font-bold col-span-2">MONTO RESTANTE</button>
                  </div>
                )}
              </div>
            )}
          </div>

          <button onClick={handleAddPaymentLineOrFinalize} disabled={amountReceived <= 0 && remaining > 0} className={`w-full py-6 mt-4 rounded-2xl text-2xl font-black text-white shadow-2xl transition-all ${ isPaymentComplete ? 'bg-[#714B67] hover:bg-[#5C3D54] scale-105' : 'bg-blue-600 hover:bg-blue-700' } ${amountReceived <= 0 && remaining > 0 ? 'opacity-50 cursor-not-allowed' : ''}`}>
            {isPaymentComplete ? 'VALIDAR Y FINALIZAR' : 'AÑADIR PAGO'}
          </button>
        </div>
      </div>
    </div>
  );
};