<img src="assets/icon.svg" width="64" height="64" alt="T3 Code">

# T3 Code para Home Assistant

[![Validate](https://github.com/msalexms/t3code-ha/actions/workflows/validate.yaml/badge.svg)](https://github.com/msalexms/t3code-ha/actions/workflows/validate.yaml)
[![GitHub Release](https://img.shields.io/github/v/release/msalexms/t3code-ha)](https://github.com/msalexms/t3code-ha/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=msalexms&repository=t3code-ha&category=integration)
[![Open your Home Assistant instance and start setting up a new integration.](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=t3code)

Integración personalizada que conecta [T3 Code](https://t3.codes) con Home Assistant.
Muestra en tiempo real cuántas sesiones (hilos) están trabajando, cuántas están
paradas o esperando tu respuesta y qué solicitudes de aprobación están pendientes.
También permite controlarlas: detener, aprobar o rechazar, fijar, resolver, archivar,
enviar mensajes o lanzar sesiones nuevas desde automatizaciones.

Se conecta con el mecanismo oficial de acceso remoto de T3 Code: un **token bearer
con scopes** emitido con `t3 auth session issue`, y el **WebSocket RPC** del servidor
(`/ws`, protocolo de orquestación 2). Los contadores de sesiones llegan por *push*
(`orchestration.subscribeShell`), así que se actualizan al instante y sin sondeo.

## Instalación

### HACS (recomendado)

1. Pulsa el botón **Open repository in HACS** de arriba, o añádelo manualmente en *HACS → ⋮ → Repositorios personalizados* con la URL de este repositorio (tipo *Integración*).
2. Pulsa **Descargar** y **reinicia Home Assistant** (al arrancar se registran automáticamente las 7 tarjetas Lovelace incluidas y los iconos locales de la integración).

### Manual
Copia `custom_components/t3code` en la carpeta `config/custom_components/` de Home Assistant
(con el add-on *Samba share*, *Studio Code Server* o *Terminal & SSH*) y reinicia. La ruta final
debe quedar `config/custom_components/t3code/manifest.json`.

**Requisitos:** Home Assistant 2025.2 o posterior (probado en 2026.2). El icono propio de la
integración (`brand/`) se muestra a partir de Home Assistant 2026.3; en versiones anteriores
aparece el icono genérico, sin más efecto.

## Preparar T3 Code

1. **Crea un token** en el equipo donde corre T3 Code:

   ```sh
   t3 auth session issue --label "Home Assistant" --ttl 365d \
     --scope orchestration:read --scope orchestration:operate --scope diagnostics:read \
     --token-only
   ```

   | Scope | Para qué |
   |---|---|
   | `orchestration:read` | **Obligatorio.** Sesiones, proyectos, proveedores, recursos del equipo, tareas programadas. |
   | `orchestration:operate` | Interruptores, botones y servicios (detener, aprobar, enviar mensajes…). Quítalo para una integración de solo lectura. |
   | `diagnostics:read` | Sensores de uso: tokens y coste de hoy y del mes. |

   Puedes ver y revocar el token con `t3 auth session list` / `t3 auth session revoke`,
   o en *Ajustes → Conexiones* de T3 Code. El sensor *Caducidad del token* te avisa
   antes de que expire; cuando caduque, Home Assistant pedirá uno nuevo (reautenticación).

2. **Haz que Home Assistant pueda llegar al servidor.** Por defecto T3 Code escucha en el
   puerto `3773`. Si Home Assistant está en otra máquina, activa el acceso desde la red local
   (`t3 serve --lan`, `T3CODE_LAN=1`, o `t3 up`) y usa la IP del equipo:
   `http://192.168.1.10:3773`. También funciona por Tailscale (`--tailscale-serve`, URL `https://…`).

   Compruébalo desde otra máquina de la red antes de configurar la integración:
   `curl http://192.168.1.10:3773/api/auth/session` debe devolver un JSON con `"auth"`.
   Si no responde y T3 Code corre en **Windows**, abre el puerto en el firewall
   (PowerShell como administrador):

   ```powershell
   New-NetFirewallRule -DisplayName "T3 Code (Home Assistant)" -Direction Inbound `
     -Protocol TCP -LocalPort 3773 -Action Allow -Profile Private
   ```

3. En Home Assistant: *Ajustes → Dispositivos y servicios → Añadir integración → T3 Code*,
   e introduce la URL y el token.

## Qué crea

### Dispositivo «T3 Code &lt;equipo&gt;»

**Sensores**

| Entidad | Descripción |
|---|---|
| Actividad | `waiting_input` / `running` / `idle` — resumen para dashboards |
| Sesiones en ejecución | Sesiones trabajando (preparing, queued, starting, running, waiting). Atributo `threads` con la lista y `by_provider` |
| Sesiones esperando respuesta | Bloqueadas a la espera de que respondas |
| Sesiones paradas | idle, completed, failed, interrupted… (desglose en atributos) |
| Sesiones | Total de sesiones listadas, con desglose por estado y proveedor |
| Sesiones en bandeja | No resueltas (inbox) |
| Sesiones fallidas | Con su lista |
| Solicitudes pendientes / Aprobaciones pendientes / Preguntas pendientes | Solicitudes de runtime (comandos, ediciones, permisos, preguntas al usuario…) con id y tipo |
| Tareas en segundo plano · Subagentes en ejecución | Trabajo en background |
| Sesiones interrumpidas · completadas · en cola · fijadas · pospuestas · con límite de uso · mensajes de invitados | Desactivados por defecto |
| Proyectos | Nº de proyectos; atributo `summary` con los proyectos activos (trabajando, bandeja, sesiones, última actividad) |
| PRs abiertas | Pull requests abiertas enlazadas a tus sesiones, con repo, título, +/− y enlace |
| Última actividad · Última sesión | Hora y título de la sesión actualizada más recientemente |
| Tareas programadas · Próxima ejecución programada | |
| Proveedores listos | y un sensor de estado por cada proveedor activado (Claude, Codex, OpenCode…) con versión y sesiones |
| CPU / Memoria usada / Memoria disponible del equipo | |
| Coste hoy · Tokens hoy · Coste este mes · Tokens este mes | Del analizador de uso de T3 Code. El del mes trae `cost_by_day`, `cost_by_model`, `cost_by_provider` y `cache_hit_ratio` |
| Previsión de coste del mes · Coste medio diario | Proyección a fin de mes según el ritmo actual |
| Tamaño de la base de datos · Versión del servidor · Caducidad del token | Diagnóstico |

**Binary sensors:** Conectado, Trabajando, Requiere atención, Sesiones fallidas en bandeja,
Límite de uso alcanzado, Problema con proveedores.

**Botones:** Actualizar, Reconectar. **Evento:** *Actividad de sesiones* (`thread_started`,
`thread_completed`, `thread_failed`, `thread_interrupted`, `request_pending`).

### Dispositivo por proyecto (opcional)
Sesiones en ejecución (con desglose), Sesiones, Esperando respuesta, En bandeja y binario *Trabajando*.

### Dispositivo por sesión (opcional)
Según la opción *Dispositivos por sesión*: ninguna, **fijadas** (por defecto), en bandeja + fijadas, o todas.

- Sensor **Estado** (enum con todos los estados de T3 Code) con atributos: proyecto, modelo, rama, worktree, solicitud pendiente, error, PRs, URL…
- Sensor **Última actualización**, y **Último mensaje** desactivado por defecto (T3 Code 0.1.x
  aún no envía el texto del último mensaje en el stream, así que quedaría en *desconocido*)
- Binarios **En ejecución** y **Requiere respuesta**
- Interruptores **Fijado** y **Resuelto**
- Botones **Detener**, **Archivar**, **Aprobar solicitud**, **Rechazar solicitud** (solo disponibles cuando aplican)

Los dispositivos aparecen y desaparecen solos según cambian tus sesiones.

### Tareas programadas
Por cada tarea de T3 Code: interruptor para activarla, botón *Ejecutar ahora* y sensor de última ejecución.

## Coste diario en gráficos

La integración guarda el coste de cada día como estadística de largo plazo
(`t3code:<prefijo>_daily_cost`, p. ej. `t3code:t3_code_mi_pc_daily_cost`) y al arrancar
rellena los últimos 60 días. Así puedes usar la tarjeta nativa *Gráfico de estadísticas*:

```yaml
type: statistics-graph
chart_type: bar
period: day
stat_types: [change]
days_to_show: 30
entities:
  - t3code:t3_code_mi_pc_daily_cost
```

## Panel «T3 Code» (automático)

Al añadir la integración aparece en la barra lateral un panel **T3 Code** ya montado, con cinco
pestañas. Se genera solo a partir de tus entidades (no hay prefijos que cambiar) y se adapta al idioma.

- **Personalizarlo:** en el panel, ✏️ → *Tomar el control*. A partir de ahí es un panel normal y
  tus cambios se guardan. Si borras su configuración, vuelve el panel generado.
- **Quitarlo:** *Ajustes → Dispositivos y servicios → T3 Code → Configurar* → desactiva
  *Panel en la barra lateral*. Si ya tienes un panel propio en `/t3-code`, no se toca.
- **En otro panel:** el mismo contenido está disponible como *strategy*. Crea un panel nuevo,
  abre el editor en bruto y pega:

  ```yaml
  strategy:
    type: custom:t3code
  ```

- **Tarjetas sueltas:** en cualquier panel, *Añadir tarjeta* → busca «T3 Code». Funcionan sin
  configuración; con varias instancias puedes fijar una con `device_id`.

## Panel de ejemplo en YAML

Si prefieres partir de YAML, en [`examples/dashboard.yaml`](examples/dashboard.yaml) tienes el
mismo panel con cinco pestañas, construido con tarjetas nativas de Home Assistant y 7 tarjetas
personalizadas incluidas en la propia integración (`custom:t3code-*`):

- **Ahora**: qué está pasando en una frase («1 sesión trabajando»), tarjetas de cada sesión
  activa con proyecto, modelo, rama, temporizador en vivo, botón de parada y su objetivo,
  más el bloque *Te necesita* con botones directos para aprobar o rechazar solicitudes.
- **Uso**: coste por día (30 días), gastado, previsión, media diaria y reparto visual con
  barras proporcionales por modelo, proveedores y ahorro de caché.
- **Sesiones**: bandeja filtrable con acciones rápidas (parar o resolver), PRs abiertas con
  `+/−` y la evolución de las últimas 48 h.
- **Proyectos**: tabla con buscador y filtros por actividad, barras proporcionales e
  indicadores de estado en tiempo real.
- **Sistema**: conexión, proveedores con estado y avisos detallados, equipo y tareas programadas.

Todas las tarjetas vienen integradas y se registran automáticamente al reiniciar Home Assistant
(sin instalar nada extra desde HACS). Se adaptan al tema claro u oscuro y al idioma (`es`/`en`),
y muestran los botones de acción si el token tiene el scope `orchestration:operate`:

| Tarjeta | Qué muestra |
|---|---|
| `custom:t3code-status-card` | Resumen en vivo y sesiones en ejecución |
| `custom:t3code-attention-card` | Solicitudes pendientes (aprobar/rechazar) y fallos |
| `custom:t3code-usage-card` | Barras por modelo, proveedores y ahorro de caché |
| `custom:t3code-sessions-card` | Tabla de bandeja o sesiones con filtros y acciones |
| `custom:t3code-prs-card` | Pull requests abiertas y líneas `+/−` |
| `custom:t3code-projects-card` | Tabla de proyectos con búsqueda y filtros |
| `custom:t3code-providers-card` | Estado, versión, sesiones y avisos de cada proveedor |

Sustituye `t3_code_equipo` por el prefijo de tus entidades y pégalo en el editor en bruto.

## Servicios

| Servicio | Qué hace |
|---|---|
| `t3code.send_message` | Envía un mensaje a una sesión (`mode`: `queue`, `steer`, `interrupt`). Devuelve respuesta |
| `t3code.start_thread` | Crea una sesión en un proyecto (por id, nombre o carpeta) con un primer mensaje. Devuelve `thread_id` y `url` |
| `t3code.stop_thread` | Detiene una sesión (`force: true` para matarla) |
| `t3code.respond_request` | Aprueba/rechaza la solicitud pendiente (`decision`) o responde preguntas (`answers`) |
| `t3code.settle_thread` / `unsettle_thread` | Resolver / devolver a bandeja |
| `t3code.archive_thread` / `unarchive_thread` | Archivar / desarchivar |
| `t3code.pin_thread` / `unpin_thread` | Fijar / desfijar |
| `t3code.snooze_thread` / `unsnooze_thread` | Posponer (`until` o `duration`) |
| `t3code.mark_unread` | Marcar como no leída |
| `t3code.run_scheduled_task` / `set_scheduled_task_enabled` | Tareas programadas |
| `t3code.get_threads` | Devuelve la lista de sesiones (filtro por proyecto/estado) |

## Eventos del bus

| Evento | Cuándo |
|---|---|
| `t3code_thread_status_changed` | Cualquier cambio de estado (`old_status`, `new_status`) |
| `t3code_thread_started` | Una sesión empieza a trabajar |
| `t3code_thread_finished` | Una sesión termina (completada, fallida o interrumpida) |
| `t3code_request_pending` | Una sesión pide aprobación o respuesta (`request_id`, `kind`) |
| `t3code_request_resolved` | La solicitud se respondió |

Todos llevan `thread_id`, `title`, `project`, `provider`, `model`, `status`, `last_message` y `url`.

### Ejemplo: avisar al móvil y aprobar desde la notificación

```yaml
automation:
  - alias: T3 Code pide aprobación
    triggers:
      - trigger: event
        event_type: t3code_request_pending
    actions:
      - action: notify.mobile_app_mi_movil
        data:
          title: "T3 Code: {{ trigger.event.data.title }}"
          message: "Solicitud {{ trigger.event.data.kind }} en {{ trigger.event.data.project }}"
          data:
            url: "{{ trigger.event.data.url }}"
            actions:
              - action: "T3_ACCEPT_{{ trigger.event.data.thread_id }}"
                title: Aprobar
              - action: "T3_DECLINE_{{ trigger.event.data.thread_id }}"
                title: Rechazar

  - alias: T3 Code respuesta desde notificación
    triggers:
      - trigger: event
        event_type: mobile_app_notification_action
    conditions:
      - "{{ trigger.event.data.action.startswith('T3_') }}"
    actions:
      - action: t3code.respond_request
        data:
          thread_id: "{{ trigger.event.data.action.split('_', 2)[2] }}"
          decision: "{{ 'accept' if trigger.event.data.action.startswith('T3_ACCEPT') else 'decline' }}"
```

### Ejemplo: aviso cuando termina una sesión

```yaml
automation:
  - alias: T3 Code sesión terminada
    triggers:
      - trigger: event
        event_type: t3code_thread_finished
    actions:
      - action: notify.notify
        data:
          message: "{{ trigger.event.data.title }} → {{ trigger.event.data.status }}"
```

### Ejemplo: lanzar una sesión

```yaml
action: t3code.start_thread
data:
  project: t3code-ha
  message: Revisa los tests que fallan y arréglalos
response_variable: nueva
```

## Opciones

- **Dispositivos por sesión**: ninguna / fijadas / bandeja + fijadas / todas.
- **Dispositivos por proyecto**: on/off.
- **Contar subagentes como sesiones**: por defecto los subagentes solo cuentan en *Subagentes en ejecución*.
- **Sensores de uso y coste**: on/off (requiere `diagnostics:read`).
- **Panel en la barra lateral**: añade o quita el panel «T3 Code» generado automáticamente.
- **Intervalo de sondeo** (CPU, memoria, proveedores, uso). Las sesiones van siempre en tiempo real.

## Cómo funciona

```
Home Assistant ──HTTP── GET  /api/auth/session              (valida token y scopes)
               ──HTTP── POST /api/auth/websocket-ticket/rpc  (ticket de un solo uso)
               ══WS════ /ws?orchestrationProtocol=2&wsTicket=…
                          ├─ orchestration.subscribeShell   → snapshot + thread.updated (push)
                          ├─ scheduledTasks.subscribe       → tareas programadas (push)
                          ├─ server.getConfig / getHostResources / getUsageSummary (sondeo)
                          └─ orchestration.dispatchCommand / launchThread (acciones)
```

Si la conexión cae, reconecta con *backoff* y recibe un snapshot nuevo; las transiciones
ocurridas mientras estaba desconectado se emiten como eventos al reconectar.

## Solución de problemas

| Síntoma | Causa probable |
|---|---|
| *No se puede conectar* al añadir la integración | Home Assistant no llega a la URL: prueba el `curl` de arriba desde la máquina de HA, revisa el firewall y que T3 Code escuche en la red (no solo en `127.0.0.1`). |
| *Autenticación no válida* | Token mal copiado, caducado o revocado. Emite uno nuevo con `t3 auth session issue … --token-only`. |
| *Falta el scope* | El token no tiene `orchestration:read`. |
| Los botones o servicios fallan con *command_failed* | El token no tiene `orchestration:operate`. |
| Sensores de coste vacíos | El token no tiene `diagnostics:read`, o la opción *Sensores de uso* está desactivada. |
| Entidades *no disponibles* | La conexión WebSocket cayó; mira *Conectado* y pulsa *Reconectar*. Los botones Detener/Aprobar/Rechazar solo están disponibles cuando aplican. |

Para más detalle, activa el log de depuración en `configuration.yaml` y descarga los
diagnósticos desde *Ajustes → Dispositivos y servicios → T3 Code → ⋮ → Descargar diagnósticos*
(el token sale redactado):

```yaml
logger:
  logs:
    custom_components.t3code: debug
```

## Desarrollo

```sh
pip install -r requirements_test.txt
pytest -q
node tests/test_cards.mjs
```
