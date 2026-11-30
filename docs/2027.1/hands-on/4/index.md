!!! abstract "In this lab"

    - Build **`auth`**: users, BCrypt passwords, login that returns a **JSON Web Token (JWT) signed with RS256**, a Rivest–Shamir–Adleman (RSA) signature over SHA-256, and a public **JSON Web Key Set (JWKS)** endpoint.
    - Put **Spring Cloud Gateway** behind the edge: one place for **routing**, **token validation** and **authorization** (open vs protected vs admin routes).
    - Propagate the user's identity to the services as trusted headers (`X-User-Id`).
    - **Measure** what the extra hop and the token check cost, and how many logins per second `auth` can take.

Until now anyone could create or delete events in the catalog. BoxOffice needs to know **who** is calling (authentication) and **what they may do** (authorization) — and it should not ask every service to solve that problem again. The standard answer is a gateway for the application programming interface (API), an **API gateway**[^1]: the single front door, where tokens are validated once and requests are routed to the right service. Behind it, services trust the identity the gateway passes along.

This lab implements the [API gateway](../../classes/edge/api-gateway/index.md) of class 4, the [service map](../../classes/compute/services/index.md) of class 5 and the [token validation at the gateway](../../classes/edge/identity/index.md#gateway-validation) of the identity page.

!!! quote "The story so far"

    Chapters 4 and 5 of the [story of the course](../../planning.md#story). [Lab 3](../3/index.md) put three `catalog` replicas behind Nginx: a large gain for event details, little for the lab 2 mix, where the shared PostgreSQL is the bottleneck. And the edge does not know who is calling: its limit of 20 requests per second per key trusts a header the client chooses. At 10:00 the 2 million fans must prove who they are once (not to every service), and no replica may keep a login session that dies with it ([class 5](../../classes/compute/index.md#stateless-app-servers)). **This lab** builds `auth` and a gateway behind the edge — the token is checked once for every service and no replica keeps a session — and measures what the extra hop and the token check cost and how many logins per second `auth` takes.

## Before you start { #before-you-start }

| | |
|---|---|
| **Time** | 3–4 hours |
| **You need** | the tools of lab 0; Docker with at least **6 GB** — five Java virtual machines (JVMs) from now on; ports **80** and **8080** free |
| **Directory** | every command runs from the root of your `boxoffice/` repository |

``` { .bash .copy }
docker compose version        # Docker Compose v2.x (or newer)
java -version                 # 21 or newer
mvn -v                        # Apache Maven 3.9+
k6 version                    # k6 v1.0+
uv --version                  # uv (runs the Python helper scripts)
```

**Start state** — the end of lab 3:

``` { .tree title="boxoffice/ at the start of lab 4" }
boxoffice/
    compose.yaml               # db, catalog-1..3, edge
    infra/nginx/nginx.conf     # edge -> catalog replicas
    load/  hello.js smoke.js load.js stress.js ratelimit.js
    results/ ...
    scripts/ ...
    services/catalog/          # with InstanceHeaderFilter
```

!!! tip "Catch up"

    Skipped or broke lab 3? Download [boxoffice-after-lab-3.zip](../3/boxoffice-after-lab-3.zip), unzip it and `cd boxoffice`. This lab **adds** two services (`services/auth`, `services/gateway`) and two k6 scripts, and **replaces** `compose.yaml` and `infra/nginx/nginx.conf`; every file is shown in full on the next pages and is in [`code/`](code/compose.yaml).

## Slides

<div class="slides-embed">
  <iframe src="slides/gateway.html" title="Slides: hands-on 4 — gateway and identity" loading="lazy" allowfullscreen></iframe>
</div>

Click the slides and use ← → to move through them; **F** goes full screen and **P** opens the presenter view, with the notes.
[:material-presentation: Open the slides in a new tab](slides/gateway.html){:target="_blank"}

!!! info "Theory connection"

    - Class 4, [API gateway](../../classes/edge/api-gateway/index.md): routing, authentication at the edge, rate limiting, backend for frontend (BFF).
    - Class 4, [Identity](../../classes/edge/identity/index.md): OAuth 2.1/OpenID Connect (OIDC), JWT, sessions; [Zero trust](../../classes/network-security/zero-trust/index.md): why "trust the gateway's headers" is only acceptable inside a protected network.
    - Component catalog: [API Gateway](../../reference/components/edge/index.md#apigw), [Auth Service](../../reference/components/compute/index.md#auth).

## What you will build

``` diagram-sim
sequenceDiagram
    autonumber
    actor Fan
    participant E as edge :80
    participant G as gateway :8080
    participant A as auth :8081
    participant C as catalog-1..3 :8082
    Fan->>E: POST /auth/login {email, password}
    E->>G: forward
    G->>A: route /auth/** (open)
    A->>A: BCrypt check, sign JWT with private key
    A-->>Fan: 200 {accessToken: "eyJ..."}
    Fan->>E: POST /catalog/events + Authorization: Bearer eyJ...
    E->>G: forward
    G->>A: GET /auth/.well-known/jwks.json (first time only, then cached)
    G->>G: verify signature, exp, iss, aud — scope "admin"?
    G->>C: route lb://catalog + X-User-Id, X-User-Scope
    C-->>Fan: 201 Created
```

Tokens are JWTs[^2]: signed JavaScript Object Notation (JSON) that any holder of the public key can verify without calling `auth`.

| Route | Who may call it | Enforced by |
|---|---|---|
| `POST /auth/register`, `POST /auth/login`, `GET /auth/.well-known/jwks.json` | anyone | gateway: `permitAll` |
| `GET /catalog/**` | anyone | gateway: `permitAll` |
| `POST`/`PUT`/`DELETE /catalog/**` | tokens with scope `admin` | gateway: `hasAuthority("SCOPE_admin")` |
| `GET /auth/me` and **every other route** (including future ones) | any valid token | gateway: `anyExchange().authenticated()` |

The topology after this lab: **edge** (Nginx: Transport Layer Security (TLS) termination in production, rate limiting, load balancing over gateway replicas) → **gateway** (identity, routing, load balancing over service instances) → **services**.

``` diagram
flowchart LR
    F(["fans · k6"]) -->|":80"| E["edge · Nginx<br/>rate limit, /actuator → 404"]
    E -->|"balances the gateways"| G["gateway :8080<br/>JWT, rules, routes"]
    G -->|"/auth/**"| A["auth :8081"]
    G -->|"lb://catalog"| C1["catalog-1 :8082"]
    G -->|"lb://catalog"| C2["catalog-2 :8082"]
    G -->|"lb://catalog"| C3["catalog-3 :8082"]
    A --> DB[("db<br/>schemas auth, catalog")]
    C1 --> DB
    C2 --> DB
    C3 --> DB
```

## Steps

<div class="grid cards" markdown>

-   :material-account-key:{ .lg .middle } **[1. The `auth` service](auth/index.md)**

    ---

    Users table, BCrypt, login, JWT signing with an RSA key pair, the JWKS document.

-   :material-gate:{ .lg .middle } **[2. The gateway](gateway/index.md)**

    ---

    Spring Cloud Gateway routes, client-side load balancing over `catalog-1..3`, JWT validation, identity headers, the new edge and Compose.

</div>

## 3. Try it end to end

With both steps done, rebuild and start everything:

``` { .bash .copy }
docker compose up --build -d
docker compose ps        # db, catalog-1..3, auth, gateway healthy; edge running
```

<!-- termynal -->
``` shell
> curl -s -X POST localhost/auth/register -H 'Content-Type: application/json' -d '{"name":"Ana","email":"ana@example.com","password":"secret-123"}'
{"id":"0b9d8a6e-…","name":"Ana","email":"ana@example.com","role":"USER"}
> TOKEN=$(curl -s -X POST localhost/auth/login -H 'Content-Type: application/json' -d '{"email":"ana@example.com","password":"secret-123"}' | jq -r .accessToken)
> curl -s localhost/auth/me -H "Authorization: Bearer $TOKEN"
{"id":"0b9d8a6e-…","name":"Ana","email":"ana@example.com","role":"USER"}
> curl -s -o /dev/null -w "%{http_code}\n" localhost/auth/me
401
> curl -s -o /dev/null -w "%{http_code}\n" -X DELETE localhost/catalog/events/2 -H "Authorization: Bearer $TOKEN"
403
```

Now as the administrator (created at startup from `ADMIN_EMAIL`/`ADMIN_PASSWORD`):

``` { .bash .copy }
ADMIN=$(curl -s -X POST localhost/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"admin@boxoffice.dev","password":"boxoffice-admin"}' | jq -r .accessToken)

curl -s -X PUT localhost/catalog/events/2 -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' \
  -d '{"title":"Match #2 (rescheduled)","category":"SPORTS","venueId":15,"startsAt":"2027-03-02T21:00:00-03:00","priceFrom":100}' | jq .title

# look inside the token: header and claims are only Base64URL, NOT encrypted
echo "$ADMIN" | jq -R 'split(".")[1] | gsub("-";"+") | gsub("_";"/") | @base64d | fromjson'
```

??? question "Think first: a client sends `X-User-Id: <the admin's id>` itself. What happens?"

    Nothing useful for the attacker: the gateway's `UserHeadersFilter` **removes** any `X-User-*` header coming from outside before setting its own from the validated token. Without that line, any client could impersonate any user, because the services trust those headers blindly. That trust is acceptable only because the services are not reachable except through the gateway — zero-trust networks (class 12) go further and authenticate every hop (mTLS, or re-validating the JWT in each service).

Try the other failure cases too: an expired token (`JWT_TTL=PT30S docker compose up -d auth`, log in again, wait two minutes — the gateway tolerates 60 s of clock skew past `exp` — then `docker compose up -d auth` to go back to one hour), a token with one character changed (signature check fails), and restarting `auth` (a new key pair: an old token still passes until the gateway sees the first token with the new `kid` and downloads the JWKS again; from then on every old token is rejected — see the warning in [step 1](auth/index.md)).

<div class="csim" data-sim="front-door" data-script="curl"></div>

!!! tip "Try it"
    The simulator runs this page without Docker: the same stack, the same commands, and the hop that answered each one. **Try it end to end** replays the curl session: 201, 200, 200, 401, 403, then the admin's update and three anonymous reads spread over `catalog-1..3`, with one JWKS download for all of them, because validation is local. **Failure cases** replays the paragraph above: the forged `X-User-Id` is replaced by Ana's, an edited payload gets `401` even on an open route, the admin's old token still passes right after `auth` is recreated and fails once the gateway downloads the new JWKS; a 30-second token is accepted until 60 s after its `exp`. **Edge and replicas**: `/actuator` is a 404 from Nginx but a 200 on port 8080, a stopped replica costs one retried GET until the next probe, and of 50 requests sent at once with an `X-Api-Key`, 41 pass and 9 get 429 from the edge (the limit of lab 3, still in this `nginx.conf`).

## Measure it: the price of a front door { #measure-it }

Every hop and every check costs something. Send the same request, `GET /catalog/events/{id}`, at the same rate along four paths — straight to one catalog replica, to the gateway port, through the edge, and through the edge with a token the gateway validates — so that each difference isolates one cost; then measure the throughput of `auth` itself.

``` { .javascript title="load/gateway.js" .copy linenums="1" }
--8<-- "docs/2027.1/hands-on/4/code/load/gateway.js"
```

``` { .javascript title="load/login.js" .copy linenums="1" }
--8<-- "docs/2027.1/hands-on/4/code/load/login.js"
```

``` { .bash .copy }
# k6 inside the compose network: the catalog replicas publish no port
k6net() { docker run --rm -i --network boxoffice_default -v "$PWD":/w -w /w grafana/k6 "$@"; }
k6net run -q -e RATE=50 load/gateway.js > /dev/null   # warm-up: right after a build the JVMs are cold
k6net run -e RATE=50 load/gateway.js                  # 4 paths × 50 req/s
mkdir -p results/lab4
for r in 5 10 20 40; do k6 run -q -e RATE=$r --summary-export results/lab4/rate-$r.json load/login.js; done
uv run scripts/summarize.py results/lab4/rate-*.json
```

Record in `results/lab4.md`:

``` { .markdown title="results/lab4.md" .copy }
# Lab 4 — gateway and identity

## Hops (50 req/s each, 1 min)
| Path | p50 (ms) | p95 (ms) | p99 (ms) |
|---|---:|---:|---:|
| catalog alone (service) | | | |
| gateway → catalog (direct) | | | |
| edge → gateway → catalog (open) | | | |
| edge → gateway (JWT validated) → catalog (jwt) | | | |

At p50: gateway hop = direct − service ≈ ____ ms; edge hop = open − direct ≈ ____ ms; JWT validation = jwt − open ≈ ____ ms.

## Login capacity
<table from summarize.py: rate, p50, p99, errors>
- Max logins/s with p99 < 1 s: ____ ; CPU of auth at that rate (docker stats): ____ %
- One BCrypt check (cost 10) takes about ____ ms on my machine.

## Questions
- Why does the gateway validate tokens locally instead of calling auth on every request?
- What would happen to the flash sale if every request called /auth/login?
```

How to read it:

- Each scenario is named after its path in k6's summary (`http_req_duration{scenario:service}` …). Every path adds one piece to the previous one, so the differences are the costs: the **gateway hop** and the **edge hop** each add a fraction of a millisecond to a few milliseconds at p50 (an extra network hop and a proxy). Signature checking with RS256 is microseconds of central processing unit (CPU) time: JWT validation is cheap **because it is local** — the gateway fetched the public key once and never calls `auth` per request — so `jwt` and `open` are within noise of each other. The catalog route is open, but a request that *carries* a token still has it validated: a tampered one gets `401` there too.
- **Login is expensive on purpose.** BCrypt with cost 10 burns tens of milliseconds of CPU per attempt, so `auth` with 1 CPU tops out at roughly **ten to twenty logins per second** (in a run for this lab, 10 logins/s kept p99 under 200 ms with `auth` at ~80% CPU, and 20 logins/s overloaded it). Past the ceiling it does not degrade gently: the logins share the CPU, all of them slow down, and once they exceed the gateway's 5 s `response-timeout` they fail with `504` — most of them, at 20 logins/s. That is exactly what makes password guessing slow — and why clients must **reuse tokens** instead of logging in per request, and `/auth/login` deserves a rate limit of its own at the edge. During a flash sale, logins should happen *before* 10:00.

See the login rush before you cause it: in `boxoffice-gateway`, 200 req/s with 5% logins triple for 30 s when everybody logs in before the sale. With one `auth` replica, logins wait up to the 5 s timeout and about 3.8% of all requests fail; raise the `auth` replicas until its utilization stays below about 0.7 during the rush (4 replicas: nothing fails). The catalog reads never notice, because the gateway validates tokens by itself.

<div class="sdp" data-scenario="boxoffice-gateway" data-mode="compact" data-height="440"></div>

!!! note "If your numbers differ"

    On a laptop, the gateway (1 CPU) shares the machine with five other JVMs and PostgreSQL, so the hop can cost more than in production — in a run for this lab on a busy machine, p50 reached hundreds of milliseconds at 150 req/s. Compare **relative** costs on the same machine and the same run: service vs direct to the gateway vs through the edge vs with JWT. k6 runs in a container so that every path starts inside the same network; on Docker Desktop, k6 on the host would add the port forwarding of the virtual machine (VM) to every path. Right after a build the tail still pays just-in-time (JIT) compilation even after the warm-up: if the p99 thresholds fail, run the measurement once more and record the second run. For logins, the ceiling scales with CPU: one core gives roughly 10–20 BCrypt checks per second.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `503` from `/catalog/**` for a few seconds after the gateway starts; log `No servers available for service: catalog` | the load balancer's health checks have not run yet | wait ~10 s; if it persists, check `docker compose ps` (catalog replicas healthy?) and that the gateway pom has `spring-boot-starter-webclient` |
| `401` on every protected route | no `Authorization: Bearer …` header, an expired token, or `auth` restarted (new key) | log in again: `export TOKEN=$(curl -s -X POST localhost/auth/login -H 'Content-Type: application/json' -d '{"email":"ana@example.com","password":"secret-123"}' \| jq -r .accessToken)` |
| `403` as admin | you used the user's token, or the admin was not created | `docker compose logs auth \| grep administrator`; log in with `admin@boxoffice.dev` / `boxoffice-admin` |
| `409 e-mail already registered` | you ran the register command twice | fine: just log in |
| `Bind for 0.0.0.0:8080 failed` | another program uses 8080 | change only the host side: `"18080:8080"` |
| the gateway logs `Unable to resolve the Configuration with the provided Issuer` or JWKS errors | `AUTH_JWKS_URI`/`JWT_ISSUER` differ between `auth` and `gateway` | use the `compose.yaml` of this lab unchanged |
| containers restart or get killed (`exit 137`) | Docker is out of memory | give Docker ≥ 6 GB (Docker Desktop → Settings → Resources) |

!!! success "Best practices in this lab"

    - **Validate every claim of the token, in one place** — signature against the JWKS of `auth`, plus `exp`, `iss` and `aud`, in `SecurityConfig.java`; see [Identity — validating tokens at the gateway](../../classes/edge/identity/index.md#gateway-validation).
    - **Deny by default** — `.anyExchange().authenticated()` in `SecurityConfig.java` protects every route nobody has listed yet, including future ones; see [API gateway](../../classes/edge/api-gateway/index.md).
    - **Never trust identity headers from the client** — `UserHeadersFilter.java` removes `X-User-*` before setting them from the token; see [Zero Trust](../../classes/network-security/zero-trust/index.md).
    - **Put a timeout on every hop and retry only idempotent requests** — `connect-timeout: 1000`, `response-timeout: 5s` and a single retry of `GET` in the gateway's `application.yaml`; see [Reliability — retry with backoff and jitter](../../classes/reliability/patterns/index.md#retry-with-backoff-and-jitter).
    - **Hash passwords with a slow, salted function** — BCrypt with cost 10 in `AuthService.java`, measured at 10–20 logins/s per core, which is why clients reuse tokens; see [Stateless app servers](../../classes/compute/index.md#stateless-app-servers).

## Clean up

``` { .bash .copy }
docker compose down          # keeps the database (users and events)
# docker compose down -v     # resets everything: users are created again from scratch
```

Keep everything: lab 5 adds Redis to this stack.

## Deliverable

- [ ] `services/auth` and `services/gateway` running; the new `infra/nginx/nginx.conf` sends everything to the gateway.
- [ ] The curl session above reproduced: `201`, `200`, `401`, `403`, and an admin update that works.
- [ ] The spoofing test: sending `X-User-Id` yourself has no effect (show the evidence).
- [ ] `results/lab4.md` with the hop table, the login capacity and the two answers.
- [ ] Repository tagged `lab4`; [quiz](quiz.md) answered.

## End state

``` { .tree title="changed in lab 4" }
boxoffice/
    compose.yaml               # replaced: + auth (8081), + gateway (8080); edge -> gateway
    infra/nginx/nginx.conf     # replaced: everything goes to the gateway, /actuator hidden
    load/gateway.js  load/login.js           # new
    services/auth/             # new: users, BCrypt, RS256 JWT, JWKS
    services/gateway/          # new: routes, lb://catalog, JWT validation, identity headers
    results/lab4.md  results/lab4/
```

## What breaks next { #what-breaks-next }

The front door is cheap — the gateway hop and the token check add a fraction of a millisecond to a few milliseconds, because validation is local — but logins are not: BCrypt holds `auth` to ten to twenty per second per core, so fans must log in before 10:00 and reuse their tokens. The replicas are now stateless, which means every read and every write lands on PostgreSQL, the resource lab 3 already found full on the mix (`db` at ~670% CPU). The event pages are read about 100× more than they change, so most of that work answers the same question again. [Lab 5 — Caching](../5/index.md) puts Redis in front of the database, the answer of [class 7 — Caching](../../classes/caching/index.md); the holds, which must never come from a copy, wait for [class 6 — Databases](../../classes/databases/index.md) and lab 6.

[^1]: Spring Cloud Gateway reference, [Server WebFlux](https://docs.spring.io/spring-cloud-gateway/reference/spring-cloud-gateway-server-webflux.html){target="_blank"}; Spring Security reference, [OAuth 2.0 Resource Server — JWT](https://docs.spring.io/spring-security/reference/reactive/oauth2/resource-server/jwt.html){target="_blank"}.
[^2]: IETF, [RFC 7519 — JSON Web Token](https://www.rfc-editor.org/rfc/rfc7519){target="_blank"} and [RFC 7517 — JSON Web Key](https://www.rfc-editor.org/rfc/rfc7517){target="_blank"}.
