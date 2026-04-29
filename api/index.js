const express = require("express");
const { enqueue, getQueueState } = require("./queue");

const app = express();
const PORT = process.env.PORT || 3000;
const OLLAMA_URL = process.env.OLLAMA_URL || "http://ollama:11434/api/generate";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "mistral";
const REQUEST_TIMEOUT_MS = 30000;

app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "ia-local-api",
    queue: getQueueState()
  });
});

app.post("/chat", async (req, res) => {
  const { message } = req.body || {};

  if (!message || typeof message !== "string") {
    return res.status(400).json({
      error: "El campo 'message' es obligatorio y debe ser texto."
    });
  }

  const requestId = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  console.log(`[api] Nueva request ${requestId}`);

  try {
    const result = await enqueue(async () => {
      const startedAt = Date.now();
      const controller = new AbortController();
      const timeout = setTimeout(() => {
        controller.abort();
      }, REQUEST_TIMEOUT_MS);

      try {
        const response = await fetch(OLLAMA_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: OLLAMA_MODEL,
            prompt: message,
            stream: false
          }),
          signal: controller.signal
        });

        if (!response.ok) {
          const errorBody = await response.text();
          throw new Error(`Ollama devolvio ${response.status}: ${errorBody}`);
        }

        const data = await response.json();
        const elapsed = Date.now() - startedAt;
        console.log(`[api] Request ${requestId} completada en ${elapsed} ms`);

        return data.response || "";
      } finally {
        clearTimeout(timeout);
      }
    });

    return res.json({ response: result });
  } catch (error) {
    if (error && error.name === "AbortError") {
      return res.status(504).json({ error: "Timeout: Ollama tardo mas de 30s." });
    }

    console.error(`[api] Error en request ${requestId}:`, error);
    return res.status(500).json({
      error: "No se pudo generar respuesta con Ollama.",
      detail: error.message
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`[api] Servicio listo en 0.0.0.0:${PORT}`);
  console.log(`[api] Ollama URL: ${OLLAMA_URL}`);
  console.log(`[api] Modelo por defecto: ${OLLAMA_MODEL}`);
});
