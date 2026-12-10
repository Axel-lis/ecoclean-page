# EcoClean engineering rules

## Start here

Read `odd/tasks/ecoclean-evolution.md` and `docs/audit.md` before continuing. Baseline application is CRA5/React18, Spanish UI, natural green/cream palette, and existing product photographs. Preserve unrelated work, including the pre-existing `.atl/` directory.

## Non-negotiable boundaries

- AI budget is USD 0. No billing activation, payment methods, temporary trials, quota evasion or automatically billable overages.
- No production deployment, remote provisioning, destructive migration or external account changes without explicit authorization.
- Do not replace the site's owner-operated WhatsApp channel with paid APIs or unofficial automation.
- Never fabricate products, prices, stock, testimonials, certifications, instructions, health benefits or environmental claims.
- Missing facts remain unknown and configurable. An unknown price is not zero; unknown stock is not available stock.
- AI must be optional. Never ship business logic that requires an external inference API or a personal computer to stay running.
- Keep secrets server-side. A frontend-hidden route or localStorage flag is not administrative authorization.

## Current facts and content review

- Seven existing catalog identities historically came from Products.js and are now centralized in `src/domain/commerce.mjs`; both native commerce and the retained React catalog consume that seed. Owner-updated live data belongs to the private server database, not the legacy seed view.
- `src/constants.js` centralizes current contact information. The existing WhatsApp number is source data, not evidence of current owner verification.
- `alumbre.jpg` is an alum photograph, not citric acid. Do not publish it as Ácido Cítrico.
- Existing dosage, compatibility, safety and environmental copy has no recorded owner approval. Do not promote it into approved assistant rules, calculators or product instructions without provenance.
- Do not infer that additional asset photographs represent current products for sale.

## Implementation conventions

- Prefer existing dependencies and native browser features. No vector database, heavyweight automatic model download or speculative service layers for a seven-product catalog.
- Centralize product records before reusing them in catalog, recommendations, cart, administration and SEO.
- Store money as integer ARS minor units; format only at the presentation boundary.
- Cart data from browsers is untrusted. Revalidate product identity, presentation, quantity, current price and availability on the server before an order request.
- Keep cart-created, request-generated, WhatsApp-opened, owner-confirmed and delivered states distinct. Opening a URL does not prove a sent message or a sale.
- AI may interpret intent, not assert facts. Deterministic validation and approved catalog records own the final answer. Abstain and offer human contact when facts are insufficient.
- Do not implement an external provider until official economic/privacy/region/terms evidence supports it. Provider replacement or disablement must not change commercial logic.
- No conversations or unnecessary personal data in analytics by default; no fingerprinting. Metrics must describe observed events, not inferred sales.
- Owner content assistance produces editable drafts, never autonomous publication or price/stock changes.

## Verification and delivery

- Node `24.x` is the declared runtime. New commerce runs without package installation: `node --test tests/*.test.mjs`, `node --env-file=.env server/dev.mjs`. The retained CRA path is `npm ci`, `npm test -- --watchAll=false --runInBand` with `CI=true`, and `npm run build`.
- Observe a meaningful deterministic failing test before each behavior change, then implement and verify. Preserve existing behavior through regression tests.
- Report actual commands and outcomes. Do not label tests, WCAG conformance, Lighthouse scores or security checks passed when they were not run.
- npm registry connectivity and CRA dependencies remain unavailable. A cached local Node24.11.1 runtime was verified and native domain/API/SSR/browser/recovery checks run independently. Do not turn a CRA-only blockage into a global engineering stop, and do not claim the CRA build passed.
- User chose independent deliveries targeting `master`; local feature branches only until explicit authorization for remote publication. Keep tests and docs with their behavior.
- Global receipt-driven review is explicitly off. Do not enable or start it automatically; ordinary functional and security checks still apply.

## Outstanding operational work

`server/` and `storefront/` implement local SQLite-backed private administration, native APIs/SSR, catalog/details/cart/WhatsApp, audit/history, editorial drafts/publication, optional aggregate product interest and backup/restore-to-new-file. `src/domain/` implements conservative assistant/kits/calculator/planner/drafts. All real seed knowledge remains unapproved and must hand off safely.

The development listener is loopback-only, with explicit owner-generated key and database path; no default credential or production deployment exists. Do not expose it publicly. Node SQLite is not a Cloudflare D1 adapter, and Workers temporary files are not durable storage. QR generation, new image uploads, production adapter/free hosting, legal/retention configuration, refunds and production verification remain incomplete. External inference/vision stay disabled. No infrastructure provider was provisioned; do not call the platform production-ready. Original photographs are unchanged; native store derivatives are generated by `storefront/optimize-images.ps1` using Windows System.Drawing, with no runtime dependency on Windows for serving those files.
