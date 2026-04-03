// ─────────────────────────────────────────────────────────────
// handleTurn.js — Lógica de POST /turn
//
// Sin URLs OpenFang: delega en ask() (mock o Gemini en este repo).
// Con URLs: ver orchestrateOpenFang.js (un endpoint o front + orquestador).
// ─────────────────────────────────────────────────────────────

import { ask } from '../ai.js';
import { runOpenFangOrchestration } from './orchestrateOpenFang.js';

/**
 * @param {{ channel: string, user_canonical: string, text: string, metadata?: object }} input
 * @returns {Promise<{ reply: string, escalated: boolean, correlation_id?: string }>}
 */
export async function handleTurn({ channel, user_canonical, text, metadata }) {
    const fromOpenFang = await runOpenFangOrchestration({
        channel,
        user_canonical,
        text,
        metadata,
    });

    if (fromOpenFang) {
        return fromOpenFang;
    }

    const reply = await ask(user_canonical, text);
    return { reply, escalated: false };
}
