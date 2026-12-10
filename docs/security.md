# Security, privacy and legal release review

## Implemented controls

- Private APIs require server-held high-entropy-key authentication, opaque expiring HttpOnly/SameSiteStrict cookies, Secure outside loopback, hashed sessions and server-side revocation.
- Every mutation requires exact Origin; no frontend role flag, permissive CORS or client commercial fact can authorize changes.
- Bounded bodies/headers/URLs, development connection/read deadlines, parameterized SQLite, bounded catalog/history, rate caps and short atomic transactions.
- Catalog and editorial revisions prevent lost updates. Sales bind to the reviewed catalog revision; stock writes, sale and audit records commit together or roll back.
- Public views exclude drafts/inactive products and escape text. CSP limits scripts/styles/connections to self; no remote fonts, embedded map, model download or inference is needed by the store.
- Secrets and private databases are excluded from Git. No default admin key, paid service, billing method or production change exists.
- Browser carts are temporary and untrusted. Server-generated inquiry previews revalidate current prices/stock; opening WhatsApp never proves sending, payment or sale.

## Privacy and metrics

No fingerprinting, raw search query/conversation analytics or personal event identifier. Product-interest counters are optional via an explicit browser checkbox, off by default; only allowlisted events/product IDs reach aggregate tables. No price/role/stock is accepted from analytics. They are unauthenticated approximate counters and can be spoofed; shared global quotas can be exhausted by another visitor. Actual request/sale metrics are separate.

Request comments are stored only when a person generates a request and can contain personal data despite the warning. Owner identity, retention periods, deletion/access procedures and international transfer safeguards must be supplied/reviewed before public operation. Backups contain private business/request data; restrict access. No generic public upload endpoint exists. New image upload/EXIF removal and QR generation are withheld rather than shipping unvalidated parsers or fake QR patterns.

## Argentine official sources reviewed on2026-12-10

- [Ley25.326, updated text](https://www.argentina.gob.ar/normativa/nacional/ley-25326-64790/actualizacion): relevant/non-excessive data, purpose and recipient disclosures, security/confidentiality, access/correction/deletion rights and international transfer restrictions. Applicability, registry obligations, lawful basis and hosting-country safeguards need human review. A foreign provider's DPA is not alone proof of lawful Argentine transfer.
- [Ley24.240, updated text](https://www.argentina.gob.ar/normativa/nacional/ley-24240-638/actualizacion): truthful information, safety instructions, binding offers/advertising and delivery/payment conditions. Updated distance-contract withdrawal provisions differ from the original text. Current implementing rules, withdrawal-button obligations, seller identity and product-specific regulation remain legal release work.

The privacy screen/manual are operational drafts, not legally validated terms. No WCAG/security certification, dependency vulnerability clearance, production TLS review, hosting-region compliance or legal compliance is claimed.

## Verified and residual risk

Independent probes exercised auth/Origin/XSS/rejection invariants and real concurrent SQLite writers. They found stale owner-reviewed sale repricing; a committed regression and scoped recheck confirmed the revision fix. A separate extension verifier found editorial publication checks bypassed by a hand-edited restored database; owner writes and recovery now reuse the same validator, and scoped5/5 recheck confirmed rejection without publishing a destination. Native recovery verifies a new destination without overwrite and session invalidation. See verification evidence for exact scope. Remaining risk includes production deployment/abuse policy, key recovery/rotation operations, retention/deletion/refunds, dependency supply chain, image/QR processing and unreviewed historical CRA marketing/educational copy. The new assistant never imports that copy as approved knowledge.
