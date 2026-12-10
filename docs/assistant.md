# Deterministic assistant and owner tools

These reusable native ES modules implement the bounded domain part of T2/T4 (S4, S6, S8). They import the read-only commerce domain. They do not implement routes, UI, persistence, QR encoding, authentication, publishing, external inference, or deployment. All seven real seed records currently lack approved knowledge: the correct result is a human handoff, not chemical advice.

## Quick integration

```js
import { createAssistant, extractIntent, recommendProducts, approvedCatalog } from '../src/domain/assistant.mjs';
import { buildKit, quoteKit, calculateCosts, createPlan, exportPlan, createOwnerDraft } from '../src/domain/tools.mjs';

const assistant = createAssistant(); // Reuse one instance; external inference disabled.
const answer = await assistant.respond('Quiero limpiar grasa en cerámica', currentCatalog);
const health = assistant.status(); // {state:'disabled', attempts:0, requestCap:20, failures:0, vision:false}
const kit = buildKit({ goals: ['grasa'], surfaces: ['cerámica'], alreadyOwned: [], budgetMinor: null }, currentCatalog);
// After the user edits selection: revalidate on the server, using the current catalog.
const quote = kit.selection.length ? quoteKit(kit.selection, currentCatalog) : null;
const costs = calculateCosts({ priceMinor: null, units: 1, preparedLiters: null, applications: null });
const plan = createPlan({ dailyMinutes: 20, tasks: [
  { room: 'Cocina', task: 'Ordenar', frequency: 'daily', minutes: 10 },
] }, currentCatalog);
const printable = exportPlan(plan);
const draft = createOwnerDraft({ productId: currentCatalog[0].id, kind: 'product' }, currentCatalog);
```

These imports must be resolved relative to the integrating file. No Node-only modules, network calls, DOM APIs, dependencies, storage, or secrets are required by the domain. Render all returned catalog/user text as text, never unescaped HTML. Catch validation exceptions at the UI/API boundary and show their Spanish messages. Do not log conversations by default.

## Assistant API

| Export | Contract |
| --- | --- |
| `extractIntent(message)` | Synchronous, maximum 2,000 characters. Returns `{surfaces, environments, problems, preferences, budgetMinor, blockedReason}`. Money is integer ARS minor units or `null`. Invalid numeric budgets throw; `blockedReason` is `null`, `safety`, `manipulation`, or `unknown`. |
| `approvedCatalog(catalog)` | Fresh validated copies of active, approved records with nonempty source, real calendar review date, applications, compatible materials, instructions and precautions. Invalid catalog fails closed to `[]`. Mixture/combine instructions are excluded, even if marked approved. |
| `recommendProducts(intent, catalog)` | Pass the result of `extractIntent`, not model-created intent. Returns fresh authoritative records, never generated facts. Requires every requested material explicitly compatible and not explicitly incompatible, every problem/preference in approved applications. A budget requires a known presentation price within that budget and stock not explicitly zero. Unknown stock remains unknown. |
| `createAssistant(options?)` | Returns `{respond, status}`. `respond(message,catalog)` is async, returns `{intent,products,question,message,handoff,providerState,vision:false}`. `handoff` means contact is offered, not that any message was sent. |

Recognized materials: cerámica (also azulejo/azulejos/cerámicas), vidrio, acero (also the phrase acero inoxidable), madera, mármol, granito, aluminio, plástico, tela. Problems: grasa, sarro, manchas, olor, polvo; generic limpiar/limpieza maps to limpieza. Environments: cocina, baño, dormitorio, living, patio, lavadero. Preferences: sin perfume, sin fragancia, económico. Budgets use `presupuesto`, `hasta`, or `maximo`, optional `$`, plain digits and up to two decimal places; no thousands separators. Example: `presupuesto 200,50 pesos` means 20,050 minor units.

The finite Spanish vocabulary deliberately abstains on unfamiliar words/materials rather than guessing. Synonyms outside the listed vocabulary need reviewed additions and regression tests. Missing material/problem asks exactly: “¿Qué material querés limpiar y qué problema querés resolver?” An unapproved seed request says it lacks sufficient approved records and offers EcoClean contact. The domain does not create a WhatsApp URL or duplicate the shared contact number.

Mixtures, dilution/dosage, safety, disinfection, pets, allergies, children, exposure and health-related queries hand off before any provider call. Recognized prompt injection, system-instruction extraction and price/stock manipulation also fail closed. Unrecognized injection cannot acquire authority: unknown vocabulary abstains, and provider output never supplies product facts. This is a conservative classifier, not a universal language understanding or emergency diagnosis system. A verified sheet must still be reviewed by its owner; the module does not independently certify its content.

### Optional interpretation seam (not a configured service)

```js
// Test or future server-only adapter, only after the service gate is approved:
const instance = createAssistant({
  enabled: true,
  provider: async ({ input, signal }) => JSON.stringify(extractIntent(input)),
  timeoutMs: 1000, requestCap: 20, failureThreshold: 3, cooldownMs: 30000,
});
```

No credentials are read or requested. Providing a function does not enable it: `enabled:true` is also required. No function means disabled. A future adapter is trusted application code performing asynchronous I/O and honoring `AbortSignal`; it is not arbitrary user code. It must enforce response byte/token limits during transport, not just after buffering.

One call may be in flight; no retries, queues, per-product calls or external fan-out. Lifetime attempts are counted **before** awaiting the provider; hard cap 0–1,000 (default 20), no automatic reset. Timeout 1–5,000 ms; failure threshold 1–10; cooldown 1–60,000 ms. Consecutive failures open the circuit, cooldown permits one new attempt, success clears failures. The injectable `now` function is for deterministic tests. `status()` has no raw requests, output, errors or credentials; states are `disabled`, `ready`, `busy`, `quota`, `circuit`. Each answer adds `interpreted` or `fallback` as applicable.

The provider returns **only a JSON string**, maximum 4,096 characters, with exactly the six intent keys above. Array fields allow at most ten strings, each at most 80 characters, drawn from the deterministic extraction; scalar fields must match it. Missing/extra keys, invented materials, facts, prose, malformed JSON, exceptions and timeouts fall back. Raw output and error details are never returned. Valid interpretation is advisory/health evidence only: it does not alter the original intent, recommendations, compatibility, prices, stock or instructions. No generative prose is exposed. The deterministic answer remains available without provider success.

Timeout settles the caller and aborts the signal, but JavaScript cannot forcibly stop a function that ignores cancellation or blocks the event loop. Circuit and attempt caps bound further calls. Caps are per instance/process, **not** durable organization-wide economic quotas: keep external services disabled until a server-owned global cap, consent/redaction policy and verified non-billable service account also exist. See [official service evidence](free-services.md).

## Tools API

### Editable kits

`buildKit({goals=[],surfaces=[],alreadyOwned=[],budgetMinor=null},catalog)` returns `{selection,quote,editable:true,budgetStatus,message}`. Goals/surfaces are arrays of strings (at most 20, each at most 120 characters), owned IDs at most 100. Catalog is bounded by shared validation (100 records). All matched problems and surfaces must have approved support; no manufactured seed kits. The deterministic selection follows catalog order, picks each product's least expensive nonzero-stock presentation, and caps at 50 lines. It is a suggestion, not an optimizer, coverage guarantee or mixing procedure. Unknown stock is never labeled available. Owned products are omitted.

With a budget, unknown prices and lines exceeding the remaining budget are omitted. Without a budget they may be selected, but any unknown amount makes `quote.totalMinor:null`, never zero. Empty selections have `quote:null`. `budgetStatus` is `no-match`, `unknown`, `not-set`, or `within`. Budget filtering is conservative; it cannot prove coverage or affordability of omitted unknown-price products.

`quoteKit(selection,catalog)` requires approved active records and delegates quantities, current presentations, price, stock and line merging to `quoteCart`. Selection rows are `{productId,presentationId,quantity}`; extra client price fields have no authority. It quotes a user's chosen collection, not compatibility of arbitrary combinations: no use/mixing recommendation is implied. Current catalog revalidation on the server is mandatory; a client result is not an order authorization.

### Costs, not dilution instructions

`calculateCosts({priceMinor,units,preparedLiters=null,applications=null})` returns `{totalMinor,perLiter,perApplication,assumptions,assumptionsLabel,formulas}`. `priceMinor` is `null` or a positive integer at most 100,000,000; units is a positive integer at most 10,000. Prepared liters is a supplied total (not per-unit), 0.01–100,000, at most three decimal places; applications is a supplied total positive integer at most 1,000,000. Strings, nonfinite numbers, negatives, zero, unsafe precision and excessive values throw. Unknown price yields unknown costs.

Formulas are visible: `priceMinor * units`, total/preparedLiters, total/applications. Unit costs are exact, unrounded rational pairs `{numeratorMinor,denominator}`; per-liter numerator is total minor units × 1,000 and denominator is integer milliliters, avoiding fractional money arithmetic. Per-application numerator is total and denominator is applications. Presentation may round a quotient explicitly, but it must not replace exact stored money. All assumptions are labeled user-supplied, not verified yields. No concentration, dilution, chemistry, health/environmental benefit or savings comparator is invented.

### User-selected planner

`createPlan({tasks=[],dailyMinutes=30},catalog=[])` returns `{tasks,dailyMinutes,warning}`. At most 50 user-selected tasks; daily budget and each duration are positive integer minutes at most 480. Each task has `room` (1–80 characters), `task` (Ordenar/Barrer/Aspirar/Limpiar/Revisar/Ventilar, case-insensitive), `frequency` (`daily|weekly|monthly`) and `minutes`. No tasks are manufactured. It is a 30-day template, not a calendar, notification service, or chemical procedure.

Tasks are scheduled in input priority order at the first day with enough time for **all** recurrences. Daily reserves every day, weekly repeats every seven days starting within days 1–7, monthly runs once within days 1–30. Unfittable tasks have `scheduledDay:null`; the caller must let users edit priorities, time and tasks. Optional `{productId,surface,goal}` attaches only compatible approved instructions, precautions, source and review date; invalid approval/compatibility throws. There is no provider scheduling or chemical sequencing.

`exportPlan(plan)` creates Spanish plain text grouped as Diario/Semanal/Mensual, with room, selected task, minutes, start day or pendiente. Technical instructions remain in the structured plan for separate display beside provenance, not automatically embedded into a free-form task. Export is a text template, not ICS or a download side effect.

### Editable owner drafts

`createOwnerDraft({productId,kind='product'},catalog)` supports `product`, `social`, `education`; returns `{status:'draft',requiresOwnerReview:true,productId,kind,missingFields,text}`. Uses actual product name/category/presentations/known prices and stock. Never reuses unapproved legacy description as an assertion. `education` includes applications, compatible/incompatible materials, instructions and precautions only from approved sheets, with source/date. Missing presentations, price, stock or approved knowledge are flagged. No save/publish/price-update capability exists; authenticated integration and owner approval remain outside this module.

## Verification and boundaries

Native runner (PowerShell, no dependencies, no scratch files):

```powershell
& "C:\Users\ALiscovsky\AppData\Local\ms-playwright-go\1.57.0\node.exe" --test tests/assistant.test.mjs tests/tools.test.mjs
```

The suites use the real unapproved seed plus explicitly fictional isolated fixtures. They cover approval, authoritative prices, safety/unknown-material abstention, injection, provider timeout/concurrency/quota/circuit/fallback, kit ownership/budget/unknown totals, calculator validation and recurring planner limits, drafts and shared quote behavior. RED was observed before implementation (both imports missing); final execution evidence is in the implementation handoff. No existing commands were changed; differential command-history testing is inapplicable. Browser/UI/server integration, external provider execution, WCAG and production hosting are not claimed verified. QR and other S6/S7/S8 delivery work remains parent-owned. Vision is always false; there is no photo input, model download or image diagnosis.
