// ─────────────────────────────────────────────────────────────
// CLI-TEST.js — Chat interactivo con Sentinel (sin API)
// Ejecutar: node cli-test.js
// ─────────────────────────────────────────────────────────────

import readline from 'readline';
import { askMockSentinel, getHistory, clearHistory } from './src/mock-gemini.js';
import { Instinct } from './src/instinct.js';

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
});

// Colores para la terminal
const colors = {
    gold: '\x1b[33m',
    teal: '\x1b[36m',
    gray: '\x1b[90m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    reset: '\x1b[0m',
    bold: '\x1b[1m',
};

function printSentinel(text) {
    console.log(`\n${colors.teal}${colors.bold}🤖 Sentinel:${colors.reset}`);
    console.log(`${colors.teal}${text}${colors.reset}\n`);
}

function printUser(text) {
    // Solo para el log, el input ya está en pantalla
}

function printSystem(text) {
    console.log(`${colors.gray}${text}${colors.reset}`);
}

function printDivider() {
    console.log(`${colors.gold}${'─'.repeat(50)}${colors.reset}`);
}

function printHelp() {
    console.log(`
${colors.gold}${colors.bold}Comandos especiales:${colors.reset}
  ${colors.teal}/historial${colors.reset}  — ver historial de conversación
  ${colors.teal}/limpiar${colors.reset}    — limpiar historial
  ${colors.teal}/reflejos${colors.reset}   — ver reflejos activos en tu último mensaje
  ${colors.teal}/ayuda${colors.reset}      — mostrar esta ayuda
  ${colors.teal}/salir${colors.reset}      — cerrar el chat
  `);
}

// ── Inicio ────────────────────────────────────────────────────

console.clear();
printDivider();
console.log(`${colors.gold}${colors.bold}
  ██████  ███████ ███    ██ ████████ ██ ███    ██ ███████ ██     
  ██      ██      ████   ██    ██    ██ ████   ██ ██      ██     
  ███████ █████   ██ ██  ██    ██    ██ ██ ██  ██ █████   ██     
       ██ ██      ██  ██ ██    ██    ██ ██  ██ ██ ██      ██     
  ██████  ███████ ██   ████    ██    ██ ██   ████ ███████ ███████
${colors.reset}`);
printDivider();
console.log(`${colors.gray}  DaoShaw · Proof-of-Builders Syscoin · Lima, Perú${colors.reset}`);
console.log(`${colors.gray}  Modo: LOCAL (sin API) — mock activo${colors.reset}`);
printDivider();
printHelp();

printSentinel('Hola, soy Sentinel. Estoy aquí para ayudarte con información sobre obras públicas de Lima y el ecosistema DaoShaw en Syscoin. ¿En qué puedo ayudarte?');

// ── Loop principal ────────────────────────────────────────────

function prompt() {
    rl.question(`${colors.gold}${colors.bold}Tú: ${colors.reset}`, async (input) => {
        const text = input.trim();

        if (!text) {
            prompt();
            return;
        }

        // Comandos especiales
        if (text === '/salir' || text === '/exit') {
            printSystem('\nHasta luego. Sentinel offline.\n');
            rl.close();
            process.exit(0);
        }

        if (text === '/ayuda' || text === '/help') {
            printHelp();
            prompt();
            return;
        }

        if (text === '/historial') {
            const h = getHistory();
            if (h.length === 0) {
                printSystem('Historial vacío.');
            } else {
                printDivider();
                h.forEach(m => {
                    const prefix = m.role === 'user' ? `${colors.gold}Tú:${colors.reset}` : `${colors.teal}Sentinel:${colors.reset}`;
                    console.log(`${prefix} ${m.text}\n`);
                });
                printDivider();
            }
            prompt();
            return;
        }

        if (text === '/limpiar') {
            clearHistory();
            printSystem('Historial limpiado.');
            prompt();
            return;
        }

        if (text === '/reflejos') {
            printSystem('Escribe un mensaje primero para analizar sus reflejos.');
            prompt();
            return;
        }

        // Mostrar reflejos activos (debug)
        const flags = Instinct.evaluate(text);
        const activeFlags = Object.entries(flags)
            .filter(([, v]) => v)
            .map(([k]) => k);

        if (activeFlags.length > 0) {
            printSystem(`⚡ Reflejos activos: ${activeFlags.join(', ')}`);
        }

        // Indicador de procesamiento
        process.stdout.write(`${colors.gray}  Sentinel procesando...${colors.reset}`);

        try {
            const response = await askMockSentinel(text);
            // Limpiar indicador
            process.stdout.write('\r' + ' '.repeat(30) + '\r');
            printSentinel(response);
        } catch (err) {
            process.stdout.write('\r' + ' '.repeat(30) + '\r');
            printSystem(`Error: ${err.message}`);
        }

        prompt();
    });
}

prompt();