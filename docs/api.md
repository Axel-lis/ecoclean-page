# SQLite API integration contract

This backend implements the server portion of T3 / S5, S7 and S8. `server/dev.mjs` now supplies a loopback-only development transport and `server/application.mjs` supplies SSR. No production transport/host, external service, billing dependency or inference dependency is configured. Nothing here provisions or deploys infrastructure.

## Quick integration

```js
import { createStore } from '../server/store.mjs';
import { createApi } from '../server/api.mjs';

// Obtain both values from server-side environment configuration.
// ADMIN_KEY must be 32–64 cryptographically random bytes encoded as hex.
const store = createStore(databasePath);
const handle = createApi({ store, adminKey: process.env.ADMIN_KEY, origin: process.env.APP_ORIGIN });
const response = await handle(request); // Web Request -> Promise<Web Response>
// On graceful shutdown: store.close();
```

Use Node 24.x; verified here with 24.11.1. `node:sqlite` emits an experimental warning on this runtime. `createStore()` defaults to ephemeral `:memory:` for tests; production MUST supply a durable, private filesystem path. Its parent directory must already exist. SQLite creates its database and WAL sidecars there. No directory or account provisioning is performed.

`origin` must be a canonical origin without trailing slash or path, for example `http://localhost:3000` locally or an operator-selected HTTPS origin outside loopback. Invalid/missing key or origin prevents API creation. Hex format checks cannot prove key randomness: the operator must generate random bytes, not a repeated string. No default key exists. Do not put it in frontend bundles or logs.

## HTTP routes

All JSON mutations require `Content-Type: application/json` and an **exact matching `Origin`**, including public requests, login and logout. Absent, `null` and cross-origin values return 403. There is no cross-origin CORS support. Unknown route/method combinations return 404 (untrusted-origin mutations are rejected first). All responses disable caching and MIME sniffing. Errors are `{ "error": "Spanish message" }` without stack traces.

| Method and path | Input | Successful response |
| --- | --- | --- |
| `GET /api/catalog` | None | `{products,version,settings}` public catalog |
| `POST /api/order-quotes` | `{items,comments?,delivery?}`; `Idempotency-Key` header | 201 `{requestId,quote,message,whatsappUrl}` |
| `POST /api/events` | Exactly `{name}` | 200 `{recorded:true}` |
| `POST /api/admin/login` | `{key}` | 200 `{authenticated:true}` plus cookie |
| `POST /api/admin/logout` | Cookie; no body required | 200 `{authenticated:false}`; revokes session and clears cookie |
| `GET /api/admin/catalog` | Cookie | Full `{products,version,settings}`, including owner drafts |
| `PUT /api/admin/catalog` | Cookie; `{products,version,settings?}` | Updated full catalog, incremented version |
| `GET /api/admin/orders` | Cookie; pagination | `{items,nextBefore}` |
| `PATCH /api/admin/orders/:id` | Cookie; `{status}` | Updated order |
| `POST /api/admin/sales` | Cookie; `{orderId,version}` (internal order ID and reviewed catalog revision) | 200 `{id,orderId,quote,createdAt}`; repeat returns same sale |
| `GET /api/admin/metrics` | Cookie | `{orders,sales,revenueMinor,orderStatuses,events}` |
| `GET /api/admin/backup` | Cookie; pagination | Logical JSON backup page (attachment) |
| `GET /api/admin/export` | Cookie; pagination | UTF-8 BOM CSV order-line page; `X-Next-Before` cursor |

All `/api/admin/` routes other than login require a valid cookie. No plaintext key is persisted. Login returns a 32-byte opaque random token in `ecoclean_session`, `HttpOnly; SameSite=Strict; Path=/api/admin`, expiring after eight hours. `Secure` is set outside exact loopback hosts (`localhost`, `127.0.0.1`, `[::1]`). Only SHA-256 token hashes are stored. Up to 100 active sessions are allowed; expired/revoked slots are reused. Expiry is checked server-side on every authenticated request; logout revokes the hash. Key rotation requires restarting the handler; already-issued sessions remain valid until expiry/revocation. Restrict database access and use an operator-controlled maintenance procedure if all sessions must be revoked immediately.

## Catalog and settings

The schema and catalog validator are centralized in `src/domain/commerce.mjs`; do not duplicate their validation in the adapter. Products have stable `id`, `slug`, identity, `active`, descriptions, presentations, and knowledge records. Presentations are `{id,label,priceMinor,stock}`. Money is integer ARS minor units; prices and stock may be `null`, never inferred as zero or available. Fresh databases start at version 1 with seven source identities, no presentations, prices or known stock. The citric-acid image remains `null`.

Settings start as `{whatsappNumber:"5492954474697",deliveryMethods:[]}`. This is the historical contact, **not recorded owner verification**. Owner catalog PUT can change the number (8–15 digits) and up to 20 distinct delivery labels of 120 characters each. A request's nonempty delivery value must match a configured label. Empty means pending human coordination.

PUT is full replacement with optimistic concurrency. Send the last read `version`; a stale/missing revision returns 409 without writing. Sales also increment catalog version because they change stock. Existing product IDs and presentation IDs cannot be removed. Disable products with `active:false`; a presentation needing withdrawal can have stock zero, or disable its product. No destructive catalog deletion endpoint exists. Product validation, knowledge approval and provenance requirements come from the shared domain. Public catalogs omit inactive products and replace each unapproved knowledge record with `{approved:false}`, omitting its source and instructions entirely.

## Order requests and manual sales

```json
{
  "items": [{"productId":"magic-powder","presentationId":null,"quantity":1}],
  "comments":"",
  "delivery":""
}
```

Send an `Idempotency-Key` of 8–128 ASCII letters, digits, underscores or hyphens. Retry with the same key and identical serialized JSON intent to receive the stored response even if prices subsequently change. A different input for that key returns 409. The hash includes property ordering and ignored input fields: keep the original request payload stable on retry. Invalid requests do not create orders. Client-supplied price/stock/total assertions are ignored; the server uses shared `quoteCart` against its current catalog inside a transaction.

The quote is `{lines,totalMinor,needsConfirmation}`; each line contains domain-produced identity, presentation, quantity, price/subtotal and known-availability indicators. Unknown totals remain `null` with `needsConfirmation:true`. Request creation does not reserve or decrement stock. The message is generated with shared `whatsappMessage`; the URL only opens owner-operated WhatsApp. It proves neither transmission nor purchase. Comments are at most 500 characters and appear in the stored request message; do not collect unnecessary personal data.

Orders are `{id,requestId,status,quote,message,whatsappUrl,createdAt,updatedAt}`. The numeric `id` is for administration; `requestId` is a public UUID. Status transitions:

```text
requested -> owner_confirmed -> delivered
requested -> cancelled
owner_confirmed -> cancelled
```

The owner performs these updates manually. Repeating the current status is a no-op. No transition infers WhatsApp transmission, payment or revenue. Delivery alone does not record revenue or move inventory.

To record a manual sale, send `{orderId,version}` **after** owner confirmation and delivery. This is a separate explicit owner action. It reprices the original normalized quantities using current catalog values; the owner must review these values before submitting. The version must match that reviewed catalog, or the transaction rejects with409 before any sale/inventory write. Prices and inventory must both be known and sufficient. There is no override total, invented price, partial fulfillment or arbitrary stock bypass. Unknown values return409; insufficient inventory/domain-invalid carts return400. Set the correct catalog facts before recording the sale. Each order can have exactly one sale, enforced by a database unique constraint; retries return that sale without decrementing stock again, including a retry with the original review version.

Catalog reads, current-inventory checks, sale insertion, negative stock movements and catalog stock/version updates execute in one short `BEGIN IMMEDIATE` transaction. Rejections roll back all business writes. WAL and a five-second busy timeout support multiple connections on one local durable filesystem. Do not put this database on an unsupported network filesystem or assume it is a distributed database. There is no refund, return, correction or restoration mutation in this unit; never manipulate the live file ad hoc to simulate one.

## Bounds, privacy and metrics

- JSON bodies are bounded to 262,144 bytes while reading, regardless of Content-Length. Invalid JSON returns 400; oversize bodies 413; wrong media type 415. The transport adapter must additionally bound incoming headers/URLs, body read time, connection counts and slow clients **before buffering** into a Web Request.
- Domain limits include 100 products, 20 presentations/product, 50 cart lines, 99 merged units/line, bounded text and safe integer commercial facts. Rejected commercial operations leave business records, revenue and inventory unchanged. Rate counters can still advance for rejected attempts.
- Orders, backups and CSV accept `?limit=50&before=9007199254740991`. Limit is 1–100; IDs are descending and exclusive of `before`. Orders return `nextBefore:null` when exhausted. CSV exports request snapshots, **not sales revenue**, with unknown numeric values blank. Formula-leading cells are prefixed with an apostrophe and all cells are quoted/escaped.
- Persistent fixed-window limits, shared by every connection/handler using the same database: login 10/minute, order requests 20/minute, events 60/minute. 429 returns `Retry-After:60`. Buckets contain no IP, raw user text, session identity or fingerprint. There are only three rate rows; counters saturate. These global limits deliberately trade shared-quota denial-of-service risk for no identifying data. Edge/transport abuse protection remains an operator responsibility; GET catalog output is bounded but not throttled here.
- Events allow only `catalog_view`, `product_view`, `cart_created`, `whatsapp_opened`, `assistant_used`. Store only aggregate lifetime counts across five possible rows. Extra event fields are rejected; no conversations, IPs, product histories, raw text or identifiers are recorded in analytics. These unauthenticated counters are approximate/untrusted and can be spoofed. A `whatsapp_opened` count is not a sent message or sale.
- Metrics are SQL aggregates over stored requests and separately recorded sales; event counters cannot create revenue. History/exports use indexed numeric cursors, no per-row database lookups. Catalogs are bounded and loaded once per transaction; stock loops issue at most one movement insert per merged cart line. Backup pages do not scan sales just to obtain event counters.

## Backup, export and operational limits

Backup pages are `ecoclean-logical-v1` objects with `catalog`, `orders`, `sales`, `movements`, `events`, and `nextBefore:{orders,sales,movements}`. Order backup rows additionally contain `idempotencyKey`, `inputHash` and normalized `input`; sale rows contain the immutable sale quote; movement rows use SQL field names. Sessions, authentication keys and abuse counters are excluded. Backup content still contains order comments/messages: treat it as private owner data and protect downloads/storage.

Each page is a consistent local transaction, **not a cross-page snapshot**. Pause business writes for a complete logical export. Request the first page, then follow each non-null collection cursor by another `before` request, collecting only that target collection from each response until its cursor becomes null. Different collections can have different cursors; do not assume one shared next cursor is sufficient. Preserve catalog/events from the first page. A full restore is intentionally not exposed as an endpoint: it requires a separately authorized owner-controlled destructive procedure with schema validation, isolated restore verification and a preserved original backup. JSON downloads are not a demonstrated recovery process. A quiesced operator SQLite backup including appropriate WAL handling is an additional deployment responsibility, not implemented here.

The store exports `createStore(path=':memory:')` and returns synchronous methods: `catalog({public?})`, `updateCatalog({products,version,settings?})`, `createOrder(input,idempotencyKey)`, `orders({limit?,before?})`, `updateOrder(id,status)`, `recordSale({orderId})`, `metrics()`, `backup({limit?,before?})`, `createSession(hash,expiresAtEpochMs)`, `hasSession(hash,nowEpochMs?)`, `revokeSession(hash)`, `rateLimit(bucket,limit,nowEpochMs?)`, `event(name)`, `close()`. Authentication/session/rate methods are for the trusted server adapter only, never a direct client RPC surface. Store domain rejections expose `ApiError.status`; unexpected database errors become generic API 500 responses. No plaintext-sensitive request logging is performed.

## Additive owner content, audit and interest routes

- `GET /api/content`: bounded published content page; public promotion visibility honors UTC start/end dates. Drafts are omitted.
- `GET /api/admin/content`, `PUT /api/admin/content`: authenticated, exact-Origin versioned editorial drafts/publication. Input fields: `{id,version,kind,title,body,status,source,reviewedAt,productIds,consent,startsAt,endsAt}`. Kinds `article|promotion|testimonial|kit`; statuses `draft|published`. Publication requires source/date; testimonials require consent. New version0; stale edits409. IDs and related products are validated, text is plain/escaped, not executable HTML.
- `GET /api/admin/audit`: bounded cursor page of commercial/editorial operations. Manual catalog stock/price changes record before/after values; sale and order events record operation IDs, not customer messages.
- `POST /api/events` additionally accepts exactly `{name,productId}` for `product_view|cart_added`, checking the active authoritative catalog. Separate aggregate product counters never create sales/revenue. The shipped client sends these only after explicit optional consent, off by default. No browser identifier/conversation is stored.
- `metrics.products` contains `{productId,views,cartAdds}`. Legacy aggregate event calls still work. Counters are approximate/untrusted and globally rate-limited.
- Logical backup pages now also include `editorial`, `audit`, `productInterest` with applicable independent cursors; no sessions/keys. The native consistent copy/restore utility is documented in [recovery](recovery.md); a destructive restore endpoint still does not exist.

## Verification evidence

Native command used (PowerShell, no npm dependencies):

```powershell
& "$env:LOCALAPPDATA\ms-playwright-go\1.57.0\node.exe" --test tests/api.test.mjs tests/store.test.mjs
```

The suite covers missing-module RED before implementation, catalog persistence/revisions, public draft exclusion, exact-Origin CSRF rejection, authentication/cookies/logout/expiry, durable rate limits, request repricing/idempotency, unknown facts, manual status/sale boundaries, rollback, independent database connections, bounded input/history, CSV injection and session-free backup. It is not evidence of frontend integration, production TLS/proxy correctness, simultaneous-process stress performance, security certification or successful restoration. Parent-owned adapter/security verification remains required.
