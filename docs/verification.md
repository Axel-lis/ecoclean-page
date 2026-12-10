# Execution evidence — local implementation

**Final native suite:37 passed,0 failed,0 skipped on Node24.11.1.** This does not certify the complete original scope or production. No hosted deployment, external AI call or paid service was involved.

## Commands and outcomes

| Check | Observed outcome |
| --- | --- |
| Explicit cached Node24 `--test tests/*.test.mjs` |37/37 pass; SQLite experimental warning noted |
| Native `--check storefront/store.mjs` and `--check storefront/admin.mjs` | Successful syntax checks |
| `git diff --check` | No whitespace errors |
| `storefront/optimize-images.ps1` |12 derivatives generated from6 unchanged originals |
| CRA build, isolated current and8091464 baseline | Both failed: missing react-scripts; not change-caused |
| npm registry/DNS/HTTPS | Unavailable through shell; no installation retries without new evidence |

Before implementation, domain/API/assistant/tools/SSR/recovery tests failed with missing modules. Editorial and metrics tests failed with missing methods/unsupported events. The sale-review regression failed with a missing expected rejection; the oversized-photo assertion failed against the original image. Subsequent focused and full runs passed. No RED/GREEN history is inferred from mere test presence.

## Browser execution using disposable memory databases

- Catalog → product → add quantity → cart → server-generated quote → encoded historical-number WhatsApp link. Unknown price/stock remained explicitly unknown, not zero/available. The link was inspected, not treated as a sent message or sale.
- Owner login → edit a test-only product/presentation/price/stock → current-price quote → manual confirmation → delivery → separate sale → stock3→2 and exactly one recorded sale. Test price1234.50ARS existed only in the discarded memory fixture, never in the real seed.
- Assistant on real unapproved records abstained and offered human contact. Calculator example2000ARS/10 supplied liters displayed200ARS/liter with user-assumption warning. Planner produced a printable30-day template from selected rooms/time.
- Editorial draft remained absent from public guides; source/date plus explicit publication confirmation exposed the isolated test article. No real article or testimonial was fabricated/published.
- Explicit optional metrics consent then one product view/add produced `{views:1,cartAdds:1}` and zero sales/revenue in that new fixture. Consent was false in a fresh browser context.
-390×844 and1280×900 checks found no horizontal overflow. All6 served photographs decoded. Keyboard Tab reached “Saltar al contenido”. Screenshots: [mobile](store-mobile.png), [desktop](store-desktop.png). This is not a complete keyboard/screen-reader/browser matrix or WCAG2.2AA certification.

## Independent security/data verification

Against an isolated scratch copy, the verifier exercised forged/expired/revoked sessions, production cookie attributes, exact-Origin rejection, bounded JSON, public draft exclusion, XSS escaping, invalid catalog/cart data, exports and real simultaneous SQLite writers.26 logged rejections preserved business and database/WAL/SHM hashes. Stock did not oversell; concurrent same-revision catalog edits yielded one success and one409.

It found a realistic defect: a sale could reprice after the owner reviewed the screen. The correction binds sale submission to the captured catalog revision. Independent scoped recheck2/2 passed: stale/missing revision409 with unchanged business hash; fresh revision succeeds; retry does not decrement again. Regression committed in `tests/sale-review.test.mjs`.

A separate scoped verification of the later editorial/interest/recovery extensions found restore bypassing editorial publication approval on a hand-edited backup. Owner writes and recovery now share `validateEditorial`; a malformed published testimonial is rejected before destination publication. The retained regression first failed, then passed. Independent scoped recheck5/5 confirmed invalid restore exit1/no destination/source unchanged, valid draft/published round-trips, and refused destination overwrite. That verifier also independently rebuilt/decoded all12 derivatives and confirmed all14 original JPEGs match baseline bytes. These bounded checks do not extend to production security certification. `tests/concurrency.test.mjs` retains actual simultaneous-writer stock/revision probes as a runnable regression.

## Measured performance, not scores

The initial browser resource inspection showed8,497,477 encoded image bytes for the6 originals. After native derivative generation, the inspected6 high-resolution derivatives totaled741,312 bytes (each under183KB). Responsive480px alternatives are also served. This measures these image resources, not total page weight, load speed or Core Web Vitals. The native store requested zero third-party resources in the inspected page. No Lighthouse score, INP/LCP/CLS threshold, load-test result or CRA bundle result is claimed.

## Remaining proof and capability gaps

Production host/TLS/runtime adapter, legal/retention/region settings, real owner-approved catalog instructions/prices/stock, QR encoder+independent decoding/print tests, new-image upload validation/EXIF pipeline, refund/correction workflows and full accessibility/performance matrix remain incomplete. External inference/vision are intentionally disabled. No fabricated commercial fixtures were retained outside tests or disposable memory sessions.
