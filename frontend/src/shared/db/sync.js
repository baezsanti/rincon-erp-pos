// ==============================================================================
// ARCHIVO: src/shared/db/sync.js
// DESCRIPCIÓN: Sincronizador en segundo plano. Reparado para evitar bucles infinitos.
// ==============================================================================
import { db } from "./database";
import { apiFetch } from "../api/apiClient";

export const syncPendingSales = async (token) => {
    const authToken = token || localStorage.getItem('token');
    if (!authToken || !navigator.onLine) return;

    try {
        const pendingSales = await db.sales.where('synced').equals(0).toArray();
        if (pendingSales.length === 0) return; 

        const payload = pendingSales.map(sale => ({
            local_id: sale.local_id,
            idempotency_key: sale.idempotency_key || sale.local_id,
            session_id: sale.session_id || null,
            
            contact_id: sale.contact_id || (sale.customer ? sale.customer.id : null),
            
            // 🔴 FIX BUG 0.1: Respetamos el order_type real (ej. credit_note) en lugar de hardcodear pos_regular
            order_type: sale.order_type || "pos_regular", 
            global_note: sale.global_note || "",              
            status: sale.status || "paid",
            total_amount: Number(sale.total_amount),
            
            lines: (sale.items || sale.lines || []).map(item => ({
                product_id: item.product_id,
                qty: Number(item.qty || item.quantity),
                unit_price: Number(item.unit_price || item.price),
                discount_percentage: Number(item.discount_percentage || 0),
                subtotal: Number(item.subtotal)
            })),
            
            payments: (sale.payments || []).map(pay => ({
                payment_method_id: pay.payment_method_id,
                amount: Number(pay.amount),
                reference_code: pay.reference_code || ""
            }))
        }));

        const result = await apiFetch('/pos/batch', {
            method: 'POST',
            body: JSON.stringify(payload)
        });
        
        if (result.synced_items && result.synced_items.length > 0) {
            for (const item of result.synced_items) {
                await db.sales.update(item.local_id, {
                   synced: 1, 
                    sync_status: 'completed', 
                    synced_at: new Date().toISOString(),
                    invoice_number: item.invoice_number, 
                    sifen_status: item.sifen_status,
                    sifen_cdc: item.sifen_cdc
                });
            }
        } 

        window.dispatchEvent(new Event('sync-completed'));

        const idsToMarkAsSynced = result.synced_local_ids || result.processed_ids || payload.map(s => s.local_id);
        
        for (const localId of idsToMarkAsSynced) {
            await db.sales.update(localId, { 
                synced: 1, 
                sync_status: 'completed', 
                synced_at: new Date().toISOString() 
            });
        }

        window.dispatchEvent(new Event('sync-completed'));

    } catch (error) {
        console.warn(` Sincronización pausada (Reintento en breve)... Detalle: ${error.message}`);
    }
};