# Run the integrated native storefront

Use Node24, a private server-only `ADMIN_KEY` containing32 random bytes encoded as hex, an existing private database directory and exact loopback `APP_ORIGIN` such as `http://127.0.0.1:3000`. `.env.example` contains no key. After configuring your own local `.env`, run `node --env-file=.env server/dev.mjs` or `npm run dev:store`. No npm packages are needed by this path. The listener is deliberately not public/production-ready.

Public routes: `/tienda`, `/productos/:slug`, `/carrito`, `/guias`, `/guias/:slug`, `/privacidad`, sitemap and robots. `/admin` supplies owner forms; private operations still require server sessions and exact Origin. Rendering never exposes private drafts or authorizes through a browser flag.

The integrated unit includes codeless catalog/presentation/price/stock/contact editing, inquiry lifecycle, reviewed-version sales, editorial drafts/publication, audit/history and explicit optional aggregate interest counters. It keeps unknown commercial facts unknown and approved chemical knowledge separate. It intentionally has no QR placeholder, new-image upload endpoint or configured inference provider.

Browser checks exercised local customer/owner flows at390px/1280px with disposable memory data. The native tests cover indexable/escaped HTML, persistence, rejected-write invariants, simultaneous stock/revision writers, draft privacy and metrics. Retained CRA consumes the initial shared seed but is not a live database view; its build remains independently unverified due missing dependencies.

Original photographs are unchanged. `storefront/optimize-images.ps1` rebuilds12 checked-in JPEG derivatives on Windows using System.Drawing; serving them has no Windows dependency. The app explicitly allows only its public asset paths, not arbitrary source or filesystem paths. These generated images reduced the six inspected resource payloads from8,497,477 to741,312bytes; this is not a Lighthouse/Core Web Vitals claim.

This coherent native customer/owner integration exceeds the advisory400-line slice. Splitting its mutually required API/view/client changes would create an unusable intermediate UI; no tests, whitespace or security checks were removed to meet a line count. No pull request or size exception is claimed.
