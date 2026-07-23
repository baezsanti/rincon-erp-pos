import { useEffect, useRef } from 'react';
import { BrowserMultiFormatReader, BarcodeFormat, DecodeHintType } from '@zxing/library';

const CameraScanner = ({ onScanSuccess, onClose }) => {
    const videoRef = useRef(null);
    const codeReaderRef = useRef(null);

    useEffect(() => {
        // 1. Configuramos ZXing en Modo Francotirador (Solo códigos EAN y UPC)
        const hints = new Map();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [
            BarcodeFormat.EAN_13,
            BarcodeFormat.EAN_8,
            BarcodeFormat.UPC_A,
            BarcodeFormat.UPC_E,
            BarcodeFormat.CODE_128
        ]);

        // 2. Iniciamos el motor
        const codeReader = new BrowserMultiFormatReader(hints);
        codeReaderRef.current = codeReader;

        const startScanner = async () => {
            try {
                // Pedimos cámara HD para que ZXing pueda ver las líneas nítidamente
                const constraints = {
                    video: {
                        facingMode: 'environment',
                        width: { ideal: 1280 },
                        height: { ideal: 720 },
                        advanced: [{ focusMode: "continuous" }]
                    }
                };

                // 3. El ciclo de escaneo continuo
                await codeReader.decodeFromConstraints(constraints, videoRef.current, (result, err) => {
                    if (result) {
                        // ¡BINGO! Se encontró el código
                        try {
                            const audio = new Audio('data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YU');
                            audio.play().catch(()=>{});
                        } catch(e) {}

                        // Detenemos el motor de inmediato para que no lea dos veces
                        codeReader.reset();
                        onScanSuccess(result.getText());
                    }
                    // Si hay error (no encuentra código en ese cuadro), simplemente lo ignora y sigue buscando
                });

            } catch (error) {
                console.error("Error iniciando ZXing:", error);
                alert("No se pudo iniciar la cámara trasera.");
            }
        };

        startScanner();

        // 4. Limpieza estricta al cerrar
        return () => {
            if (codeReaderRef.current) {
                codeReaderRef.current.reset();
            }
        };
    }, [onScanSuccess]);

    return (
        <div className="fixed inset-0 bg-black/95 backdrop-blur-xl z-50 flex flex-col items-center justify-center p-4">
            <div className="w-full max-w-md flex flex-col items-center">
                
                <h3 className="text-blue-400 font-bold text-sm mb-6 flex items-center gap-2 tracking-widest uppercase">
                    <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse shadow-[0_0_10px_rgba(96,165,250,1)]"></span>
                    Motor ZXing Activo
                </h3>
                
                <div className="relative w-full aspect-[4/3] rounded-2xl bg-black border border-gray-800 shadow-[0_0_30px_rgba(59,130,246,0.15)] overflow-hidden">
                    
                    {/* VIDEO NATIVO CONTROLADO POR ZXING */}
                    <video 
                        ref={videoRef} 
                        className="w-full h-full object-cover scale-105" 
                        autoPlay 
                        playsInline 
                        muted
                    />
                    
                    {/* Interfaz Inmersiva */}
                    <div className="absolute top-1/2 left-0 right-0 h-[2px] bg-red-500/80 shadow-[0_0_15px_rgba(239,68,68,1)] z-10 pointer-events-none"></div>
                    <div className="absolute top-6 left-6 w-8 h-8 border-t-4 border-l-4 border-white/50 rounded-tl-lg z-10 pointer-events-none"></div>
                    <div className="absolute top-6 right-6 w-8 h-8 border-t-4 border-r-4 border-white/50 rounded-tr-lg z-10 pointer-events-none"></div>
                    <div className="absolute bottom-6 left-6 w-8 h-8 border-b-4 border-l-4 border-white/50 rounded-bl-lg z-10 pointer-events-none"></div>
                    <div className="absolute bottom-6 right-6 w-8 h-8 border-b-4 border-r-4 border-white/50 rounded-br-lg z-10 pointer-events-none"></div>
                </div>
                
                <button 
                    onClick={onClose} 
                    className="mt-10 px-8 py-4 bg-white/10 text-white text-sm font-bold tracking-wider rounded-full hover:bg-white/20 active:bg-white/30 transition-all backdrop-blur-md"
                >
                    CANCELAR
                </button>
            </div>
        </div>
    );
};

export default CameraScanner;