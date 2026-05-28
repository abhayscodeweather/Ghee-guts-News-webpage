import { createReadStream, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const root = new URL(".", import.meta.url).pathname;
const publicRoot = join(root, "..", "public");
const envPath = join(root, "..", ".env.local");
const articleStorePath = join(root, "data", "articles.json");
const port = Number(process.env.PORT ?? 3000);

if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
  }
}

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml"
};

function json(response, status, payload) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(payload));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Request body too large"));
        request.destroy();
      }
    });
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
}

function readArticles() {
  return JSON.parse(readFileSync(articleStorePath, "utf8"));
}

function writeArticles(articles) {
  writeFileSync(articleStorePath, JSON.stringify(articles, null, 2));
}

async function askGemini(question, articles) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      answer: "Gemini is wired on the backend, but GEMINI_API_KEY is not set in .env.local yet.",
      sources: articles.slice(0, 3).map((article) => article.title)
    };
  }

  const context = articles
    .map((article) => `Title: ${article.title}\nCategory: ${article.category}\nSummary: ${article.summary}\nBody: ${article.body}`)
    .join("\n\n---\n\n");

  const geminiResponse = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `You are the Ghee and Guts AI Desk. Answer with sharp India-first editorial intelligence. Use only this archive context when possible.\n\nQuestion: ${question}\n\nArchive context:\n${context}`
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 420
        }
      })
    }
  );

  if (!geminiResponse.ok) {
    const errorText = await geminiResponse.text();
    return {
      answer: `Gemini request failed with status ${geminiResponse.status}. Check the API key and billing/access settings.`,
      detail: errorText.slice(0, 240),
      sources: []
    };
  }

  const payload = await geminiResponse.json();