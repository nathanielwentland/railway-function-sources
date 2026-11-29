# Railway Function source mirrors

Read-only export of live Railway Functions that previously had **no GitHub source** (`source=none` / `function-bun`).

**Exported:** 2026-11-28 evening America/New_York via Railway MCP `get-function-source-code`  
**Auth note:** Sources reference env var *names* only (`RING_TOKEN_*`, `OZ_API_TOKEN`, etc.). No secret values are stored here.  
**Deploy note:** Railway services remain Function-deployed until a named GO rewires `connect-service-source`. This repo is the GitHub mirror, not an automatic deploy target.

## Layout

| Path | Railway project | Service | HTTP (at export) |
| --- | --- | --- | --- |
| `0z-api/hub/` | 0z-api | hub | 200 |
| `0z-api/grok/` | 0z-api | grok | 200 |
| `0z-api/inventory-match/` | 0z-api | inventory-match | 200 |
| `0z-api/ring-bot/` | 0z-api | ring-bot | 200 |
| `0z-api/oz-ask-next10/` | 0z-api | oz-ask-next10 | 200 |
| `0z-api/ring/` | 0z-api | ring | path API |
| `kanopi-test/hub/` | kanopi-test | hub | 200 |
| `naeio-test/members/` | naeio-test | members | 200 |
| `iwonttellyou/aliases/` | iwonttellyou | aliases | 404 at `/` |

## Still Function-only (not in this export wave)

Product satellite Functions: coming-soon, lessons, ideas, ratings, unbound, timing, broker; batch/probe `oz-*` services on 0z-api; Docker-only `naeio-forward`.

## Hard stops

No fernwood/0z DNS or Wix edits · no ASK0Z mint · no secret values · no rewire of Railway deploy source without GO.
