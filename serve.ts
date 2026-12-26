// Serves game/ on this computer only: node serve.ts [port]. Opening game/index.html directly works too.
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';

const GAME_FOLDER = path.join(import.meta.dirname, 'game');
const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};
const port = Number(process.argv[2] ?? 8080);

const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  const file = path.join(GAME_FOLDER, pathname === '/' ? 'index.html' : path.normalize(pathname));
  if (!file.startsWith(GAME_FOLDER + path.sep)) {
    response.writeHead(403).end();
    return;
  }
  try {
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': CONTENT_TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});

server.listen(port, '127.0.0.1', () => console.log(`The night kitchen is open: http://localhost:${port}`));
