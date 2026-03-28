// ─────────────────────────────────────────────────────────────
// MOCK-GEMINI.js — Simulador local de IA para Sentinel
// Permite probar toda la lógica SIN API key
// Reemplazar por gemini.js real cuando tengas la key
// ─────────────────────────────────────────────────────────────

import { SOUL } from './soul.js';
import { Instinct } from './instinct.js';

// Respuestas predefinidas por categoría
const MOCK_RESPONSES = {
    saludo: [
        'Hola, soy Sentinel. Estoy aquí para ayudarte con información sobre obras públicas de Lima y el ecosistema DaoShaw en Syscoin. ¿En qué puedo ayudarte?',
        '¡Buenas! Soy Sentinel, agente cívico de DaoShaw. Puedo informarte sobre propuestas de obras en Lima, cómo votar en blockchain, o responder preguntas sobre Syscoin. ¿Qué necesitas?',
    ],
    daoshaw: [
        'DaoShaw es una plataforma de participación cívica construida sobre Syscoin NEVM. Los ciudadanos de Lima pueden votar sobre obras públicas — pistas, parques, semáforos — y cada voto queda registrado como una transacción inmutable en blockchain. La identidad se verifica con DNI y biometría para garantizar un voto por ciudadano.',
        'DaoShaw permite que los ciudadanos de Lima influyan directamente en qué obras públicas se priorizan. Funciona sobre Syscoin NEVM: los votos son transacciones blockchain, transparentes e imposibles de alterar. Es participación cívica con la seguridad de Bitcoin.',
    ],
    syscoin: [
        'Syscoin NEVM es una red blockchain EVM-compatible que hereda la seguridad de Bitcoin mientras permite smart contracts compatibles con Ethereum. Es la base sobre la que corre DaoShaw — combina lo mejor de ambos mundos: seguridad probada de Bitcoin y flexibilidad de Ethereum.',
        'Syscoin es una blockchain que usa la minería de Bitcoin para su seguridad (merge-mining) pero soporta contratos inteligentes compatibles con Ethereum. DaoShaw usa Syscoin NEVM porque ofrece transacciones económicas, seguras y descentralizadas — ideal para registros cívicos.',
    ],
    votar: [
        'Para votar en DaoShaw:\n1. Regístrate en daoshaw.onrender.com con tu DNI\n2. Completa la verificación biométrica (Face ID o huella)\n3. Tu identidad queda registrada en blockchain\n4. Busca propuestas activas en tu distrito\n5. Vota — tu transacción queda inmutable en Syscoin NEVM\n\nTu voto es anónimo pero verificable.',
    ],
    propuestas: [
        'Actualmente hay propuestas activas en Lima:\n\n🏗️ **Av. Metropolitana** — San Martín de Porres · 67% avance\n🌳 **Parque Zonal SMP** — San Martín de Porres · 34% avance\n🚦 **Semáforos inteligentes** — Miraflores · 89% avance\n\nPuedes ver detalles y votar en daoshaw.onrender.com',
    ],
    pob: [
        'El programa Proof-of-Builders (pob.syscoin.org) es una iniciativa de Syscoin para financiar proyectos reales construidos sobre su ecosistema. DaoShaw participa en este programa — es cómo financiamos el desarrollo del agente Sentinel y la plataforma cívica de Lima.',
    ],
    default: [
        'Entiendo tu consulta. Puedo ayudarte con información sobre DaoShaw, cómo votar en blockchain, propuestas de obras activas en Lima, o el ecosistema Syscoin. ¿Qué necesitas saber específicamente?',
        'No tengo información verificada sobre eso en este momento. Te recomiendo visitar daoshaw.onrender.com para datos actualizados, o pregúntame sobre DaoShaw, Syscoin o las obras de Lima.',
    ],
};

// Historial de conversación simulado
const history = [];

function getRandomResponse(category) {
    const options = MOCK_RESPONSES[category];
    return options[Math.floor(Math.random() * options.length)];
}

function detectCategory(text) {
    const t = text.toLowerCase();
    if (/hola|hi|hey|buenos|buenas|saludos/.test(t)) return 'saludo';
    if (/daoshaw|dao shaw|plataforma/.test(t)) return 'daoshaw';
    if (/syscoin|nevm|blockchain|red/.test(t)) return 'syscoin';
    if (/votar|voto|cómo voto|registrar|registro/.test(t)) return 'votar';
    if (/propuesta|obra|proyecto|pista|parque|semáforo/.test(t)) return 'propuestas';
    if (/proof.of.builder|pob|grant|programa/.test(t)) return 'pob';
    return 'default';
}

export async function askMockSentinel(userMessage) {
    // Simular delay de red (realismo)
    await new Promise(r => setTimeout(r, 800 + Math.random() * 700));

    // Aplicar reflejos de INSTINCT
    const context = Instinct.buildPromptContext(userMessage);

    // Si el reflejo resuelve sin LLM (identidad, escalación)
    if (context.skipLLM) {
        history.push({ role: 'user', text: userMessage });
        history.push({ role: 'sentinel', text: context.prefix });
        return context.prefix;
    }

    // Detectar categoría y obtener respuesta mock
    const category = detectCategory(userMessage);
    let response = getRandomResponse(category);

    // Añadir prefijo emocional si hay frustración
    if (context.prefix) {
        response = context.prefix + response;
    }

    // Guardar en historial
    history.push({ role: 'user', text: userMessage });
    history.push({ role: 'sentinel', text: response });

    return response;
}

export function getHistory() {
    return history;
}

export function clearHistory() {
    history.length = 0;
}