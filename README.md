# ia-local

Servicio local tipo "OpenAI interno" para red LAN:

Usuarios (LAN) -> API Node.js (cola) -> Ollama -> modelo local

Ademas, este repo queda preparado para usar **OpenCode conectado directo a Ollama** (modo agente para programar).

## Que incluye

- `docker-compose.yml` con dos servicios:
  - `ollama` (`ollama/ollama`) en puerto `11434`
  - `api` (Express) en puerto `3000`
- Endpoint `POST /chat`
- Cola secuencial (`busy` + `queue`) para procesar una request cada vez
- Timeout de 30 segundos y manejo de errores
- Logs de latencia y estado de cola

## Estructura

```text
/ia-local
  /api
    Dockerfile
    index.js
    queue.js
    package.json
  docker-compose.yml
  README.md
```

## Requisitos

- Docker y Docker Compose
- Red local donde este visible la IP de la maquina host

## Como levantar el proyecto

```bash
docker compose up -d --build
```

Ver logs en tiempo real:

```bash
docker compose logs -f api ollama
```

## Usar OpenCode con Ollama (modo programacion por agente)

Este repo incluye `opencode.json` listo para que OpenCode use el proveedor local `ollama` en `http://127.0.0.1:11434/v1` con modelo `mistral`.

Pasos:

1. Levanta Ollama con Docker Compose (comando de arriba).
2. Descarga el modelo:

```bash
docker exec -it ia-local-ollama ollama pull mistral
```

3. Entra al proyecto y lanza OpenCode:

```bash
cd /home/codehive/trabajo/ia-local
opencode
```

4. Dentro de OpenCode, valida modelo activo con `/models`.

Nota: el `opencode.json` del proyecto fuerza `enabled_providers: ["ollama"]`, para evitar que OpenCode use proveedores externos por error.

## Instalar modelo en Ollama

Una vez levantado el stack, descarga `mistral`:

```bash
docker exec -it ia-local-ollama ollama pull mistral
```

Si quieres otro modelo, cambia `OLLAMA_MODEL` en `docker-compose.yml` (servicio `api`).

## Uso de la API

### Endpoint

- `POST /chat`

### Body esperado

```json
{
  "message": "texto del usuario"
}
```

### Respuesta

```json
{
  "response": "texto generado"
}
```

## Prueba con curl

En la misma maquina:

```bash
curl -X POST http://localhost:3000/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"Explicame que es inferencia local en 3 lineas"}'
```

Desde otro dispositivo en la red local:

```bash
curl -X POST http://IP_LOCAL:3000/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"Hola, responde breve"}'
```

Ejemplo de acceso LAN:

- `http://IP_LOCAL:3000/chat`

## Como funciona la cola

La API encola todas las requests entrantes en un array `queue`.

- Si `busy = false`, toma la primera y la ejecuta.
- Mientras se procesa una request, `busy = true`.
- Las demas esperan en `queue`.
- Al terminar, `busy` vuelve a `false` y se procesa la siguiente.

Esto evita concurrencia real contra el modelo y reduce riesgo de saturacion en equipos con poca RAM.

## Timeout, errores y logs

- Timeout por request a Ollama: `30s`.
- Si Ollama tarda mas: respuesta `504`.
- Si Ollama devuelve error HTTP: respuesta `500` con detalle.
- Logs incluyen:
  - request encolada
  - espera en cola
  - tiempo total de proceso

## Advertencias de rendimiento

- En un equipo tipo Mac Mini 8GB, evita cargas altas concurrentes.
- Mantener un solo modelo cargado suele dar mas estabilidad.
- Si notas latencia alta, usa prompts mas cortos o un modelo mas ligero.
- `depends_on` arranca el contenedor de Ollama antes que la API, pero no garantiza que el modelo ya este descargado: ejecuta `ollama pull mistral` tras el primer arranque.
