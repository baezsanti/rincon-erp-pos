// Usamos el sintetizador nativo del navegador (0 latencia, no requiere archivos mp3)
export const playBeep = (type = 'success') => {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return; // Si el navegador es muy viejo, simplemente no suena

    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'success') {
      // Bip agudo y rápido (Supermercado)
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, ctx.currentTime); // 800 Hz
      gain.gain.setValueAtTime(0.1, ctx.currentTime); // Volumen al 10%
      osc.start();
      osc.stop(ctx.currentTime + 0.1); // Dura 100 milisegundos
    } 
    else if (type === 'error') {
      // Bip grave y largo (Error / No encontrado)
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(250, ctx.currentTime); // 250 Hz
      gain.gain.setValueAtTime(0.1, ctx.currentTime); 
      osc.start();
      osc.stop(ctx.currentTime + 0.4); // Dura 400 milisegundos
    }
  } catch (error) {
    console.error("Error al reproducir audio:", error);
  }
};