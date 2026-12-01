// Test Ollama through the app's own server code (server.js).
// Run:  node --env-file=.env test-ollama.js
// Sends ONE chat request to Ollama Cloud, model glm-5.3-flash,
// and prints only the real reply. The key is never printed.
import { ollamaChat } from "./server.js";

const reply = await ollamaChat([
  {
    role: "user",
    content:
      "Reply in one short Bengali sentence: what is CineDoc Studio?",
  },
]);

console.log("Ollama reply:");
console.log(reply);
