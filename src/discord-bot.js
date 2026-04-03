// ─────────────────────────────────────────────────────────────
// DISCORD-BOT.js — Sentinel en Discord
// DaoShaw · Proof-of-Builders Syscoin
// Proxy entre Discord y el agente (mock o real)
// ─────────────────────────────────────────────────────────────

import { Client, GatewayIntentBits, EmbedBuilder } from 'discord.js';
import { ask } from './ai.js';
import { turnViaGateway } from './gateway-client.js';
import { Instinct } from './instinct.js';

async function getAssistantReply(userId, userText) {
    if (process.env.GATEWAY_URL?.trim()) {
        const out = await turnViaGateway({
            channel: 'discord',
            userCanonical: userId,
            text: userText,
        });
        if (out.escalated) {
            console.log('⬆️  Respuesta tras escalado (OpenFang vía gateway)');
        }
        return out.reply;
    }
    return ask(userId, userText);
}

// ── Mensajes de estado (genéricos — no revelan estado interno) ──────────────

const MAINTENANCE_MESSAGES = [
    '🔧 **Sentinel en mantenimiento** — Estoy realizando tareas de sincronización con la red. Vuelvo en breve.',
    '⚡ **Red saturada** — Estoy experimentando alta demanda. Por favor intenta nuevamente en unos minutos.',
    '🔄 **Actualizando datos** — Sincronizando información con Syscoin NEVM. Regreso pronto.',
    '🛰️ **Señal intermitente** — Estoy reconectando con los nodos de la red. Un momento.',
    '⚙️ **Proceso de optimización** — Calibrando parámetros del agente. Disponible en breve.',
];

const ONLINE_MESSAGES = [
    '🟢 **Sentinel operativo** — Agente cívico DaoShaw reconectado. ¿En qué puedo ayudarte?',
    '✅ **Sistema restaurado** — Sentinel de vuelta en línea. Red Syscoin NEVM estable.',
    '🚀 **Sentinel activo** — Mantenimiento completado. Listo para asistirte.',
];

function getRandomMessage(list) {
    return list[Math.floor(Math.random() * list.length)];
}

// ── Inicio ────────────────────────────────────────────────────────────────────

export function startDiscordBot(token) {
    const client = new Client({
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.MessageContent,
        ],
    });

    // ── Bot listo ─────────────────────────────────────────────────────────────

    client.once('clientReady', async () => {
        const iaMode = process.env.GATEWAY_URL?.trim()
            ? 'Discord → gateway HTTP'
            : process.env.USE_MOCK === 'false'
                ? 'Gemini local'
                : 'MOCK (sin API)';
        console.log(`\n✅ Sentinel online como: ${client.user.tag}`);
        console.log(`📡 Servidores conectados: ${client.guilds.cache.size}`);
        console.log(`🔧 Modo IA: ${iaMode}\n`);

        // Presencia del bot
        client.user.setPresence({
            activities: [{ name: 'obras públicas de Lima 🏗️' }],
            status: 'online',
        });

        // Mensaje de reconexión en canal de alertas
        const channel = client.channels.cache.get(process.env.DISCORD_CHANNEL_ALERTS);
        if (channel) {
            await channel.send(getRandomMessage(ONLINE_MESSAGES));
        }
    });

    // ── Mensaje recibido ──────────────────────────────────────────────────────

    client.on('messageCreate', async (message) => {
        // Ignorar bots
        if (message.author.bot) return;

        const isMentioned = message.mentions.has(client.user);
        const isCommand = message.content.startsWith('!sentinel');

        // Solo responde si lo mencionan o usan !sentinel
        if (!isMentioned && !isCommand) return;

        // Limpiar el texto del mensaje
        const userText = message.content
            .replace(`<@${client.user.id}>`, '')
            .replace('!sentinel', '')
            .trim();

        if (!userText) {
            await message.reply('👋 Hola, soy Sentinel. ¿En qué puedo ayudarte?');
            return;
        }

        // Mostrar que está escribiendo
        await message.channel.sendTyping();

        // Evaluar reflejos
        const flags = Instinct.evaluate(userText);
        const activeFlags = Object.entries(flags)
            .filter(([, v]) => v)
            .map(([k]) => k);

        if (activeFlags.length > 0) {
            console.log(`⚡ Reflejos activos: ${activeFlags.join(', ')}`);
        }

        try {
            const response = await getAssistantReply(message.author.id, userText);

            // Discord tiene límite de 2000 caracteres
            if (response.length > 2000) {
                const chunks = response.match(/.{1,1900}/gs) || [response];
                for (const chunk of chunks) {
                    await message.reply(chunk);
                }
            } else {
                await message.reply(response);
            }

        } catch (error) {
            console.error('Error:', error.message);
            await message.reply('⚠️ Sentinel experimenta dificultades técnicas. Intenta en un momento.');
        }
    });

    // ── Comando !propuestas ───────────────────────────────────────────────────

    client.on('messageCreate', async (message) => {
        if (message.author.bot) return;
        if (!message.content.startsWith('!propuestas')) return;

        await message.channel.sendTyping();

        const embed = new EmbedBuilder()
            .setColor(0xD4A853)
            .setTitle('🏗️ Propuestas activas en Lima — DaoShaw')
            .setDescription('Obras públicas en consulta ciudadana ahora mismo.')
            .addFields(
                {
                    name: '🛣️ Av. Metropolitana',
                    value: 'San Martín de Porres · 67% avance · 78% positivo',
                    inline: false,
                },
                {
                    name: '🌳 Parque Zonal SMP',
                    value: 'San Martín de Porres · 34% avance · 82% positivo',
                    inline: false,
                },
                {
                    name: '🚦 Semáforos inteligentes',
                    value: 'Miraflores · 89% avance · 91% positivo',
                    inline: false,
                },
            )
            .setFooter({ text: 'DaoShaw · participación cívica blockchain · Syscoin NEVM' })
            .setTimestamp();

        await message.reply({ embeds: [embed] });
    });

    // ── Manejo de errores de conexión ─────────────────────────────────────────

    client.on('error', (error) => {
        console.error('❌ Error de Discord:', error.message);
    });

    client.on('disconnect', () => {
        console.log('⚠️  Sentinel desconectado — intentando reconectar...');
    });

    client.on('reconnecting', () => {
        console.log('🔄 Sentinel reconectando...');
    });

    // ── Apagado graceful (Ctrl+C / PM2 stop) ─────────────────────────────

    async function shutdown(signal) {
        console.log(`\n⚠️  Señal ${signal} recibida — apagando Sentinel...`);

        try {
            // Cambiar presencia a rojo (Do Not Disturb) antes de morir
            await client.user.setPresence({
                activities: [{ name: 'en mantenimiento 🔧' }],
                status: 'dnd',
            });

            // Pausa para que Discord procese el cambio de estado
            await new Promise(r => setTimeout(r, 1500));

            // Enviar mensaje de mantenimiento al canal
            const channel = client.channels.cache.get(process.env.DISCORD_CHANNEL_ALERTS);
            if (channel) {
                await channel.send(getRandomMessage(MAINTENANCE_MESSAGES));
            }
        } catch (err) {
            console.error('No se pudo enviar mensaje de despedida:', err.message);
        }

        client.destroy();
        process.exit(0);
    }

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

    // ── Conectar ──────────────────────────────────────────────────────────────

    client.login(token).catch(err => {
        console.error('❌ Error al conectar:', err.message);
        console.error('Verifica que el token sea correcto en .env');
        process.exit(1);
    });
}