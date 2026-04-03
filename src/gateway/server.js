// ─────────────────────────────────────────────────────────────
// server.js — API gateway (health, turn, notify)
// Escuchar solo en 127.0.0.1 salvo GATEWAY_HOST=0.0.0.0
// ─────────────────────────────────────────────────────────────

import 'dotenv/config';
import express from 'express';
import { handleTurn } from './handleTurn.js';

const app = express();
app.use(express.json({ limit: '256kb' }));

const PORT = Number(process.env.GATEWAY_PORT || 8787);
const HOST = process.env.GATEWAY_HOST || '127.0.0.1';
const SECRET = process.env.GATEWAY_INTERNAL_SECRET;

function orchestrationMode() {
    if (process.env.OPENFANG_FRONT_TURN_URL && process.env.OPENFANG_ORCH_TURN_URL) {
        return 'openfang-two-step';
    }
    if (process.env.OPENFANG_TURN_URL) {
        return 'openfang-single';
    }
    return 'local-llm';
}

function requireAuth(req, res, next) {
    if (!SECRET) {
        return res.status(503).json({ error: 'GATEWAY_INTERNAL_SECRET no configurado' });
    }
    const auth = req.headers.authorization;
    if (auth !== `Bearer ${SECRET}`) {
        return res.status(401).json({ error: 'No autorizado' });
    }
    next();
}

app.get('/health', (req, res) => {
    res.json({
        ok: true,
        service: 'daoshaw-gateway',
        ts: new Date().toISOString(),
        mode: orchestrationMode(),
    });
});

app.post('/turn', requireAuth, async (req, res) => {
    try {
        const { channel, user_canonical, text, metadata } = req.body || {};
        if (!channel || typeof channel !== 'string') {
            return res.status(400).json({ error: 'channel es obligatorio (string)' });
        }
        if (!user_canonical || typeof user_canonical !== 'string') {
            return res.status(400).json({ error: 'user_canonical es obligatorio (string)' });
        }
        if (text == null || typeof text !== 'string') {
            return res.status(400).json({ error: 'text es obligatorio (string)' });
        }

        const out = await handleTurn({
            channel,
            user_canonical,
            text,
            metadata: metadata && typeof metadata === 'object' ? metadata : undefined,
        });
        res.json(out);
    } catch (err) {
        console.error('[gateway] POST /turn', err);
        res.status(500).json({
            error: 'internal_error',
            message: err.message,
        });
    }
});

app.post('/notify', requireAuth, (req, res) => {
    console.log('[gateway] POST /notify (stub)', JSON.stringify(req.body)?.slice(0, 500));
    res.json({
        ok: true,
        queued: false,
        note: 'Conectar con adaptadores Telegram/Discord/Superdapp para envíos proactivos',
    });
});

app.listen(PORT, HOST, () => {
    console.log(`[gateway] http://${HOST}:${PORT}  (health /turn /notify)`);
});
