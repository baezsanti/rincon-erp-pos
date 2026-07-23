// ==============================================================================
// ARCHIVO: src/pages/PosPage.jsx
// DESCRIPCIÓN: Pantalla principal del cajero.
// ==============================================================================
import React, { useState } from 'react';
import CameraScanner from '../features/pos/components/CameraScanner';
import { ReceiptPreview } from '../features/pos/components/ReceiptPreview';
import { PaymentScreen } from '../features/pos/components/PaymentScreen';
import { CustomerModal } from '../features/pos/components/CustomerModal'; 
import { NoteModal } from '../features/pos/components/NoteModal'; 
import { CashInOutModal } from '../features/pos/components/CashInOutModal'; 
import { ActionsModal } from '../features/pos/components/ActionsModal'; 

import { usePosLogic } from '../features/pos/hooks/usePosLogic';
import { db } from '../shared/db/database';
import { playBeep } from '../shared/utils/audio';
import HistoryPage from './HistoryPage';

// 🌟 FIX: Recibimos el configId seleccionado y se lo mandamos al Hook
const PosPage = ({ token, configId }) => {
  const pos = usePosLogic(token, configId);
  const [currentView, setCurrentView] = useState('catalog'); 

  if (pos.completedSale) {
    return (
      <ReceiptPreview 
        completedSale={pos.completedSale} 
        customer={pos.customer} 
        cashierName={localStorage.getItem('userName') || "Administrador"} 
        onNewOrder={() => { pos.resetOrder(); setCurrentView('catalog'); }}
        token={token}
        posConfig={pos.activePosConfig} // Inyectamos la config para el botón
      />
    );
  }

  const odooPlum = "bg-[#714B67] text-white shadow-inner";
  const odooTeal = "bg-[#D5F5F6] text-[#006064]";

  const hasZeroQtyInput = pos.cart.some(item => item.quantity <= 0);
  const hasInsufficientStock = pos.cart.some(item => {
    return item.stock_quantity !== undefined && item.quantity > item.stock_quantity;
  });

  const canCheckout = pos.cart.length > 0 && !hasZeroQtyInput && !hasInsufficientStock;

  return (
    <div className="h-screen flex flex-col bg-[#F3F4F6] font-sans text-gray-800 select-none overflow-hidden absolute inset-0 z-50">
      
      <header className="h-12 bg-white border-b border-gray-300 flex items-center justify-between shadow-sm z-20">
        <div className="flex h-full items-center">
          {/* El botón de arriba a la izquierda ahora dirá el nombre correcto de la caja */}
          <button className="px-5 h-full bg-gray-200 font-bold border-r border-gray-300 text-sm truncate max-w-[150px]" title={pos.activePosConfig ? pos.activePosConfig.name : 'Cargando Caja...'}>
            {pos.activePosConfig ? pos.activePosConfig.name : 'Cargando...'}
          </button>          
          <button onClick={() => pos.setShowHistory(true)} className="px-5 h-full hover:bg-gray-100 font-semibold border-r border-gray-300 text-gray-600 text-sm transition-colors hidden sm:block">Tickets</button>
          <button className="px-4 h-full hover:bg-gray-100 font-black border-r border-gray-300 text-gray-600 text-lg">+</button>
          <button className="px-5 h-full bg-[#EAF1F8] font-bold border-r border-gray-300 text-[#714B67] text-sm shadow-inner">
            {localStorage.getItem('userName') || 'Cajero'}
          </button>
          
          {!pos.currentShift ? (
            <button onClick={() => pos.setShowShiftModal(true)} className="ml-3 px-3 py-1 bg-blue-600 text-white font-bold rounded text-xs animate-pulse">Abrir Turno</button>
          ) : (
            <button onClick={() => pos.setShowCloseModal(true)} className="ml-3 px-3 py-1 bg-red-100 text-red-700 font-bold rounded text-xs hover:bg-red-200">Cerrar Turno</button>
          )}
        </div>

        <div className="flex-1 max-w-sm px-4">
          <div className="flex items-center w-full bg-gray-100 rounded px-3 py-1.5 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#714B67]/20 transition-all border border-gray-200">
            <span className="text-gray-400 font-bold mr-2 text-sm">Buscar:</span>
            <input type="text" placeholder="Buscar productos..." className="bg-transparent outline-none w-full text-sm font-medium" value={pos.searchQuery} onChange={(e) => pos.setSearchQuery(e.target.value)} onKeyDown={pos.handleScan} />
            {pos.searchQuery && <button onClick={() => pos.setSearchQuery("")} className="text-gray-400 hover:text-gray-600 font-bold ml-2">X</button>}
          </div>
        </div>

        <div className="flex items-center gap-4 px-4 h-full border-l border-gray-200">
          <span className={`text-sm font-black ${pos.isOnline ? 'text-green-500' : 'text-red-500'}`} title={pos.isOnline ? 'Online' : 'Offline'}>
            {pos.isOnline ? 'ONLINE' : 'OFFLINE'}
          </span>
          <button onClick={() => pos.setShowCamera(true)} className="text-gray-500 hover:text-[#714B67] text-sm font-bold transition-colors">Camara</button>
          <button onClick={() => { if(window.confirm("¿Seguro que deseas salir?")) window.location.href = "/"; }} className="ml-2 text-gray-400 hover:text-red-600 transition-colors" title="Cerrar Punto de Venta">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M3 3a1 1 0 00-1 1v12a1 1 0 102 0V4a1 1 0 00-1-1zm10.293 9.293a1 1 0 001.414 1.414l3-3a1 1 0 000-1.414l-3-3a1 1 0 10-1.414 1.414L14.586 9H7a1 1 0 100 2h7.586l-1.293 1.293z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        
        {/* PANEL IZQUIERDO: CARRITO / TICKET */}
        <aside className="w-[400px] flex flex-col bg-white border-r border-gray-300 z-10">
          <div className="flex-1 overflow-y-auto bg-white" ref={pos.orderListRef}>
            {pos.cart.length === 0 ? (
                <div className="h-full flex items-center justify-center text-gray-400 flex-col"><span className="text-lg font-bold mb-2">CARRITO VACÍO</span></div>
            ) : (
                pos.cart.map((item, i) => {
                const isSelected = pos.selectedItemIndex === i || (pos.selectedItemIndex === null && i === pos.cart.length - 1);
                const itemOutOfStock = item.stock_quantity !== undefined && item.quantity > item.stock_quantity;

                return (
                    <div key={i} onClick={() => pos.handleSelectItem(i)} className={`flex items-start px-4 py-3 cursor-pointer border-b border-gray-100 transition-colors ${isSelected ? 'bg-[#EAF1F8] border-l-4 border-l-[#714B67]' : 'bg-white hover:bg-gray-50 border-l-4 border-l-transparent'}`}>
                          <div className="flex-1">
                            <div className={`text-sm ${isSelected ? 'font-bold text-gray-900' : 'text-gray-700'}`}>{item.name}</div>
                            {item.line_note && (
                                <div className="bg-[#FCEB9E] text-[#7A6000] text-[11px] px-1.5 py-0.5 rounded-sm mt-1 mb-0.5 w-max font-semibold shadow-sm flex items-center gap-1">Nota: {item.line_note}</div>
                            )}
                            <div className="text-[11px] text-gray-400 mt-0.5 font-medium">
                              {item.quantity} Unid. a {item.unit_price.toLocaleString()} Gs
                              {item.discount_percentage > 0 && <span className="ml-2 text-green-600 font-black">-{item.discount_percentage}%</span>}
                            </div>
                            
                            {/* ALERTA VISUAL EN EL CARRITO SI NO HAY STOCK */}
                            {itemOutOfStock && (
                              <div className="text-red-500 font-bold text-[10px] mt-1 bg-red-50 p-1 rounded inline-block">
                                Alerta: Stock actual: {item.stock_quantity}
                              </div>
                            )}
                          </div>                                
                          <div className="w-24 text-right flex flex-col justify-between items-end">
                            <span className="font-bold text-gray-800">{item.subtotal.toLocaleString()} Gs</span>
                            <button onClick={(e) => { e.stopPropagation(); pos.removeFromCart(item.product_id); }} className="text-red-400 hover:text-red-600 text-xs font-bold mt-2 transition-colors">Eliminar</button>
                          </div>
                    </div>
                )})
            )}
          </div>

          <div className="px-4 py-3 bg-white border-t border-gray-200 flex flex-col gap-1">
            <div className="flex justify-between text-xs text-gray-500 font-semibold"><span>Impuestos</span><span>0 Gs</span></div>
            <div className="flex justify-between items-center text-2xl font-black text-gray-900 mt-1"><span>Total</span><span>{pos.total.toLocaleString()} Gs</span></div>
          </div>

          <div className="bg-gray-100 p-2 border-t border-gray-300">
            {currentView === 'catalog' ? (
              <>
                <div className="grid grid-cols-3 gap-1 mb-1">
                  
                  <div className={`flex bg-white border rounded-sm shadow-sm transition-all overflow-hidden ${pos.customer ? 'border-[#714B67] bg-purple-100' : 'border-gray-200 hover:bg-gray-50'}`}>
                    <button 
                      onClick={() => pos.setShowCustomerModal(true)} 
                      className={`py-2.5 flex-1 font-bold text-xs truncate px-2 text-center ${pos.customer ? 'text-[#714B67]' : 'text-gray-700'}`}
                    >
                      {pos.customer ? `${pos.customer.name || pos.customer.full_name || 'Cliente'}` : 'Cliente'}
                    </button>
                    {pos.customer && (
                      <button 
                        onClick={(e) => { e.stopPropagation(); pos.setCustomer(null); }} 
                        className="px-2 text-red-500 hover:text-red-700 font-black border-l border-purple-200 hover:bg-red-100 transition-colors"
                        title="Quitar Cliente"
                      >
                        X
                      </button>
                    )}
                  </div>

                  <button onClick={() => { if(pos.selectedItemIndex !== null) pos.setShowNoteModal(true); else alert('Selecciona un producto primero'); }} className="py-2.5 bg-white border border-gray-200 text-gray-700 font-semibold text-xs shadow-sm hover:bg-gray-50 rounded-sm">
                    Nota
                  </button>
                  <button onClick={() => pos.setShowActionsModal(true)} className="py-2.5 bg-white border border-gray-200 text-gray-700 font-bold text-lg shadow-sm hover:bg-gray-50 rounded-sm">
                    ⋮
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1">
                  {[1, 2, 3].map(n => <button key={n} onClick={() => pos.handleNumpadInput(n)} className="py-3 bg-white border border-gray-200 rounded-sm shadow-sm text-lg font-semibold text-gray-800 active:bg-gray-100">{n}</button>)}
                  <button onClick={() => pos.handleNumpadInput('qty')} className={`py-3 rounded-sm shadow-sm text-sm font-bold border border-transparent ${pos.numpadMode === 'qty' ? odooTeal : 'bg-gray-100 text-gray-600 hover:bg-gray-200 border-gray-200'}`}>Cant.</button>
                  
                  {[4, 5, 6].map(n => <button key={n} onClick={() => pos.handleNumpadInput(n)} className="py-3 bg-white border border-gray-200 rounded-sm shadow-sm text-lg font-semibold text-gray-800 active:bg-gray-100">{n}</button>)}
                  <button onClick={() => pos.handleNumpadInput('disc')} className={`py-3 rounded-sm shadow-sm text-sm font-bold border border-transparent ${pos.numpadMode === 'disc' ? odooPlum : 'bg-gray-100 text-gray-600 hover:bg-gray-200 border-gray-200'}`}>%</button>
                  
                  {[7, 8, 9].map(n => <button key={n} onClick={() => pos.handleNumpadInput(n)} className="py-3 bg-white border border-gray-200 rounded-sm shadow-sm text-lg font-semibold text-gray-800 active:bg-gray-100">{n}</button>)}
                  <button onClick={() => pos.handleNumpadInput('price')} className={`py-3 rounded-sm shadow-sm text-sm font-bold border border-transparent ${pos.numpadMode === 'price' ? odooPlum : 'bg-gray-100 text-gray-600 hover:bg-gray-200 border-gray-200'}`}>Precio</button>
                  
                  <button onClick={() => pos.handleNumpadInput('+/-')} className={`py-3 bg-white border border-gray-200 rounded-sm shadow-sm text-lg font-semibold text-gray-800 active:bg-gray-100`}>+/-</button>
                  <button onClick={() => pos.handleNumpadInput(0)} className="py-3 bg-white border border-gray-200 rounded-sm shadow-sm text-lg font-semibold text-gray-800 active:bg-gray-100">0</button>
                  <button onClick={() => pos.handleNumpadInput('.')} className="py-3 bg-white border border-gray-200 rounded-sm shadow-sm text-lg font-semibold text-gray-800 active:bg-gray-100">.</button>
                  <button onClick={() => pos.handleNumpadInput('⌫')} className="py-3 bg-white border border-gray-200 rounded-sm shadow-sm text-lg font-bold text-gray-400 active:bg-gray-100">C</button>
                </div>
                
                <div className="mt-1">
                    <button 
                        onClick={() => { 
                            setCurrentView('payment'); 
                            pos.setAmountReceived(pos.total); 
                        }} 
                        disabled={!canCheckout} 
                        className={`w-full py-4 rounded-sm font-bold text-lg shadow-sm transition-colors ${canCheckout ? 'bg-[#714B67] text-white hover:bg-[#5C3D54]' : 'bg-gray-300 text-gray-500 cursor-not-allowed'}`}
                    >
                      {hasInsufficientStock ? 'STOCK INSUFICIENTE' : 'Cobrar'}
                    </button>
                </div>
              </>
            ) : (
               <button onClick={() => { setCurrentView('catalog'); pos.setAmountReceived(0); }} className="w-full py-6 rounded font-black text-xl text-gray-600 bg-gray-200 hover:bg-gray-300 transition-all"> VOLVER AL PEDIDO</button>
            )}
          </div>
        </aside>

        {/* PANEL DERECHO: CATÁLOGO AGRUPADO */}
        <main className="flex-1 flex flex-col bg-[#F3F4F6] relative">
          {currentView === 'catalog' ? (
            <>
              <div className="p-2 flex flex-wrap gap-1 bg-white border-b border-gray-200 shadow-sm">
                {pos.categories.map((cat) => (
                    <button key={cat} onClick={() => pos.setSelectedCategory(cat)} className={`px-4 py-2 text-sm font-semibold transition-colors ${pos.selectedCategory === cat ? 'border-b-2 border-[#714B67] text-[#714B67]' : 'text-gray-500 hover:bg-gray-50'}`}>{cat}</button>
                ))}
              </div>
              <div className="flex-1 overflow-y-auto p-3 content-start">
                {pos.groupedCatalog.length === 0 ? (
                  <div className="text-center text-gray-400 mt-20"><p className="text-lg">No se encontraron productos</p></div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2">
                    {pos.groupedCatalog.map(group => {
                      const qtyInCart = group.variants.reduce((sum, v) => {
                         const cartItem = pos.cart.find(item => item.product_id === v.id);
                         return sum + (cartItem ? cartItem.quantity : 0);
                      }, 0);
                      const displayPrice = group.variants[0]?.price || 0;
                      return (
                        <div key={group.id} onClick={() => pos.handleProductClick(group)} className="bg-white rounded shadow-sm border border-gray-200 overflow-hidden cursor-pointer hover:shadow-md transition-all flex flex-col h-[110px] relative group">
                          {group.variants.length > 1 && (
                            <div className="absolute top-1 left-1 bg-gray-800 text-white text-[9px] font-bold px-1.5 py-0.5 rounded opacity-70">{group.variants.length} Opciones</div>
                          )}
                          <div className="flex-1 bg-gray-50 flex items-center justify-center relative">
                            <span className="text-sm font-bold text-gray-300">ITEM</span>
                            {qtyInCart > 0 && <div className="absolute top-0 right-0 bg-[#714B67] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-bl">{qtyInCart}</div>}
                          </div>
                          <div className="p-1.5 bg-white flex flex-col border-t border-gray-100">
                            <span className="font-semibold text-gray-700 text-[10px] leading-tight truncate">{group.name}</span>
                            <span className="text-gray-500 text-[10px] mt-0.5">{displayPrice.toLocaleString()} Gs</span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </>
          ) : (
             <PaymentScreen pos={pos} onBack={() => { setCurrentView('catalog'); pos.setAmountReceived(0); }} />
          )}
        </main>
      </div>

      {/* MODALES */}
      {pos.showVariantModal && pos.selectedProductGroup && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 animate-in fade-in">
           <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col animate-in zoom-in-95">
              <div className="bg-gray-50 p-6 border-b border-gray-200 flex justify-between items-center">
                 <div>
                   <h2 className="text-xl font-black text-gray-800">{pos.selectedProductGroup.name}</h2>
                   <p className="text-xs text-gray-500 font-bold uppercase mt-1">Seleccionar Variante</p>
                 </div>
                 <button onClick={() => pos.setShowVariantModal(false)} className="w-10 h-10 bg-white border border-gray-200 hover:bg-gray-100 text-gray-600 rounded-full flex items-center justify-center font-bold transition-colors">X</button>
              </div>
              <div className="p-6 overflow-y-auto max-h-[60vh] bg-gray-100">
                 <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {pos.selectedProductGroup.variants.map(variant => (
                       <button key={variant.id} onClick={() => { pos.addProductToCart(variant); pos.setShowVariantModal(false); }} className="bg-white border-2 border-transparent hover:border-[#714B67] p-5 rounded-xl shadow-sm hover:shadow-md transition-all flex flex-col items-center justify-center text-center gap-2 group">
                          <span className="text-sm font-bold text-gray-300 mb-2">VARIANTE</span>
                          <span className="font-bold text-gray-800 text-sm leading-tight">{variant.sku || 'Variante Base'}</span>
                          <span className="text-[10px] text-gray-400 font-mono bg-gray-50 px-2 py-1 rounded">{variant.barcode || 'Sin Código'}</span>
                          <span className="text-[#714B67] font-black mt-1">{variant.price.toLocaleString()} Gs</span>
                       </button>
                    ))}
                 </div>
              </div>
           </div>
        </div>
      )}

      {pos.showActionsModal && (
        <ActionsModal 
          onClose={() => pos.setShowActionsModal(false)} 
          onCashInOut={() => pos.setShowCashInOutModal(true)}
          onClearOrder={pos.resetOrder}
          onGoToHistory={() => {
              pos.setShowActionsModal(false);
              pos.setShowHistory(true);
          }}
        />
      )}
      
      {pos.showCustomerModal && (
        <CustomerModal 
          token={token} 
          currentCustomerId={pos.customer?.id} 
          onClose={() => pos.setShowCustomerModal(false)} 
          onSelect={(cust) => { 
            pos.setCustomer(cust); 
            pos.setShowCustomerModal(false); 
          }} 
        />
      )}      
      
      {pos.showNoteModal && <NoteModal initialNote={pos.cart[pos.selectedItemIndex]?.line_note} onClose={() => pos.setShowNoteModal(false)} onSave={(note) => { pos.setLineNote(pos.cart[pos.selectedItemIndex].product_id, note); pos.setShowNoteModal(false); }} />}
      {pos.showCashInOutModal && <CashInOutModal onClose={() => pos.setShowCashInOutModal(false)} onSave={(type, amount, reason) => pos.handleCashMove(type, amount, reason)} />}
      
      {pos.showShiftModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white p-8 rounded shadow-xl w-full max-w-sm text-center">
            <h3 className="text-xl font-bold text-gray-800 mb-2">Apertura de Caja</h3>
            <input type="number" id="initial_amount_input" placeholder="0 Gs" className="w-full p-3 mb-4 border border-gray-200 rounded text-center text-2xl font-bold outline-none" />
            <div className="flex gap-2">
              <button onClick={() => pos.setShowShiftModal(false)} className="flex-1 py-3 bg-gray-100 text-gray-600 font-bold rounded">Cancelar</button>
              <button onClick={() => { const val = document.getElementById('initial_amount_input').value || 0; pos.handleOpenShift(parseFloat(val)); }} className="flex-[2] py-3 bg-[#714B67] text-white font-bold rounded">Abrir Turno</button>
            </div>
          </div>
        </div>
      )}

      {pos.showCloseModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white p-8 rounded shadow-xl w-full max-w-sm">
            <h3 className="text-xl font-bold text-gray-800 mb-4 text-center">Cierre de Caja</h3>
            <input type="number" value={pos.finalAmount} onChange={e => pos.setFinalAmount(e.target.value)} placeholder="Efectivo Real" className="w-full p-3 mb-3 border border-gray-200 rounded text-lg font-bold" />
            <input type="number" value={pos.outflows} onChange={e => pos.setOutflows(e.target.value)} placeholder="Salidas/Gastos" className="w-full p-3 mb-5 border border-gray-200 rounded" />
            <div className="flex gap-2">
              <button onClick={() => pos.setShowCloseModal(false)} className="flex-1 py-3 bg-gray-100 text-gray-600 font-bold rounded">Cancelar</button>
              <button onClick={pos.processCloseShift} className="flex-[2] py-3 bg-red-500 text-white font-bold rounded">Finalizar Arqueo</button>
            </div>
          </div>
        </div>
      )}

      {pos.showHistory && (
        <div className="fixed inset-0 z-[100] bg-white flex flex-col"><div className="px-6 py-3 border-b flex justify-between items-center"><button onClick={() => pos.setShowHistory(false)} className="px-4 py-2 bg-gray-100 rounded font-bold">Volver</button></div><HistoryPage /></div>
      )}
      {pos.showCamera && (
        <CameraScanner onClose={() => pos.setShowCamera(false)} onScanSuccess={async (code) => { pos.setShowCamera(false); const p = await db.products.where('barcode').equals(code).first(); if (p) { pos.setSearchQuery(code); setTimeout(() => pos.addProductToCart(p), 100); } else { playBeep('error'); alert("Código no encontrado."); } }}/>
      )}
    </div>
  )
}
export default PosPage;