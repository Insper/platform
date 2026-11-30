!!! abstract "In this lab"

    - Build **`catalog`**, the first BoxOffice service: a REST API for events and venues with Spring Boot 4, PostgreSQL, Flyway and an OpenAPI document.
    - Package it as a **container image** and run it with its database using **Docker Compose**.
    - **Measure it** with a k6 smoke test: the latency of each endpoint when the service is *not* under load.

Every ticketing site starts with the same page: *what is on, where, and when?* In BoxOffice that is the job of `catalog`. It is the most **read-heavy** service of the system — during a flash sale, millions of fans refresh the event page while only a handful of administrators ever change it — and that is why it will be the guinea pig for load balancing (lab 3), caching (lab 5) and indexing (lab 6). Today you build the simplest version that works, the **monolith-first** step of the scaling journey.

!!! quote "The story so far"

    Chapter 2 of the [story of the course](../../planning.md#story). [Lab 0](../0/index.md) measured a ceiling: a stock Nginx answering a static page from memory, tens of thousands of requests per second on your machine. [Class 1](../../classes/intro/index.md) wrote the promise — 2 million fans, 60,000 seats, every page under 300 ms at the 99th percentile — and [class 2](../../classes/estimation/index.md) checks it on paper: at 10:00 the demand is **~33,000 holds/s**, while one PostgreSQL does **~1,100** at a sane utilization. To measure any of it, BoxOffice first needs something real. **This lab** builds `catalog`, the "one service, one database" of the story (stages 0 and 1 of the [scaling journey](../../classes/intro/scaling-journey/index.md)), and measures its service time: how fast each endpoint answers a single user, with no load.

## Before you start { #before-you-start }

| | |
|---|---|
| **Time** | 3–4 hours |
| **You need** | the tools of [lab 0](../0/index.md); Docker with at least **4 GB** of memory; the first build downloads ~100 MB of Maven dependencies |
| **Directory** | every command on these pages runs from the root of your `boxoffice/` repository unless it starts with `cd` |

Check the tools:

``` { .bash .copy }
docker compose version        # Docker Compose v2.x (or newer)
java -version                 # 21 or newer
mvn -v                        # Apache Maven 3.9+
k6 version                    # k6 v1.0+
uv --version                  # uv (runs the Python helper scripts)
```

**Start state** — the end of lab 0:

``` { .tree title="boxoffice/ at the start of lab 1" }
boxoffice/
    .gitignore
    load/
        hello.js
    results/
        lab0.md
    scripts/
        check-env.sh
```

!!! tip "Catch up"

    Skipped or broke lab 0? Download [boxoffice-after-lab-0.zip](../0/boxoffice-after-lab-0.zip), unzip it and `cd boxoffice` (then `git init -b main` if you want version control). Every file of this lab is shown in full on the next pages, and the same files are in this lab's `code/` folder (for example [`code/compose.yaml`](code/compose.yaml)).

## Slides

<div class="slides-embed">
  <iframe src="slides/catalog.html" title="Slides: hands-on 1 — first service" loading="lazy" allowfullscreen></iframe>
</div>

Click the slides and use ← → to move through them; **F** goes full screen and **P** opens the presenter view, with the notes.
[:material-presentation: Open the slides in a new tab](slides/catalog.html){:target="_blank"}

## What you will build

``` diagram-sim
sequenceDiagram
    autonumber
    actor Fan
    participant C as catalog :8082<br/>(Spring Boot)
    participant DB as db :5432<br/>(PostgreSQL, schema catalog)
    Fan->>C: GET /catalog/events?city=Recife
    C->>DB: SELECT events JOIN venues WHERE city = ? ORDER BY starts_at LIMIT 20
    DB-->>C: 20 rows
    C->>DB: SELECT count(*) ... (total for the page links)
    DB-->>C: 20000
    C-->>Fan: 200 {items: [...], page: 0, totalItems: 20000}
```

The service follows a classic three-layer structure — **controller** (HTTP, validation, data transfer objects, DTOs) → **service** (business rules, transactions) → **repository** (SQL through Jakarta Persistence, JPA) — with one rule that matters for everything that follows: the API never exposes the database entities, only **records** (`EventOut`, `VenueOut`) that you control.

| Method | Path | Body | Answer |
|---|---|---|---|
| `GET` | `/catalog/events?city=&page=&size=` | — | `200` page of upcoming events, soonest first |
| `GET` | `/catalog/events/{id}` | — | `200` event with its venue, or `404` |
| `POST` | `/catalog/events` | `EventIn` | `201` + `Location` header, or `400` |
| `PUT` | `/catalog/events/{id}` | `EventIn` | `200`, `400` or `404` |
| `DELETE` | `/catalog/events/{id}` | — | `204` or `404` |
| `GET` | `/catalog/venues` · `/catalog/venues/{id}` | — | `200` venues |
| `POST` | `/catalog/venues` | `VenueIn` | `201` |
| `GET` | `/actuator/health` · `/catalog/openapi` · `/swagger-ui.html` | — | health, OpenAPI document, interactive docs |

The database starts with **50 venues in 10 cities and 200,000 events** (one per hour from March 2027), generated by a Flyway migration[^1]. Event **1** is the course's flash-sale show: *BoxOffice Fest — Stadium Night*, at a 60,000-seat stadium. A realistic volume of data is deliberate: a query that is instant on 10 rows can take tens of milliseconds on 200,000, and that is exactly what you will measure.

!!! info "Theory connection"

    - `catalog` is the system whose capacity [class 2](../../classes/estimation/index.md) estimates and lab 2 measures: its 1 CPU and 10 database connections are the numbers that lab 2 turns into a knee.
    - Class 5, [Compute & services](../../classes/compute/index.md): stateless app servers, [API styles](../../classes/compute/api-styles/index.md) (REST, resources, status codes, versioning).
    - Class 6, [Databases](../../classes/databases/index.md): relational [data models](../../classes/databases/models/index.md), schemas and migrations.

## Steps

<div class="grid cards" markdown>

-   :material-api:{ .lg .middle } **[1. API](api/index.md)**

    ---

    Create the Spring Boot project, design the endpoints, the request/response records and the controllers.

-   :material-database:{ .lg .middle } **[2. Persistence](persistence/index.md)**

    ---

    JPA entities and repositories, the service layer with transactions, and the Flyway migrations that create and seed the schema.

-   :fontawesome-brands-docker:{ .lg .middle } **[3. Container](container/index.md)**

    ---

    A multi-stage Dockerfile, the first `compose.yaml`, and the service running with PostgreSQL.

</div>

When the three steps are done, your repository looks like this:

``` { .tree title="boxoffice/" }
boxoffice/
    compose.yaml
    load/
        hello.js
        smoke.js
    results/
        lab0.md
        lab1.md
    services/
        catalog/
            Dockerfile
            .dockerignore
            pom.xml
            src/main/java/boxoffice/catalog/
                CatalogApplication.java
                Category.java
                Event.java              Venue.java
                EventRepository.java    VenueRepository.java
                CatalogService.java
                EventController.java    VenueController.java
                EventIn.java  EventOut.java  VenueIn.java  VenueOut.java  PageOut.java
            src/main/resources/
                application.yaml
                db/migration/
                    V1__create_catalog.sql
                    V2__seed_catalog.sql
```

## Measure it: the unloaded baseline { #measure-it }

Before asking "how much load can it take?" (lab 2), record how fast each endpoint is **with a single user**. That is the *service time*: the best latency you will ever see, and the reference for every comparison later.

Save the smoke test as `load/smoke.js`:

``` { .javascript title="load/smoke.js" .copy linenums="1" }
--8<-- "docs/2027.1/hands-on/1/code/load/smoke.js"
```

With the stack running ([step 3](container/index.md)):

<!-- termynal -->
``` shell
> k6 run load/smoke.js
  █ THRESHOLDS

    http_req_duration{name:GET /catalog/events?city}
    ✓ 'p(95)<500' p(95)=42.18ms
    http_req_duration{name:GET /catalog/events/{id}}
    ✓ 'p(95)<200' p(95)=11.15ms
    http_req_failed
    ✓ 'rate==0' rate=0.00%

  █ TOTAL RESULTS

    ✓ detail is 200
    ✓ list is 200
    ✓ list has 20 items
    http_req_duration.....................: avg=19.33ms  med=23.94ms  p(95)=37.74ms  p(99)=72.02ms  max=87.26ms
      { name:GET /catalog/events?city }...: avg=32.04ms  med=30.17ms  p(95)=42.18ms  p(99)=71.38ms  max=87.26ms
      { name:GET /catalog/events/{id} }...: avg=6.62ms   med=4.69ms   p(95)=11.15ms  p(99)=40.19ms  max=73.71ms
    http_reqs.............................: 112    3.678382/s
```

The numbers above come from a run on a laptop; yours will differ. Two things should stand out anyway: the **listing is clearly slower than the detail**, about 2 to 6 times (it joins two tables, sorts and counts thousands of rows; the detail is a primary-key lookup), and **p99 is far from the median** even with a single user (just-in-time (JIT) compilation, garbage collection, the first connections of the pool).

Record the results in `results/lab1.md`:

``` { .markdown title="results/lab1.md" .copy }
# Lab 1 — catalog, unloaded (1 VU, 30 s)

| Endpoint                     | p50 (ms) | p95 (ms) | p99 (ms) | max (ms) |
|------------------------------|---------:|---------:|---------:|---------:|
| GET /catalog/events/{id}     |          |          |          |          |
| GET /catalog/events?city=... |          |          |          |          |

- Startup time ("Started CatalogApplication in ... seconds"): ____ s
- Image size (`docker image ls boxoffice-catalog`): ____ MB
- Seed time (Flyway "Successfully applied 2 migrations ... execution time"): ____ s
- Why is the listing slower than the detail? ____
```

??? question "Think first: run the smoke test twice. Why is the second run faster?"

    The first requests after a start hit a **cold** Java virtual machine (JVM: classes loading, the JIT still interpreting bytecode), an empty connection pool and PostgreSQL pages not yet in its buffer cache. After a few hundred requests everything is **warm**. Load tests therefore always have a warm-up, and you should never compare a cold run with a warm one.

!!! note "If your numbers differ"

    Absolute values depend on your CPU, on the memory given to Docker and on what else is running (close the browser tabs and integrated development environments (IDEs) you do not need). What must hold everywhere: every check passes, the detail is clearly faster than the listing (about 2× or more), and the second run is faster than the first. If the detail p95 is above ~100 ms with one user, Docker is probably short of CPU or memory (`docker stats`).

**A preview of lab 2.** The service you just measured, one `catalog` with 1 CPU and a pool of 10 connections, is the `boxoffice-pool` preset. Press ▶ and read where it breaks and why: as drawn, at about 530 req/s, with `catalog-db` out of connections while the CPU is below 70%. Write that number next to your service time; lab 2 measures it for real.

<div class="sdp" data-scenario="boxoffice-pool" data-mode="compact" data-height="440"></div>

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `Bind for 0.0.0.0:5432 failed: port is already allocated` | a local PostgreSQL is running | stop it (`brew services stop postgresql`, `sudo systemctl stop postgresql`) or map `"15432:5432"` in `compose.yaml` |
| build fails in `mvn … package` with `Could not resolve dependencies` | no internet, proxy, or a broken download | check the connection and run `docker compose build --no-cache catalog` |
| `catalog` stays `starting`/`unhealthy` | it is still migrating/starting (the first start seeds 200,000 events), or it crashed | `docker compose logs catalog`; look for `Started CatalogApplication` or the first `ERROR` |
| `Connection to localhost:5432 refused` in the catalog logs | `DB_HOST` is not `db` inside Compose | use the `compose.yaml` of this page unchanged |
| `Validate failed: Migrations have failed validation` | an applied migration was edited | restore the file; on your laptop only, `docker compose down -v` resets the database |
| `curl: (7) Failed to connect to localhost port 8082` | the container is not up yet, or port not published | `docker compose ps`; wait for `healthy` |
| `?city=São Paulo` returns 400 or nothing | the space and the `ã` must be URL-encoded | use `?city=S%C3%A3o%20Paulo` (k6 does it with `encodeURIComponent`) |
| `exec format error` on Apple Silicon | an image built for another architecture | all images used here are multi-arch; remove any `platform:` line and rebuild |

!!! success "Best practices in this lab"

    - **Configure through environment variables with safe defaults** — `DB_POOL_SIZE: ${DB_POOL_SIZE:-10}` in `compose.yaml` and `application.yaml` lets lab 2 change the pool without a rebuild; the formula behind the number is in [Queueing](../../classes/estimation/queueing/index.md).
    - **Fix the resources of every container** — `cpus: "1.0"` and `memory: 768M` make one replica's capacity a measurable number ([Numbers — servers](../../classes/estimation/numbers/index.md)).
    - **Version the schema as migrations** — Flyway's `V1__create_catalog.sql` and `V2__seed_catalog.sql` rebuild the same database on every machine; a schema changed by hand drifts.
    - **Expose a readiness endpoint and let the platform use it** — the Compose `healthcheck` calls `/actuator/health/readiness`; load balancers rely on the same signal ([Load balancing — health checks](../../classes/edge/load-balancing/index.md#health-checks)).
    - **Write the latency requirement as a test threshold** — `load/smoke.js` fails when a p95 passes its limit ([Requirements](../../classes/intro/requirements/index.md)).

## Clean up

``` { .bash .copy }
docker compose down          # stop and remove the containers, keep the database volume
# docker compose down -v     # ...and also erase the database (Flyway seeds it again next time)
```

Keep the repository as it is: lab 2 measures this same service.

## Deliverable

- [ ] `services/catalog` builds and runs with `docker compose up --build`; Flyway applies `V1` and `V2`.
- [ ] Every endpoint of the table answers as described (try the `400` and `404` cases too — the body must be `application/problem+json`[^2]).
- [ ] The OpenAPI document is served at `http://localhost:8082/catalog/openapi`.
- [ ] `load/smoke.js` passes all thresholds; `results/lab1.md` is filled in.
- [ ] Repository tagged `lab1`; [quiz](quiz.md) answered.

## End state

``` { .tree title="added in lab 1" }
boxoffice/
    compose.yaml                             # new: db + catalog
    load/smoke.js                            # new
    results/lab1.md                          # your measurements
    services/catalog/                        # new: the whole service
        Dockerfile  .dockerignore  pom.xml
        src/main/java/boxoffice/catalog/*.java   (14 classes)
        src/main/resources/application.yaml
        src/main/resources/db/migration/V1__create_catalog.sql, V2__seed_catalog.sql
```

Running: `db` (PostgreSQL 17, schema `catalog` with 50 venues and 200,000 events) and `catalog` on port 8082.

## What breaks next { #what-breaks-next }

The service time is the best case: one user, and in the page's example run the detail at ~11 ms and the listing at ~42 ms at p95 — it says nothing about how many requests per second `catalog` takes. The playground preset `boxoffice-pool` draws the knee at about 530 req/s, with the pool of 10 connections full while the CPU is below 70%; the 10:00 on-sale asks for ~33,000 holds/s. Where the real service breaks and which resource fills first is a measurement, not a guess: [Lab 2 — Measure first](../2/index.md) loads `catalog` with an open workload until latency explodes, with the queueing and the percentiles of [class 2 — Estimation](../../classes/estimation/index.md).

[^1]: Spring Boot reference, [Data Access — Database Initialization with Flyway](https://docs.spring.io/spring-boot/how-to/data-initialization.html){target="_blank"}.
[^2]: IETF, [RFC 9457 — Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457){target="_blank"}.
