// ==============================================================================
// ARCHIVO: src/shared/utils/printerManager.js
// DESCRIPCIÓN: Motor unificado ESC/POS (USB Persistente/BLE) y HTML (Navegador).
// ==============================================================================

// --- 1. IMPRESIÓN PLAN B: NAVEGADOR WEB (HTML) ---
const printViaBrowser = (saleRecord, companySettings) => {
    return new Promise((resolve) => {
        const lines = saleRecord.lines || saleRecord.items || [];
        const payments = saleRecord.payments || [];

        let itemsHtml = lines.map(item => `
            <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                <div style="flex: 1; text-align: left;">${item.quantity || item.qty}x ${item.name || item.product_name}</div>
                <div style="font-weight: bold;">${Number(item.subtotal || 0).toLocaleString('es-PY')}</div>
            </div>
        `).join('');

        let paymentsHtml = payments.map(p => `
            <div style="display: flex; justify-content: space-between; color: #444;">
                <span>${p.method_name || 'Pago'}:</span>
                <span>${Number(p.amount || 0).toLocaleString('es-PY')}</span>
            </div>
        `).join('');

        const htmlContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    @page { margin: 0; size: 80mm auto; }
                    body { 
                        font-family: 'Courier New', Courier, monospace; 
                        width: 72mm;
                        margin: 0 auto; 
                        padding: 10px 0;
                        font-size: 12px;
                        color: #000;
                    }
                    .text-center { text-align: center; }
                    .font-bold { font-weight: bold; }
                    .border-bottom { border-bottom: 1px dashed #000; margin: 8px 0; padding-bottom: 8px; }
                    .flex-between { display: flex; justify-content: space-between; }
                </style>
            </head>
            <body>
                <div class="text-center font-bold" style="font-size: 16px; margin-bottom: 5px;">
                    ${companySettings?.name || "MI EMPRESA"}
                </div>
                <div class="text-center border-bottom">
                    RUC: ${companySettings?.ruc || "S/N"}<br>
                    ${companySettings?.address || "Dirección Local"}<br>
                    Tel: ${companySettings?.phone || "S/N"}
                </div>
                <div class="border-bottom">
                    <div class="flex-between"><span>Ticket:</span> <span>${saleRecord.invoice_number || saleRecord.local_id}</span></div>
                    <div class="flex-between"><span>Fecha:</span> <span>${new Date().toLocaleString('es-PY')}</span></div>
                    <div class="flex-between"><span>Cajero:</span> <span>${saleRecord.cashier_name || 'Admin'}</span></div>
                    <div class="flex-between"><span>Cliente:</span> <span>${saleRecord.client_name || 'Consumidor Final'}</span></div>
                </div>
                <div class="border-bottom">
                    <div style="display: flex; justify-content: space-between; font-weight: bold; margin-bottom: 5px;">
                        <span>CANT x PROD</span>
                        <span>SUBT</span>
                    </div>
                    ${itemsHtml}
                </div>
                <div class="border-bottom" style="font-size: 14px;">
                    <div class="flex-between font-bold"><span>TOTAL:</span> <span>${Number(saleRecord.total_amount || 0).toLocaleString('es-PY')} Gs</span></div>
                </div>
                <div class="border-bottom">
                    ${paymentsHtml}
                    <div class="flex-between font-bold" style="margin-top: 5px;"><span>VUELTO:</span> <span>${Number(saleRecord.changeGiven || 0).toLocaleString('es-PY')} Gs</span></div>
                </div>
                <div class="text-center font-bold" style="margin-top: 15px;">
                    ${companySettings?.footerMessage || "¡Gracias por su compra!"}
                </div>
            </body>
            </html>
        `;

        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);

        const iframeDoc = iframe.contentWindow.document;
        iframeDoc.open();
        iframeDoc.write(htmlContent);
        iframeDoc.close();

        setTimeout(() => {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
            setTimeout(() => {
                document.body.removeChild(iframe);
                resolve(true);
            }, 3000);
        }, 500);
    });
};

// --- 2. COMANDOS ESC/POS ---
const buildEscPosCommands = (saleRecord, companySettings) => {
    const encoder = new TextEncoder();
    let buffer = [];
    const addCommand = (hexArray) => buffer.push(...hexArray);
    const addText = (text) => buffer.push(...encoder.encode(text + '\n'));

    addCommand([0x1B, 0x40]); 
    addCommand([0x1B, 0x61, 0x01]); 
    addCommand([0x1B, 0x45, 0x01]); 
    addText(companySettings?.name || "MI EMPRESA");
    addCommand([0x1B, 0x45, 0x00]); 
    addText("--------------------------------");
    addCommand([0x1B, 0x61, 0x00]); 
    addText(`Ticket: ${saleRecord.invoice_number || saleRecord.local_id}`);
    addText(`TOTAL: ${Number(saleRecord.total_amount || 0).toLocaleString()} Gs`);
    addText("--------------------------------");
    addText("\n\n\n\n"); 
    addCommand([0x1D, 0x56, 0x41, 0x10]); 
    return new Uint8Array(buffer);
};

// --- 3. HARDWARE: USB PERSISTENTE ---
const printViaUSB = async (dataBuffer) => {
    if (!navigator.serial) throw new Error("Web Serial API no soportado.");
    
    let port;
    // 🌟 FIX TIER 1: Preguntamos si ya hay un puerto autorizado anteriormente
    const existingPorts = await navigator.serial.getPorts();
    
    if (existingPorts.length > 0) {
        port = existingPorts[0]; // Usamos el puerto que Chrome ya conoce (No pregunta)
    } else {
        port = await navigator.serial.requestPort(); // Pregunta por primera vez
    }

    await port.open({ baudRate: 9600 });
    const writer = port.writable.getWriter();
    await writer.write(dataBuffer);
    writer.releaseLock();
    await port.close();
};

// --- 4. HARDWARE: BLUETOOTH BLE ---
const printViaBluetooth = async (dataBuffer) => {
    if (!navigator.bluetooth) throw new Error("Web Bluetooth API no soportado en este dispositivo.");
    
    const PRINTER_SERVICE = '000018f0-0000-1000-8000-00805f9b34fb';
    const PRINTER_CHARACTERISTIC = '00002af1-0000-1000-8000-00805f9b34fb';

    const device = await navigator.bluetooth.requestDevice({
        filters: [{ services: [PRINTER_SERVICE] }]
    });

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(PRINTER_SERVICE);
    const characteristic = await service.getCharacteristic(PRINTER_CHARACTERISTIC);

    const chunkSize = 512; // Máximo permitido por Bluetooth LE
    for (let i = 0; i < dataBuffer.length; i += chunkSize) {
        await characteristic.writeValue(dataBuffer.slice(i, i + chunkSize));
    }
    device.gatt.disconnect();
};

// --- 5. EXPORTADOR PRINCIPAL ---
export const printTicketReal = async (saleRecord, companySettings, posConfig) => {
    try {
        const transport = posConfig?.printer_transport || 'browser';

        if (transport === 'browser') {
            await printViaBrowser(saleRecord, companySettings);
            return true;
        }

        const buffer = buildEscPosCommands(saleRecord, companySettings);

        if (transport === 'usb') {
            await printViaUSB(buffer);
            return true;
        }

        // 🌟 FIX TIER 1: Re-incorporamos Bluetooth real
        if (transport === 'bluetooth') {
            await printViaBluetooth(buffer);
            return true;
        }

        alert(`El método de impresión ${transport} no está configurado.`);
        return false;
    } catch (error) {
        console.error("Error de Hardware POS:", error);
        if (error.message.includes('No port selected')) {
            alert("⚠️ Impresión Cancelada.\n\nNo seleccionaste ninguna impresora.");
        } else {
            alert(`❌ Error de Impresión:\n${error.message}`);
        }
        return false;
    }
};