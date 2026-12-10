# Architecture, maintenance and deployment boundaries

## Decision

Keep the CRA baseline reversible and add a dependency-free progressive SSR store. Shared ESM domain modules run in the browser and on Node24; the server owns commercial authorization, prices and stock. This is an implemented local application, **not a zero-cost hosted deployment**.

| Candidate | Assessment |
| --- | --- |
| CRA5/React18 | Existing landing retained; original commands unchanged. CRA is in maintenance mode ([React announcement](https://react.dev/blog/2025/02/14/sunsetting-create-react-app)). Product identity now comes from the shared seed; live owner data belongs to the new server, not the legacy seed view. |
| Vite + React | A future build-tool migration can replace CRA without replacing domain logic. Vite alone supplies neither SSR, auth nor persistence. No package migration was attempted while dependency acquisition is unavailable. |
| Astro | Attractive HTML-first catalog option, but dynamic owner data needs an adapter/runtime or reliable rebuilds. New dependencies do not solve free hosting or missing commercial facts. |
| Native SSR + SQLite | Implemented and tested locally. Small bounded catalog, no external inference, no frontend package installation, complete indexable HTML. SQLite path must be private and durable. |
| Workers + D1 | Conditional zero-cost hosting candidate; requires an actual asynchronous D1/HTTP adapter and transaction/concurrency verification. Native `node:sqlite`/filesystem cannot simply be uploaded. |
| Supabase Free | PostgreSQL/edge-runtime migration, another dependency and documented inactivity suspension. Not selected. |

`server/store.mjs` owns persistence and transactions; `server/api.mjs` owns cookie/Origin boundaries; `server/application.mjs` and `views.mjs` own public HTML and explicitly allowed assets. `storefront/` uses native forms and ESM, not an additional UI framework. A public view never authorizes administration.

## Data and performance

See `server/schema.sql`: bounded catalog/settings, idempotent requests, distinct manual sales, stock movements, hashed sessions, fixed rate buckets, aggregate events/product interest, versioned editorial records and private audit history. Prices are integer ARS minor units; unknown is null. Query ownership is explicit; public rendering loads one catalog and one bounded content page, never per-product API/database requests. History and exports use indexed cursors. Original photographs remain lazy-loaded with dimensions; modern image conversion and measured Web Vitals remain pending.

## Reversible local operation

1. Keep `8091464` as the original audit checkpoint and the local work-unit history.
2. The native store runs separately with a new private database. No existing production database was migrated.
3. Original CRA start/build commands still target the landing. The native store owns `/tienda`, `/productos/*`, `/carrito`, `/guias`, `/admin`, `/api/*` when running its listener.
4. Do not route production traffic to it until deployment, legal facts and data approval gates are satisfied. A rollback is routing traffic back to the original landing while preserving/exporting the separate private database—not deleting commercial records.

## Production release prerequisites

- Explicit authorization for the selected destination, account and operation. No ambient credentials may be reused.
- Verify actual free account terms and hard error-on-quota behavior. No paid plan, billing method or trial. Vercel Hobby is noncommercial-only; actual deployed plan is unknown.
- For Workers/D1: implement and test the real adapter, schema initialization, concurrency, authentication, consistent backups and restore. `/tmp` on Workers is per-request and not durable SQLite storage.
- For a Node host: independently verify legitimate perpetual-free commercial use, durable private storage, HTTPS, backups, region and limits. None has been established here.
- Configure owner-generated secret, exact HTTPS origin and verified contact/delivery/legal data. Revoke previous sessions on migration/restore. Never expose the loopback development listener publicly.
- Complete content/chemical approval, privacy/retention/transfer review, legal notices, dependency/image/QR review and applicable accessibility/performance checks.

No automatic deploy script is supplied because there is no verified runtime-compatible destination/account. Supplying an untested wrangler config pointing at a nonexistent D1 binding would not make this deployable. No computer is required to serve external AI; local execution is development only, not the proposed production operating model.

## Maintenance

Run native tests before edits; preserve valid previous behavior, unknown-fact semantics and failed-write invariants. Use version checks on catalog, editorial content and owner-reviewed sales. Back up before upgrades and test restoration to a separate path. Keep keys/password-manager entries and private exports out of Git. Review provider terms/quotas before any future adapter; the default remains disabled. Owner content templates remain editable drafts. See the feature log for deliberately incomplete release capabilities rather than treating this document as a completion claim.
