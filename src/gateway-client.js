// ─────────────────────────────────────────────────────────────
// gateway-client.js — Cliente HTTP para conectores (Discord, etc.)
// ─────────────────────────────────────────────────────────────

/**
 * @param {{ channel: string, userCanonical: string, text: string, metadata?: object }} p
 * @returns {Promise<{ reply: string, escalated?: boolean, correlation_id?: string }>}
 */
export async function turnViaGateway({ channel, userCanonical, text, metadata }) {
    const base = process.env.GATEWAY_URL?.replace(/\/$/, '');
    const secret = process.env.GATEWAY_INTERNAL_SECRET;
    if (!base || !secret) {
        throw new Error('GATEWAY_URL y GATEWAY_INTERNAL_SECRET son obligatorios para turnViaGateway');
    }

    const res = await fetch(`${base}/turn`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${secret}`,
        },
        body: JSON.stringify({
            channel,
            user_canonical: userCanonical,
            text,
            metadata: metadata ?? {},
        }),
    });

    const raw = await res.text();
    if (!res.ok) {
        throw new Error(`Gateway ${res.status}: ${raw.slice(0, 400)}`);
    }

    return JSON.parse(raw);
}
