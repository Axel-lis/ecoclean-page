# EcoClean Evolution

Functional local commerce with a shared truthful catalog, server-rendered product pages, WhatsApp inquiries, a deterministic assistant and private SQLite-backed owner administration. **Not deployed and not a completed production migration.** External AI, billing and image diagnosis are disabled. Unknown prices/stock remain unknown; the initial catalog has no approved chemical instructions.

## Run the store without installing packages

Use Node **24.x**. The CRA baseline still has its original dependency requirements; the new store and its native tests do not.

1. Copy `.env.example` to `.env` locally.
2. Generate your own private key: `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Store it privately as `ADMIN_KEY`; there is no default key.
3. Set `ECOCLEAN_DB` to an absolute database filename in an existing private directory, outside the web root/repository. Set `APP_ORIGIN` to the exact loopback origin, e.g. `http://127.0.0.1:3000`.
4. Run `npm run dev:store`, or `node --env-file=.env server/dev.mjs`.
5. Open `/tienda`, `/productos/magic-powder`, `/carrito` and `/admin` on that origin.

The listener intentionally binds only to loopback. It is not a production TLS server and must not be exposed to the internet. `ECOCLEAN_DB=:memory:` is for disposable tests only: those records vanish on shutdown. The owner administration changes the server catalog, not a browser copy. The retained CRA landing uses the initial seed, not the live database; it is not a second live administration surface.

## Verify

```sh
npm run test:native
# Equivalent: node --test tests/*.test.mjs
```

The current environment has an alternate verified Node24 executable documented in [environment](docs/environment.md); global Node/PATH settings were not changed. Native tests, SSR and local browser workflows have execution evidence in [verification](docs/verification.md). CRA `npm test`/`npm run build` remain unavailable because its dependency installation is incomplete. Do not confuse that limitation with the independently runnable store.

## Documentation

| Need | Guide |
| --- | --- |
| Owner operations | [Manual de administración](docs/owner-guide.md) |
| API, schema and order states | [API contract](docs/api.md), `server/schema.sql` |
| Money/catalog/cart | [Shared domain](docs/domain.md) |
| Assistant, kits, calculator, planner, provider disablement | [Assistant](docs/assistant.md) |
| Architecture, migration, deployment boundaries | [Architecture and operations](docs/operations.md) |
| Backup and restore | [Recovery](docs/recovery.md) |
| Services, quotas, cost and legal evidence | [Free services](docs/free-services.md), [security/privacy](docs/security.md) |
| Audit, progress and remaining work | [Audit](docs/audit.md), [feature log](odd/tasks/ecoclean-evolution.md) |

No push, PR, deployment, account provisioning, trial or billing activation was performed. Independent local commits preserve the requested delivery strategy. The original CRA commands `start`, `test`, `build`, `eject` were not repurposed; do not run `eject` as a migration strategy.
