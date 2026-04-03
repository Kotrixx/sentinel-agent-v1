// ─────────────────────────────────────────────────────────────
// orchestrateOpenFang.js — Puente hacia OpenFang (uno o dos pasos)
//
// Este archivo NO es el “cerebro”: solo HTTP. El orquestador real son los
// agentes/workflows que configures en OpenFang. Aquí solo coordinamos llamadas.
//
// Modos (por variables de entorno):
//   1) OPENFANG_TURN_URL — un solo endpoint (OpenFang hace interfaz + escalado dentro).
//   2) OPENFANG_FRONT_TURN_URL + OPENFANG_ORCH_TURN_URL — dos pasos en este proceso:
//      primero agente interfaz; si pide escalado, segundo llamada al orquestador.
// ─────────────────────────────────────────────────────────────

function buildHeaders() {
    const headers = { 'Content-Type': 'application/json' };
    const extra = process.env.OPENFANG_AUTH_HEADER;
    if (extra) headers.Authorization = extra;
    return headers;
}

function extractReply(data) {
    const reply = data.reply ?? data.text ?? data.message;
    if (typeof reply !== 'string') {
        throw new Error('OpenFang: la respuesta debe incluir reply | text | message (string)');
    }
    return reply;
}

/**
 * @param {string} url
 * @param {object} body
 */
async function postJson(url, body) {
    const res = await fetch(url, {
        method: 'POST',
        headers: buildHeaders(),
        body: JSON.stringify(body),
    });
    const raw = await res.text();
    if (!res.ok) {
        throw new Error(`OpenFang HTTP ${res.status}: ${raw.slice(0, 500)}`);
    }
    let data;
    try {
        data = JSON.parse(raw);
    } catch {
        throw new Error('OpenFang devolvió JSON inválido');
    }
    return data;
}

/**
 * Indica si el agente interfaz pasa el control al orquestador.
 * Convención: el front debe devolver escalate: true o needs_orchestrator: true
 * cuando quiera la segunda llamada.
 */
function wantsEscalation(front) {
    if (front.escalate === true || front.needs_orchestrator === true) return true;
    if (front.escalated === true && front.reply == null && front.text == null && front.message == null) {
        return true;
    }
    return false;
}

/**
 * @param {{ channel: string, user_canonical: string, text: string, metadata?: object }} input
 * @returns {Promise<{ reply: string, escalated: boolean, correlation_id?: string } | null>}
 *         null = no hay URL OpenFang configurada para este modo
 */
export async function runOpenFangOrchestration(input) {
    const single = process.env.OPENFANG_TURN_URL?.trim();
    const frontUrl = process.env.OPENFANG_FRONT_TURN_URL?.trim();
    const orchUrl = process.env.OPENFANG_ORCH_TURN_URL?.trim();

    if (frontUrl && orchUrl) {
        const front = await postJson(frontUrl, {
            channel: input.channel,
            user_canonical: input.user_canonical,
            text: input.text,
            metadata: { ...(input.metadata ?? {}), role: 'front_desk' },
        });

        const correlationId = front.correlation_id ?? front.request_id;

        if (!wantsEscalation(front)) {
            return {
                reply: extractReply(front),
                escalated: false,
                correlation_id: correlationId,
            };
        }

        const orch = await postJson(orchUrl, {
            channel: input.channel,
            user_canonical: input.user_canonical,
            text: input.text,
            metadata: {
                ...(input.metadata ?? {}),
                role: 'orchestrator',
                front_draft: front.reply ?? front.text ?? front.message ?? '',
                escalation_reason: front.escalation_reason ?? front.reason ?? 'escalate',
                correlation_id: correlationId,
            },
        });

        return {
            reply: extractReply(orch),
            escalated: true,
            correlation_id: orch.correlation_id ?? correlationId,
        };
    }

    if (single) {
        const data = await postJson(single, {
            channel: input.channel,
            user_canonical: input.user_canonical,
            text: input.text,
            metadata: input.metadata ?? {},
        });

        return {
            reply: extractReply(data),
            escalated: data.escalated === true,
            correlation_id: data.correlation_id,
        };
    }

    return null;
}
