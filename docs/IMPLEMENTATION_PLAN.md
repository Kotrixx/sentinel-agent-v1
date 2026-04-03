# Plan de implementación — DaoShaw / Sentinel + OpenFang

Documento vivo: orquestación multi-agente (OpenFang como núcleo), gateway de canales, conectores demo (Telegram, SuperDapp), agente de interfaz vs orquestador, proactividad, pipeline de opiniones, lectura Syscoin y gobernanza económica.

---

## 1. Objetivo

Construir un sistema donde:

- **OpenFang** actúa como **orquestador** (delegación, workflows, memoria de sistema, cron).
- Un **agente de interfaz** responde en **Telegram, Superdapp (demo) y Discord** (este repo aporta el conector Discord).
- Los mensajes **complejos** se **escalan** al orquestador.
- El **voto on-chain** ocurre en la **app conectada a la wallet**; los agentes solo informan y enlazan.
- Comportamiento **proactivo** (cron, workflows, webhooks del pipeline) además de reactivo.
- **Pipeline de sentimiento** robusto (ingesta → almacén → agregados → consumo por agentes).
- **Autonomía económica** con techos, multisig/aprobación humana y auditoría.

---

## 2. Layout sugerido en la VM

Estructura de referencia (ajusta rutas a tu convención):

```
~/openfang/                    # Instalación OpenFang (ya existente)
~/.openfang/                   # Datos y config por defecto (config.toml, openfang.db)
~/connectors/                  # O el path donde tengas el demo Telegram + Superdapp
├── telegram-connector/        # Conector demo Telegram → tu index / API
└── superdapp-connector/       # Conector demo Superdapp → tu index / API
~/daoshaw/sentinel-agent-v1/   # Este repositorio (Discord + futuro gateway)
~/daoshaw/gateway-api/         # (A crear) API interna /turn, /escalate, /notify
```

OpenFang, los conectores y este repo pueden convivir en la misma VM; lo importante es **un solo servicio** que reciba el tráfico unificado de canales y hable con OpenFang por API/CLI.

---

## 3. Clonar este repositorio en la VM (junto a OpenFang y conectores)

Ejecutar en la VM como el usuario que corre los servicios (sustituye la URL por la de tu remoto real).

```bash
# Dependencias mínimas (Debian/Ubuntu ejemplo)
sudo apt update && sudo apt install -y git curl ca-certificates

# Directorio de trabajo común (opcional)
mkdir -p ~/daoshaw && cd ~/daoshaw

# Clonar Sentinel (conector Discord y base Node para el gateway)
git clone <URL_DE_ESTE_REPO> sentinel-agent-v1
cd sentinel-agent-v1

# Node LTS (si aún no está)
# curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
# sudo apt install -y nodejs

npm ci

# Variables de entorno (copiar y editar)
cp .env.example .env
nano .env   # DISCORD_TOKEN, DISCORD_CHANNEL_ALERTS, GEMINI_*, USE_MOCK, etc.
```

**Convivencia con OpenFang:**

- No muevas la instalación de OpenFang dentro de este repo; mantén **repos separados**.
- En `systemd` o `pm2`, define **unidades distintas**: `openfang.service`, `sentinel-discord.service`, `gateway-api.service`, `telegram-connector.service`, etc.
- Si el **index.js** de redirección del demo vive en `~/connectors/`, añade una variable `GATEWAY_URL=http://127.0.0.1:PORT` apuntando a la API que crearás; este repo solo necesita **red** hacia esa API cuando integres el flujo completo.

**Firewall / seguridad:**

- La API interna debe escuchar en `127.0.0.1` salvo que pongas un reverse proxy con TLS y auth.
- Tokens de Discord/Telegram/Superdapp solo en `.env` o secret manager, nunca en git.

---

## 4. Fases de implementación

### Fase 0 — Inventario en la VM

| Tarea | Notas |
|--------|--------|
| Anotar versión de OpenFang (`openfang --version` o equivalente) | Define qué API/CLI usar para `agent_turn` y workflows |
| Localizar `config.toml` y rutas de agentes | Dos agentes: interfaz + orquestador |
| Confirmar rutas del demo Telegram y Superdapp | Documentar cómo invocan hoy el `index.js` |
| Probar que Sentinel arranca solo Discord | `node index.js` con `DISCORD_TOKEN` |

### Fase 1 — API gateway mínima (`gateway-api`) — **implementado en este repo**

Código: `src/gateway/server.js`, `src/gateway/handleTurn.js`, cliente `src/gateway-client.js`.

| Endpoint | Comportamiento |
|----------|----------------|
| `POST /turn` | Body JSON: `channel`, `user_canonical`, `text`, `metadata` (opcional). Si `OPENFANG_TURN_URL` está definido, reenvía el cuerpo a ese URL y espera `{ reply \| text \| message, escalated? }`. Si no, usa `ask()` local (mock/Gemini). |
| `POST /notify` | Stub: responde 200; falta cablear a Telegram/Discord/Superdapp. |
| `GET /health` | Liveness |

Autenticación: `Authorization: Bearer <GATEWAY_INTERNAL_SECRET>` (obligatorio salvo que solo pruebes `/health` sin auth en el mismo proceso — **no** expongas sin secret).

**Arranque:** `npm install` (añade `express`) y `npm run gateway`. Discord: en `.env` define `GATEWAY_URL` + `GATEWAY_INTERNAL_SECRET` para que el bot use el gateway; sin `GATEWAY_URL`, sigue usando `ask()` en proceso como antes.

**Dónde vive el orquestador:** el “CEO” y los agentes de dominio se configuran **en OpenFang** (manifests, workflows, task board, tools). Este repo solo hace de **HTTP bridge**: `src/gateway/orchestrateOpenFang.js` admite (1) `OPENFANG_TURN_URL` = una sola llamada, o (2) `OPENFANG_FRONT_TURN_URL` + `OPENFANG_ORCH_TURN_URL` = dos llamadas si el interfaz devuelve `escalate` / `needs_orchestrator`. Tú debes exponer esos endpoints desde OpenFang (API propia, reverse proxy al gateway de OpenFang, etc.) según su versión.

### Fase 2 — Cablear conectores demo al gateway

| Tarea | Notas |
|--------|--------|
| Telegram demo | En lugar de llamar solo a OpenFang, `POST` a `GATEWAY_URL/turn` |
| Superdapp demo | Igual; mismo contrato JSON |
| Discord (este repo) | Refactor opcional: `discord-bot.js` usa `fetch` a `/turn` en lugar de `ask()` local; conservar `soul`/`instinct` en OpenFang para no duplicar |

### Fase 3 — Agentes OpenFang

| Agente | Rol | Herramientas típicas |
|--------|-----|----------------------|
| `front-desk` | Primera respuesta, tono único, FAQs | Memoria corta, HTTP GET a estado de propuestas, `escalate` |
| `orchestrator` | Planificación, multi-agente, políticas | Task board, MCP hacia tu API, workflows |

Definir en el manifest/prompt del interfaz: **cuándo** debe ejecutar `escalate` (plantilla JSON de salida).

### Fase 4 — Proactividad

| Mecanismo | Implementación |
|-----------|----------------|
| Cron OpenFang o cron del SO | Diario: workflow “resumen propuestas + sentimiento” → salida a `POST /notify` |
| Webhooks pipeline | Servicio de opiniones llama `POST /notify` o dispara `workflow_run` con umbral y **cooldown** |
| Modo agente periódico | Si tu versión soporta `periodic`/`proactive` en el manifest, agente que solo revisa colas de alertas |

Incluir siempre: límites de frecuencia por canal y registro de envíos.

### Fase 5 — Syscoin (solo lectura para agentes)

| Tarea | Notas |
|--------|--------|
| Servicio `chain-reader` o indexer | Exponer `GET /proposals`, `GET /proposals/:id` |
| MCP o tool HTTP en OpenFang | Orquestador e interfaz consumen la misma API |
| Documentar en prompts | “El voto se hace en la app con wallet; aquí solo vemos estado público” |

### Fase 6 — Pipeline de sentimiento

| Etapa | Entregable |
|-------|------------|
| Ingesta | Workers + cola; respetar TOS y robots |
| Almacén | Postgres: `raw`, `normalized`, `daily_aggregates` |
| Análisis | Jobs batch (sentimiento/tópico + confianza) |
| Consumo | OpenFang lee **agregados**, no crudo infinito |
| Calidad | Muestreo humano / golden set trimestral |

### Fase 7 — Autonomía económica

| Regla | Implementación |
|-------|------------------|
| Techo por agente/tarea | Tabla `budget`; tool rechaza si excede |
| Umbral de aprobación | Por encima: tarea humana o multisig |
| Auditoría | `spend_events` append-only + correlación con usage OpenFang |

---

## 5. Variables de entorno (referencia)

**sentinel-agent-v1** (actual):

- `DISCORD_TOKEN`, `DISCORD_CHANNEL_ALERTS`
- `USE_MOCK`, `GEMINI_API_KEY`
- Futuro: `GATEWAY_URL`, `GATEWAY_SECRET`, `SKIP_LOCAL_LLM=true`

**Gateway:**

- `OPENFANG_API_URL` o comando wrapper
- `AGENT_ID_FRONT`, `AGENT_ID_ORCH`
- `INTERNAL_SECRET`
- URLs de adaptadores por canal si el gateway empuja notificaciones

---

## 6. Systemd (ejemplo esquemático)

Cada servicio con `User=`, `WorkingDirectory=`, `EnvironmentFile=`, `Restart=on-failure`.

- `openfang.service` — ya lo tendrás
- `daoshaw-gateway.service`
- `daoshaw-sentinel-discord.service` — `ExecStart=/usr/bin/node .../sentinel-agent-v1/index.js`

Tras editar: `sudo systemctl daemon-reload && sudo systemctl enable --now daoshaw-gateway.service`

---

## 7. Orden recomendado de puesta en marcha

1. Clonar repo en VM y validar Discord (`npm ci`, `.env`, `node index.js`).
2. Levantar `gateway-api` en localhost con `/health` y `/turn` mock.
3. Apuntar **un** conector demo (Telegram) al gateway.
4. Conectar `/turn` a OpenFang (agente interfaz real).
5. Añadir herramienta `escalate` y segundo agente orquestador.
6. Añadir cron/workflow proactivo de bajo riesgo (un resumen diario).
7. Encadenar lectura Syscoin y pipeline mínimo de opiniones.
8. Cerrar políticas económicas y auditoría.

---

## 8. Checklist de aceptación (MVP integrado)

- [ ] Mismo mensaje de prueba llega por Telegram y por Discord y recibe respuesta coherente del **interfaz**.
- [ ] Pregunta “difícil” dispara escalado visible en logs y respuesta final coherente.
- [ ] Al menos un envío **proactivo** programado sin interacción del usuario.
- [ ] Estado de propuesta leído desde API (aunque sea mock) sin prometer voto en chat.
- [ ] Secretos fuera del repositorio; servicios reinician solos.

---

## 9. Contacto con este repo

Este repositorio (`sentinel-agent-v1`) evoluciona hacia:

- **Conector Discord** estable.
- Opcionalmente **cliente del gateway** sustituyendo llamadas directas a Gemini cuando `GATEWAY_URL` esté definido.

Los prompts “alma” e “instinto” definitivos deberían vivir en **OpenFang** para una sola fuente de verdad; el código Node aquí puede degradarse a transporte y formato de mensajes Discord.
