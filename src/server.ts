import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {getLive} from './jupiter.ts';
import {terminalApi} from './terminal.ts';
import {terminalPage} from './terminal-page.ts';
import {renderPage} from './page.ts';

const source = import.meta.url.endsWith('.ts');
const publicDir = new URL(source ? '../public/' : '../../public/', import.meta.url);
const staticTypes: Record<string, string> = {
  '.svg': 'image/svg+xml', '.png': 'image/png', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};

const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  if (req.method !== 'GET') {
    res.writeHead(405, {Allow: 'GET'}).end('Method not allowed');
    return;
  }
  const path = req.url?.split('?')[0];
  if (path === '/api/terminal') {
    const response = await terminalApi(new URL(req.url ?? '/', 'http://localhost'));
    res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
    return;
  }
  if (path === '/markets' || path === '/cases' || path === '/watchlist' || path === '/radar' || path === '/compare' || path?.startsWith('/markets/')) {
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}).end(terminalPage(path === '/cases' || path === '/watchlist' || path === '/radar' || path === '/compare' ? path.slice(1) : ''));
    return;
  }
  if (path === '/api/live') {
    res.writeHead(200, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'});
    res.end(JSON.stringify(await getLive()));
    return;
  }
  if (path === '/' || path === '/replay') {
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}).end(renderPage(path === '/replay'));
    return;
  }
  if (path && /^\/(?:brand\/)?[a-z0-9-]+\.(?:css|svg|js|png)$/.test(path)) {
    const body = await readFile(new URL(path.slice(1), publicDir)).catch(() => null);
    if (body) {
      res.writeHead(200, {'Content-Type': staticTypes[extname(path)]}).end(body);
      return;
    }
  }
  res.writeHead(404, {'Content-Type': 'text/plain'}).end('Page not found');
});

server.listen(Number(process.env.PORT || 3000), () => {
  const address = server.address();
  console.log('RuleLock listening on port ' + (typeof address === 'object' ? address?.port : address));
});
