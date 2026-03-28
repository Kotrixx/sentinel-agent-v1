// ─────────────────────────────────────────────────────────────
// INDEX.js — Punto de entrada de Sentinel
// ─────────────────────────────────────────────────────────────

import 'dotenv/config';
import { startDiscordBot } from './src/discord-bot.js';

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;

if (!DISCORD_TOKEN) {
    console.error('❌ Falta DISCORD_TOKEN en .env');
    process.exit(1);
}

console.log('🚀 Iniciando Sentinel...');
startDiscordBot(DISCORD_TOKEN);