// ─────────────────────────────────────────────────────────────
// GEMINI.js — Cliente real de Google Gemini para Sentinel
// DaoShaw · Proof-of-Builders Syscoin
// Reemplaza mock-gemini.js cuando USE_MOCK=false en .env
// ─────────────────────────────────────────────────────────────

import { GoogleGenerativeAI } from '@google/generative-ai';
import { SOUL } from './soul.js';
import { Instinct } from './instinct.js';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const model = genAI.getGenerativeModel({
    model: 'gemini-1.5-flash',
    systemInstruction: SOUL,
    generationConfig: {
        maxOutputTokens: 600,
        temperature: 0.7,
    },
});

// Historial de conversación por usuario (persiste durante la sesión)
const history = new Map();
const MAX_HISTORY = 10;

function getHistory(userId) {
    if (!history.has(userId)) {
        history.set(userId, []);
    }
    return history.get(userId);
}

function addToHistory(userId, role, text) {
    const userHistory = getHistory(userId);
    userHistory.push({ role, parts: [{ text }] });
    // Mantener solo los últimos MAX_HISTORY intercambios
    if (userHistory.length > MAX_HISTORY * 2) {
        userHistory.splice(0, 2);
    }
}

export async function askSentinel(userId, userMessage) {
    // Aplicar reflejos de INSTINCT
    const context = Instinct.buildPromptContext(userMessage);

    // Si el reflejo resuelve sin LLM (identidad, escalación)
    if (context.skipLLM) {
        return context.prefix;
    }

    try {
        const userHistory = getHistory(userId);

        const chat = model.startChat({
            history: userHistory.length > 0 ? userHistory : undefined,
        });

        const result = await chat.sendMessage(context.enriched);
        const response = result.response.text();

        // Guardar en historial
        addToHistory(userId, 'user', userMessage);
        addToHistory(userId, 'model', response);

        // Añadir prefijo emocional si hay frustración
        return context.prefix ? context.prefix + response : response;

    } catch (error) {
        console.error('[Gemini] Error:', error.message);

        // Manejo de errores específicos
        if (error.message.includes('API_KEY')) {
            return '⚠️ Error de configuración interna. Contacta al equipo de DaoShaw.';
        }
        if (error.message.includes('quota') || error.message.includes('RESOURCE_EXHAUSTED')) {
            return '⚡ Alta demanda en este momento. Por favor intenta en unos minutos.';
        }

        return '⚠️ Sentinel experimenta dificultades técnicas. Intenta en un momento.';
    }
}

export function clearHistory(userId) {
    if (userId) {
        history.delete(userId);
    } else {
        history.clear();
    }
}