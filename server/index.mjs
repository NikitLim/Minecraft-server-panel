import { createConsole } from "./console.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { queryMinecraft } from "./minecraft.mjs";
import { createMonitor } from "./stats.mjs";

const handleConsole = createConsole(process.env);
const host = process.env.MC_HOST || "127.0.0.1";
const port = Number(process.env.MC_PORT || 25565);
const readMetrics = createMonitor(process.env.MC_SSH);
const root = new URL("../", import.meta.url);
const types = {
  html: "text/html; charset=utf-8",
  css: "text/css",
  js: "text/javascript",
  png: "image/png",
  svg: "image/svg+xml",
  woff2: "font/woff2",
};
let cached,
  expires = 0;

/** Объединяем одновременные запросы из нескольких вкладок. */
function getStatus() {
  if (Date.now() >= expires) {
    expires = Date.now() + 4500;
    cached = queryMinecraft(host, port);
  }
  return cached;
}

/** Отдаём только файлы интерфейса. Конфигурация и SSH остаются на стороне Node.js. */
const app = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (
    ![
      "127.0.0.1:" + app.address().port,
      "localhost:" + app.address().port,
    ].includes(req.headers.host) ||
    req.headers["sec-fetch-site"] === "cross-site"
  ) {
    res.writeHead(403).end();
    return;
  }
  const path = req.url.split("?")[0];
  if (path.startsWith("/api/console/")) return handleConsole(req, res, path);
  if (req.method !== "GET") {
    res.writeHead(405).end();
    return;
  }
  if (path === "/api/status") {
    res.setHeader("Content-Type", "application/json");
    try {
      const stats = readMetrics();
      const status = await getStatus();
      res.end(JSON.stringify({ ...status, ...stats }));
    } catch {
      res
        .writeHead(503)
        .end(JSON.stringify({ error: "Нет связи с Minecraft" }));
    }
    return;
  }
  const index = ["/", "/demo", "/index.html"].includes(path);
  if (
    !index &&
    !/^\/(assets\/[\w-]+\.(?:png|svg|woff2)|js\/[\w-]+\.js|css\/style\.css)$/.test(
      path,
    )
  ) {
    res.writeHead(404).end();
    return;
  }
  try {
    const file = index ? "index.html" : path.slice(1);
    let body = await readFile(new URL(file, root));
    if (index && path !== "/demo") {
      body = body.toString().replace('data-mode="demo"', 'data-mode="live"');
    }
    res.setHeader("Content-Type", types[file.split(".").at(-1)]);
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});

app.listen(Number(process.env.PORT || 3000), "127.0.0.1", () => {
  console.log("MinePanel http://127.0.0.1:" + app.address().port);
});
