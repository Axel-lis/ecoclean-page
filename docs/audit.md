# Initial audit — 2026-12-10

EcoClean is a static Spanish-language React landing, not yet an operational store. No paid services were activated and production was not modified.

## Verified baseline

| Area | Evidence | Consequence |
| --- | --- | --- |
| Stack | React 18.3.1 range, react-scripts 5.0.1, Node 24.x; package.json | Retain current frontend initially; assess obsolete build tooling separately. |
| Catalog | Products.js, seven name/image/description entries | No known prices, variants or stock. Unknown must not mean zero or available. |
| Knowledge | Separate Education.js records | Existing instructions are not evidence of owner approval. |
| Photo identity | Ácido Cítrico imports alumbre.jpg | Suppress the mismatched image until replaced by owner. |
| Contact | constants.js | Reuse existing WhatsApp number; owner must confirm it and delivery details. |
| Commerce | Outbound WhatsApp links only | Opening WhatsApp is not a sent message, confirmed order or sale. |
| Persistence/auth | None found | Local browser storage cannot serve as secure owner administration. |
| Mobile | Navbar CSS hides normal links under 480px | Provide accessible mobile navigation. |
| SEO | Existing metadata; og:url points at another Vercel hostname | Stable product URLs, canonical configuration and indexable content needed. |
| Privacy | External fonts/map; no explanation found | Minimize third-party requests and explain remaining processing. |
| Tests | One landing smoke test; no domain tests | Establish deterministic commerce and safety tests first. |

## Inspection limits

Deployed home inspected using Playwright, including a 390×844 full-page [baseline screenshot](../ecoclean-baseline-mobile.png). No authenticated hosting account was inspected; the deployed account's plan is unknown. No Lighthouse score, WCAG compliance, dependency security clearance or owner approval is claimed. Existing environmental, safety and dosage statements require review before reuse in recommendations.

## Implementation sequence

1. Central truthful catalog → details → cart → WhatsApp inquiry.
2. Approved-facts recommendation engine with human handoff when facts are missing.
3. Server-authorized persistent owner administration; no fake localStorage admin.
4. QR and practical planning/calculation tools using that catalog.
5. Indexability, privacy, security, measured checks and operational guides.

## Hosting evidence collected

- [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/): Free plan 100,000 requests/day and 10ms CPU/invocation; D1 free quotas listed as 5 million rows read/day, 100,000 written/day and 5GB total. Free-limit exhaustion must fail closed, not trigger paid upgrades. Commercial terms, local execution and operational constraints still need verification before deployment.
- [Vercel Hobby](https://vercel.com/docs/plans/hobby): public pricing inspected; actual project plan not known. Do not infer commercial eligibility from the public URL or free resource allowance.

External AI and image diagnosis remain disabled until economic, privacy, regional and operational requirements are verified using official documentation. The deterministic path must not depend on that research succeeding.

## Execution evidence and current blocker

| Command | Observed result |
| --- | --- |
| `git status --short` | Pre-existing untracked `.atl/`; no tracked edits at baseline. |
| `gentle-ai review mode status` | Explicit global OFF; preserved. |
| `npm ci --no-audit --no-fund`, 120s limit | Timed out; engine warning: Node22.18.0 installed, Node24.x declared. |
| Same install, one bounded 600s attempt | npm reported `Exit handler never called!`; installation incomplete. |
| `npm ping --fetch-retries=0 --fetch-timeout=15000` | `ETIMEDOUT` connecting to `https://registry.npmjs.org/`. |
| CRA tests / production build | Not run: required dependencies could not be installed. |

The engine mismatch is confirmed, but is not established as the cause of the installation failure. Registry connectivity is independently unavailable. No proxy, registry, certificate, billing or system runtime settings were changed to work around it. No functional implementation or passing-test claim is made. Restore approved registry connectivity and Node24 before resuming verified application work; continuing with unverified source requires a separate explicit decision.

## Resumed implementation — correction to checkpoint limitation

The paragraph above describes the original checkpoint, not the current engineering stop. The user explicitly rejected treating CRA installation as a global blocker. A cached Node24.11.1 runtime was found and executed; native domain/API/SQLite/SSR/recovery and local browser workflows were implemented and verified independently. See [environment](environment.md), [verification](verification.md), [architecture](operations.md) and the feature log. CRA build/Jest remain unverified, but no longer gate unrelated native work. The original photographs are preserved; native storefront derivatives avoid multi-megabyte downloads. No public deployment or billing change occurred.
