# Local runtime and network diagnosis

## Working route

The existing executable `%LOCALAPPDATA%\ms-playwright-go\1.57.0\node.exe` reports **v24.11.1** and runs the native tests/server. In PowerShell, use `& "$env:LOCALAPPDATA\ms-playwright-go\1.57.0\node.exe"`. No global PATH/runtime configuration was changed. Other machines should install/use their own approved Node24 runtime, not assume this path exists.

## Evidence collected on 2026-12-10

| Check | Observed result |
| --- | --- |
| PATH `node` | `C:\Program Files\nodejs\node.exe`, v22.18.0 |
| Cached Playwright1.57 runtime | v24.11.1, executed successfully |
| Cached Playwright1.50 runtime | v22.13.1 |
| Default npm wrapper | npm11.5.2, wrapper can redirect to the user prefix |
| Explicit system npm CLI under Node24 | npm10.9.3; verified without wrapper redirection |
| Corepack | Installed; no cached pnpm/yarn availability claimed |
| nvm/fnm/Volta/Bun/pnpm | Not resolved from PATH; common nvm/fnm/Volta/pnpm locations absent; partial Bun directory is not a runnable installation |
| `node:sqlite` | Available; Node24 emits an experimental warning |
| Effective registry / strict SSL / offline | Official HTTPS npm registry / true / false |
| npm proxy / https-proxy | Both null |
| Proxy environment | HTTP_PROXY, HTTPS_PROXY, ALL_PROXY unset; NO_PROXY set; credentials not inspected or printed |
| DNS lookup | registry.npmjs.org resolved to208.91.112.55 |
| Native HTTPS ping | Timed out after10seconds |
| Registry hosts override | None found in inspected hosts file |
| CRA cache | `npm cache ls react-scripts --parseable` returned no entries; react-scripts directory empty and .bin absent |
| Earlier installation | Timeout, then npm internal error after tarball network failures; causation unconfirmed |

No host-versus-isolated-agent network difference was established. Public documentation tools could retrieve official pages; that does not prove the host shell can install packages or authorize bypassing network controls. No DNS override, alternative registry, TLS bypass, proxy change, security-control change or global installation was attempted. Repeating npm ci without new connectivity evidence is not useful.

## Impact is limited

CRA build/Jest, additional vetted dependencies and a real Cloudflare runtime/QR decoder remain unavailable through the approved installation path. Native domain, SQLite/API, SSR, recovery and browser-local workflows run independently. Their tests do not require `npm ci`.
