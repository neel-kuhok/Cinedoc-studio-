// CineDoc Studio — small local server for Ollama Cloud.
// The browser app (index.html) never sees the API key.
// The key lives only in .env as OLLAMA_API_KEY and is sent only
// from this server to https://ollama.com/api/chat.
// Run:  node --env-file=.env server.js
// Then open: http://localhost:3000
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const OLLAMA_MODEL = "glm-5.3-flash";
const OLLAMA_URL = "https://ollama.com/api/chat";

// One chat call to Ollama Cloud. Returns the reply text only.
// Throws on missing key (401-style) or a non-OK response.
export async function ollamaChat(messages) {
  const key = process.env.OLLAMA_API_KEY;
  if (!key) {
    throw new Error(
      "OLLAMA_API_KEY is not set. Put it in .env (see .env.example) and restart with: node --env-file=.env server.js"
    );
  }
  const res = await fetch(OLLAMA_URL, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: OLLAMA_MODEL,
      messages,
      stream: false,
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Ollama error ${res.status}: ${text.slice(0, 300)}`);
  }
  const data = await res.json();
  return data.message?.content ?? "";
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "POST" && req.url === "/api/ollama-chat") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const { messages, prompt } = JSON.parse(body || "{}");
      const list = Array.isArray(messages) && messages.length
        ? messages
        : [{ role: "user", content: String(prompt || "") }];
      const reply = await ollamaChat(list);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ model: OLLAMA_MODEL, reply }));
      return;
    }
    if (req.method === "GET" && req.url === "/api/ollama-health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          model: OLLAMA_MODEL,
          keyConfigured: Boolean(process.env.OLLAMA_API_KEY),
        })
      );
      return;
    }
    // Static files (index.html, README.md, ...)
    const urlPath = req.url === "/" ? "/index.html" : req.url.split("?")[0];
    const filePath = path.join(__dirname, decodeURIComponent(urlPath));
    if (!filePath.startsWith(__dirname)) {
      res.writeHead(403); res.end("Forbidden"); return;
    }
    const data = await fs.promises.readFile(filePath);
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream",
    });
    res.end(data);
  } catch (err) {
    const status = err.code === "ENOENT" ? 404 : 500;
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: err.message }));
  }
});

if (import.meta.url === `file://${process.argv[1]}`) {
  server.listen(PORT, () => {
    console.log(`CineDoc Studio running at http://localhost:${PORT}`);
    console.log(
      `Ollama model: ${OLLAMA_MODEL} — key configured: ${Boolean(process.env.OLLAMA_API_KEY)}`
    );
  });
}
