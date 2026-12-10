import { readFileSync } from 'node:fs';
import { createApi } from './api.mjs';
import { renderPage, escapeHtml } from './views.mjs';

const assets = new Map([
  ['/favicon.ico', ['../public/favicon.ico', 'image/x-icon']],
  ['/assets/store.mjs', ['../storefront/store.mjs', 'text/javascript']],
  ['/assets/admin.mjs', ['../storefront/admin.mjs', 'text/javascript']],
  ['/assets/store.css', ['../storefront/store.css', 'text/css']],
  ...['commerce', 'assistant', 'tools'].map(name => [`/domain/${name}.mjs`, [`../src/domain/${name}.mjs`, 'text/javascript']]),
  ...['magicpowder', 'percarbonato', 'bicarbonato', 'vinagre', 'borax', 'tierra'].flatMap(name => [
    [`/images/${name}.jpg`, [`../storefront/images/${name}-960.jpg`, 'image/jpeg']],
    ...[480, 960].map(size => [`/images/${name}-${size}.jpg`, [`../storefront/images/${name}-${size}.jpg`, 'image/jpeg']]),
  ]),
]);
const headers = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', 'Cache-Control': 'no-store',
};

export function createApplication({ store, adminKey, origin }) {
  const api = createApi({ store, adminKey, origin });
  return async request => {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return api(request);
    if (!['GET', 'HEAD'].includes(request.method)) return new Response('Método no permitido', { status: 405, headers });
    let result;
    const asset = assets.get(url.pathname);
    if (asset) result = new Response(readFileSync(new URL(asset[0], import.meta.url)), { headers: { ...headers, 'Content-Type': asset[1], 'Cache-Control': 'public, max-age=300' } });
    else if (url.pathname === '/robots.txt') result = new Response(`User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /carrito\nSitemap: ${origin}/sitemap.xml\n`, { headers: { ...headers, 'Content-Type': 'text/plain' } });
    else {
      const catalog = store.catalog({ public: true });
      if (url.pathname === '/sitemap.xml') {
        const paths = ['/tienda', '/privacidad', '/guias', ...catalog.products.map(p => '/productos/' + p.slug), ...store.content({ public: true, limit: 100 }).items.filter(item => item.kind === 'article').map(item => '/guias/' + item.id)];
        result = new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map(path => `<url><loc>${escapeHtml(origin + path)}</loc></url>`).join('')}</urlset>`, { headers: { ...headers, 'Content-Type': 'application/xml' } });
      } else {
        const page = renderPage(url, catalog, origin, store.content({ public: true, limit: 100 }).items);
        result = new Response(page.html, { status: page.status, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
      }
    }
    return request.method === 'HEAD' ? new Response(null, { status: result.status, headers: result.headers }) : result;
  };
}
