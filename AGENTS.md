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

- Seven existing catalog entries originate in `src/components/Products/Products.js`.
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

- Node `24.x` is the declared runtime. `npm ci`, `npm test -- --watchAll=false --runInBand` with `CI=true`, and `npm run build` are the declared local path.
- Observe a meaningful deterministic failing test before each behavior change, then implement and verify. Preserve existing behavior through regression tests.
- Report actual commands and outcomes. Do not label tests, WCAG conformance, Lighthouse scores or security checks passed when they were not run.
- Current session discovered unavailable npm registry connectivity and incomplete dependencies; resolve the environment before claiming runnable frontend verification.
- User chose independent deliveries targeting `master`; local feature branches only until explicit authorization for remote publication. Keep tests and docs with their behavior.
- Global receipt-driven review is explicitly off. Do not enable or start it automatically; ordinary functional and security checks still apply.

## Outstanding operational work

Persistent database, authenticated owner administration, server API, external AI adapter, business metrics, cart, product routes and deployment migration are not implemented at this checkpoint. No infrastructure provider has been selected or provisioned. Do not describe the landing as a completed platform.
