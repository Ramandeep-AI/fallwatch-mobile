#!/usr/bin/env node
// CORS proxy for WEB development only. Browsers block cross-origin calls to the
// FallWatch API because it sends no Access-Control-Allow-Origin header; native
// builds (Expo Go, dev builds) have no CORS and talk to the API directly.
//
//   npm run proxy                                  # :8010 -> live demo API
//   node dev-proxy.js http://localhost:8000 8011   # :8011 -> local backend
const http = require('http');

const [, , targetArg, portArg] = process.argv;
const target = new URL(targetArg ?? process.env.FALLWATCH_API ?? 'http://13.135.223.53:8000');
const port = Number(portArg ?? process.env.PORT ?? 8010);

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-API-Key',
};

http
  .createServer((req, res) => {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, CORS_HEADERS);
      res.end();
      return;
    }
    const upstream = http.request(
      {
        hostname: target.hostname,
        port: target.port || 80,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, host: target.host },
      },
      (up) => {
        res.writeHead(up.statusCode ?? 502, { ...up.headers, ...CORS_HEADERS });
        up.pipe(res);
      },
    );
    upstream.on('error', () => {
      res.writeHead(502, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ detail: `Upstream ${target.origin} unreachable` }));
    });
    req.pipe(upstream);
  })
  .listen(port, () => {
    console.log(`FallWatch dev proxy: http://localhost:${port} -> ${target.origin}`);
  });
