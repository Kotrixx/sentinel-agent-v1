// ─────────────────────────────────────────────────────────────
// AI.js — Switch entre Mock y Gemini real
// DaoShaw · Proof-of-Builders Syscoin
//
// Controla desde .env:
//   USE_MOCK=true  → usa mock-gemini.js (sin API, gratis)
//   USE_MOCK=false → usa gemini.js (API real de Google)
//
// En discord-bot.js importa SIEMPRE desde aquí:
//   import { ask, clearHistory } from './ai.js'
// ─────────────────────────────────────────────────────────────

const useMock = process.env.USE_MOCK !== 'false';

let ask;
let clearHistory;

if (useMock) {
    console.log('🔧 Modo IA: MOCK (sin API)');
    const mock = await import('./mock-gemini.js');
    ask = mock.askMockSentinel;
    clearHistory = mock.clearHistory;
} else {
    console.log('🤖 Modo IA: GEMINI REAL');
    const gemini = await import('./gemini.js');
    ask = gemini.askSentinel;
    clearHistory = gemini.clearHistory;
}

export { ask, clearHistory };