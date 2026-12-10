import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createStore } from './store.mjs';
import { createApplication } from './application.mjs';

export function createLocalServer({ databasePath, adminKey, origin = 'http://localhost:3000' }) {
  const url = new URL(origin);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || url.protocol !== 'http:') throw new Error('The development listener binds only to loopback HTTP. Production requires an authorized TLS deployment adapter.');
  const store = createStore(databasePath);
  let app;
  try { app = createApplication({ store, adminKey, origin }); }
  catch (error) { store.close(); throw error; }
  const server = createServer({ maxHeaderSize: 16384 }, async (incoming, outgoing) => {
    try {
      if (incoming.headers.host !== url.host || !incoming.url.startsWith('/') || incoming.url.startsWith('//') || incoming.url.length > 2048) {
        outgoing.writeHead(400); outgoing.end('Solicitud inválida'); return;
      }
      const chunks = [];
      let size = 0;
      for await (const chunk of incoming) {
        size += chunk.length;
        if (size > 262144) { outgoing.writeHead(413); outgoing.end('Solicitud demasiado grande'); return; }
        chunks.push(chunk);
      }
      const method = incoming.method;
      const headers = new Headers();
      for (const [key, value] of Object.entries(incoming.headers)) if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
      const request = new Request(origin + incoming.url, { method, headers, ...(!['GET', 'HEAD'].includes(method) ? { body: Buffer.concat(chunks) } : {}) });
      const response = await app(request);
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      if (!outgoing.headersSent) outgoing.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      outgoing.end('No se pudo procesar la solicitud.');
    }
  });
  server.maxConnections = 64;
  server.headersTimeout = 10000;
  server.requestTimeout = 15000;
  server.keepAliveTimeout = 5000;
  server.setTimeout(15000, socket => socket.destroy());
  server.on('close', () => store.close());
  return { server, store, listen: () => new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(Number(url.port || 80), url.hostname === 'localhost' ? '127.0.0.1' : url.hostname.replace(/[\[\]]/g, ''), () => { server.off('error', reject); resolve(); });
  }) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (!process.env.ECOCLEAN_DB) throw new Error('ECOCLEAN_DB must name a private persistent database path (or :memory: for disposable local tests).');
    const instance = createLocalServer({ databasePath: process.env.ECOCLEAN_DB, adminKey: process.env.ADMIN_KEY, origin: process.env.APP_ORIGIN || 'http://localhost:3000' });
    await instance.listen();
    console.log('EcoClean development listener ready on loopback. No external service enabled.');
    for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => instance.server.close());
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
