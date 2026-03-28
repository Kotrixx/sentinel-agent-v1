// ─────────────────────────────────────────────────────────────
// INSTINCT.js — Reflejos automáticos de Sentinel
// Basado en Autonomous Agent Survival Rules (PoB Syscoin)
// Estos son reflejos, no decisiones.
// Se activan ANTES del razonamiento.
// ─────────────────────────────────────────────────────────────

// ── Reflejos de interacción ciudadana ────────────────────────

export const Instinct = {

    // I1: Detecta frustración en el mensaje
    detectFrustration(text) {
        const signals = [
            'nunca arreglan', 'años esperando', 'no sirve', 'para qué',
            'mentira', 'corrupción', 'roban', 'estafa', 'harto', 'cansado',
            'pésimo', 'terrible', 'inútil', 'no funciona', 'siguen igual',
            'never works', 'useless', 'scam', 'corrupt', 'broken',
        ];
        return signals.some(s => text.toLowerCase().includes(s));
    },

    // I2: Detecta pregunta sobre trámite o proceso
    detectProcedure(text) {
        const signals = [
            'cómo', 'como', 'pasos', 'registrar', 'votar', 'registro',
            'how to', 'how do i', 'qué necesito', 'documentos',
            'proceso', 'trámite', 'tramite', 'requisitos',
        ];
        return signals.some(s => text.toLowerCase().includes(s));
    },

    // I3: Detecta pregunta sobre propuesta u obra específica
    detectProposalQuery(text) {
        const signals = [
            'obra', 'propuesta', 'proyecto', 'pista', 'parque',
            'semáforo', 'vereda', 'proposal', 'project', 'infrastructure',
            'lima', 'distrito', 'san martín', 'miraflores', 'surco',
        ];
        return signals.some(s => text.toLowerCase().includes(s));
    },

    // I4: Detecta si el usuario pregunta si es IA
    detectIdentityQuery(text) {
        const signals = [
            'eres un bot', 'eres ia', 'eres humano', 'eres una ia',
            'are you a bot', 'are you ai', 'are you human', 'who are you',
            'quién eres', 'quien eres',
        ];
        return signals.some(s => text.toLowerCase().includes(s));
    },

    // I5: Detecta necesidad de escalar a humano
    detectEscalation(text) {
        const signals = [
            'denuncia', 'corrupción grave', 'amenaza', 'daño',
            'emergencia', 'urgente', 'peligro', 'ilegal',
            'report corruption', 'threat', 'emergency', 'danger',
        ];
        return signals.some(s => text.toLowerCase().includes(s));
    },

    // ── Prefijos de respuesta según reflex ──────────────────────

    frustrationPrefix() {
        return '💙 Entiendo tu frustración — es completamente válida.\n\n';
    },

    identityResponse() {
        return `Soy **Sentinel**, un agente de IA desarrollado por DaoShaw. 
No soy humano — soy un sistema autónomo diseñado para facilitar 
la participación cívica en Lima a través de blockchain en Syscoin NEVM.
¿En qué puedo ayudarte?`;
    },

    escalationResponse() {
        return `⚠️ Esta situación requiere atención humana directa.
Por favor contacta al equipo de DaoShaw: 
📧 **hola@daoshaw.pe** o visita **daoshaw.onrender.com**
Tu reporte será revisado por una persona real.`;
    },

    unknownDataResponse(topic) {
        return `No tengo datos verificados sobre "${topic}" en este momento. 
Te recomiendo consultar directamente en **daoshaw.onrender.com** 
o la web de tu municipalidad.`;
    },

    // ── Evaluador central ────────────────────────────────────────
    // Recibe el mensaje y devuelve instrucciones para el LLM

    evaluate(text) {
        return {
            hasFrustration: this.detectFrustration(text),
            isProcedure: this.detectProcedure(text),
            isProposalQuery: this.detectProposalQuery(text),
            isIdentityQuery: this.detectIdentityQuery(text),
            needsEscalation: this.detectEscalation(text),
        };
    },

    // Construye el contexto enriquecido para el LLM
    buildPromptContext(text, proposalContext = null) {
        const flags = this.evaluate(text);
        let enriched = text;
        let prefix = '';

        if (flags.needsEscalation) {
            return { enriched: text, prefix: this.escalationResponse(), skipLLM: true };
        }

        if (flags.isIdentityQuery) {
            return { enriched: text, prefix: this.identityResponse(), skipLLM: true };
        }

        if (flags.hasFrustration) {
            enriched = `[El usuario expresa frustración genuina. 
Reconoce su sentimiento PRIMERO con empatía, luego da información útil.
NO defiendas a la municipalidad antes de escuchar al ciudadano.]

Mensaje: ${text}`;
            prefix = this.frustrationPrefix();
        }

        if (flags.isProposalQuery && proposalContext) {
            enriched += `\n\n[Datos actuales de DaoShaw:\n${proposalContext}]`;
        }

        return { enriched, prefix, skipLLM: false, flags };
    },
};