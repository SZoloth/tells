#!/usr/bin/env node
// Serve the arena for a local preview:  node arena/serve.mjs [port]
// It answers only on this machine and serves only the folders the page needs.
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const port = Number(process.argv[2] ?? 4397);
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json" };

const server = http.createServer(async (req, res) => {
  if (!URL.canParse(req.url, "http://localhost")) return res.writeHead(400).end("bad request");
  const { pathname } = new URL(req.url, "http://localhost");
  if (pathname === "/" || pathname === "/arena") return res.writeHead(302, { location: "/arena/" }).end();
  const file = path.normalize(pathname.endsWith("/") ? `${pathname}index.html` : pathname);
  const type = TYPES[path.extname(file)];
  if (!type || !/^\/(arena|src|rules)\//.test(file)) return res.writeHead(404).end("not found");
  try {
    const body = await fs.readFile(path.join(root, file));
    res.writeHead(200, { "content-type": `${type}; charset=utf-8`, "cache-control": "no-store" }).end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
});
server.on("error", (error) => {
  console.error(error.code === "EADDRINUSE" ? `port ${port} is taken; pass another one` : error.message);
  process.exit(1);
});
server.listen(port, "127.0.0.1", () => console.log(`arena: http://127.0.0.1:${server.address().port}/arena/`));
