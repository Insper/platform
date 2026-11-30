---
hide:
  - toc
---

# Planning

<div class="ed-lead" markdown>

Most systems you will build or maintain in your career have to be **fast, available, consistent enough, secure and affordable — at the same time, under load, while parts of them fail**. This edition of the course is about how to design such systems, how to **prove** with numbers that a design works, and how to **explain** it — to a team in a design review, and to an interviewer in a system-design interview.

</div>

!!! abstract "What changes in 2027.1"

    The course is reorganized around the **building blocks of modern architectures** — the same palette of components you will find in the [System Design Playground](../playground/index.md): client, traffic & edge, compute, storage, messaging, observability, network, AI & agents and external services.

    - Every class teaches a group of components, with the trade-offs, the numbers and the failure modes that matter in practice and in interviews.
    - Every class page embeds the **playground**, preloaded with a scenario, so you can *see* the concept under load: change a parameter, run a load test with randomness (crashes, spikes, hot keys, region outages), read the report.
    - The hands-on labs build one system along the semester — **BoxOffice**, a ticketing platform with a flash sale at 10:00 — and every lab ends with a **"Measure it"** step.
    - The [Support](support/interview/index.md) section has the interview material, a workbook, a cheat sheet, a concept map and study cards.

## The running example: BoxOffice

<div class="ed-split" markdown>

<div markdown>

A stadium show goes on sale at 10:00. Two million fans, sixty thousand seats. The catalog is read-heavy, the seat inventory must never sell the same seat twice, payments go through an external provider that sometimes slows down, confirmations go out by e-mail, bots try to buy everything, and an AI assistant answers "find me two seats under R$ 300 for Saturday and hold them". Almost every topic of the course appears in this one system.

<dl class="ed-facts">
<div><dt>10:00</dt><dd>on-sale opens</dd></div>
<div><dt>2 M</dt><dd>fans</dd></div>
<div><dt>60 k</dt><dd>seats</dd></div>
<div><dt>p99 &lt; 300 ms</dt><dd>latency target</dd></div>
</dl>

</div>

``` diagram
flowchart TB
    U["fans<br/>(web, mobile)"] --> edge
    subgraph edge["edge"]
        direction LR
        DNS["DNS"] --> CDN["CDN"] --> WAF["WAF"]
    end
    edge --> GW["API gateway"]
    GW --> AUTH["auth"]
    GW --> CAT["catalog"]
    GW --> Q["waiting room<br/>(queue)"]
    GW --> AI["assistant<br/>(LLM gateway, tools, RAG)"]
    CAT --> CACHE[("cache")]
    Q --> INV["inventory<br/>(seat holds)"]
    CAT --> SQL[("SQL")]
    INV --> SQL
    INV --> ORD["order"]
    ORD --> PAY["payment"] --> EXT["payment provider"]
    ORD --> K["event stream"]
    K --> NOTIF["notification"] --> MAIL["e-mail"]
    K --> AN["analytics / DWH"]
```

</div>

## The story of the course { #story }

The classes are not a list of topics: they are the chapters of one story. BoxOffice starts as **one service and one database**, and every chapter begins with the problem the previous one left, stated with a number. A component enters the design only when a number asks for it, and each one brings a new problem. Every chapter below has its number, the problem, and where you answer it:

Each ticket is one chapter: the **problem** that opens it, the **class** that answers it, the **lab** where you build the answer in BoxOffice (and the file to read first), and the **playground scenario** where you can see it fail and recover. Between two tickets, the hand-off: what this chapter leaves for the next. The [week-by-week plan](#week-by-week) puts the chapters on the calendar.

<div class="story-spine" markdown>

### Foundations <span class="spine-weeks">weeks 1–3</span> { #part-foundations .spine-part }

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">1</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">What must BoxOffice do, and how well?</p>
<p class="chapter-problem" markdown="span">Nobody has written down what "works" means: how many fans, how fast, how available.</p>
<dl class="chapter-refs" markdown>
<dt>Class</dt>
<dd markdown="span">[What is System Design](classes/intro/index.md)</dd>
<dt>Built in</dt>
<dd markdown="span">[Lab 0](hands-on/0/index.md)</dd>
<dt>Code to read</dt>
<dd markdown="span">`scripts/check-env.sh`</dd>
<dt>See it</dt>
<dd markdown="span">`monolith`, `flash-sale`</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">2 M fans, 60 k seats, p99 &lt; 300 ms: is one database enough?</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">2</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Estimate before you build</p>
<p class="chapter-problem" markdown="span">Can one PostgreSQL take the 10:00 on-sale? Demand is **~33,000 holds/s**; one database does **~1,100** at a sane utilization.</p>
<dl class="chapter-refs" markdown>
<dt>Class</dt>
<dd markdown="span">[Estimation](classes/estimation/index.md)</dd>
<dt>Built in</dt>
<dd markdown="span">[Lab 1](hands-on/1/index.md), [Lab 2](hands-on/2/index.md)</dd>
<dt>Code to read</dt>
<dd markdown="span">[`load/stress.js`, `scripts/sweep.sh`](hands-on/2/index.md)</dd>
<dt>See it</dt>
<dd markdown="span">`monolith` (breakpoint), [`boxoffice-onsale`](../playground/scenarios/index.md#boxoffice-onsale)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">33,000 holds/s against ~1,100: we need more than one machine</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">3</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">More machines, a network that lies</p>
<p class="chapter-problem" markdown="span">A 30× gap means many machines, and between machines the network loses, delays and duplicates messages: a retried "buy" can charge twice.</p>
<dl class="chapter-refs" markdown>
<dt>Class</dt>
<dd markdown="span">[Distributed Systems](classes/distributed/index.md)</dd>
<dt>Built in</dt>
<dd markdown="span">[Lab 2](hands-on/2/index.md) (the knee, measured)</dd>
<dt>Code to read</dt>
<dd markdown="span">—</dd>
<dt>See it</dt>
<dd markdown="span">`db-replicas`, `multi-region`</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">replicas exist: who receives the 2 M requests at 10:00?</p>

### Building blocks <span class="spine-weeks">weeks 4–9</span> { #part-building-blocks .spine-part }

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">4</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Traffic, edge & identity</p>
<p class="chapter-problem" markdown="span">Two million phones press *refresh* at 10:00:00. Most of those requests must never reach a service, the rest must reach a healthy replica, and every caller must prove who it is.</p>
<dl class="chapter-refs" markdown>
<dt>Class</dt>
<dd markdown="span">[Traffic & Edge](classes/edge/index.md)</dd>
<dt>Built in</dt>
<dd markdown="span">[Lab 3](hands-on/3/index.md), [Lab 4](hands-on/4/index.md)</dd>
<dt>Code to read</dt>
<dd markdown="span">[`infra/nginx/nginx.conf`](hands-on/3/index.md), [`TokenService.java`](hands-on/4/auth/index.md)</dd>
<dt>See it</dt>
<dd markdown="span">`scale-out`, `cdn-static`, `rate-limiter`, [`boxoffice-edge`](../playground/scenarios/index.md#boxoffice-edge), [`boxoffice-gateway`](../playground/scenarios/index.md#boxoffice-gateway)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">the edge spreads load over replicas: what must a replica be?</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">5</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Compute & services</p>
<p class="chapter-problem" markdown="span">Behind the edge, replicas come and go: a replica that keeps the session or the hold in memory loses it. What must a service be to scale out?</p>
<dl class="chapter-refs" markdown>
<dt>Class</dt>
<dd markdown="span">[Compute & Services](classes/compute/index.md)</dd>
<dt>Built in</dt>
<dd markdown="span">[Lab 4](hands-on/4/index.md)</dd>
<dt>Code to read</dt>
<dd markdown="span">[`SecurityConfig.java`](hands-on/4/gateway/index.md) (gateway)</dd>
<dt>See it</dt>
<dd markdown="span">`microservices`, `serverless-burst`</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">stateless services push all state into the database</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">6</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Databases</p>
<p class="chapter-problem" markdown="span">Stateless services push every decision into the database, and 2 fans click the same seat in the same millisecond.</p>
<dl class="chapter-refs" markdown>
<dt>Class</dt>
<dd markdown="span">[Databases](classes/databases/index.md)</dd>
<dt>Built in</dt>
<dd markdown="span">[Lab 6](hands-on/6/index.md)</dd>
<dt>Code to read</dt>
<dd markdown="span">[`HoldService.java`](hands-on/6/holds/index.md)</dd>
<dt>See it</dt>
<dd markdown="span">`db-replicas`, `sharding`, `db-failover`, [`boxoffice-read-your-writes`](../playground/scenarios/index.md#boxoffice-read-your-writes)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">the event pages are read 100× more than they change</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">7</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Caching</p>
<p class="chapter-problem" markdown="span">The event pages are read ~100× more than they change; the database spends its capacity answering the same question.</p>
<dl class="chapter-refs" markdown>
<dt>Class</dt>
<dd markdown="span">[Caching](classes/caching/index.md)</dd>
<dt>Built in</dt>
<dd markdown="span">[Lab 5](hands-on/5/index.md)</dd>
<dt>Code to read</dt>
<dd markdown="span">[`EventCache.java`](hands-on/5/cache-aside/index.md)</dd>
<dt>See it</dt>
<dd markdown="span">`read-heavy-cache`, [`boxoffice-cache`](../playground/scenarios/index.md#boxoffice-cache)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">checkout still waits for the e-mail provider</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">8</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Messaging</p>
<p class="chapter-problem" markdown="span">Checkout waits for the e-mail and the provider; when the e-mail server is down, nobody can buy. 30× more fans than capacity need a fair line.</p>
<dl class="chapter-refs" markdown>
<dt>Class</dt>
<dd markdown="span">[Messaging](classes/messaging/index.md)</dd>
<dt>Built in</dt>
<dd markdown="span">[Lab 7](hands-on/7/index.md)</dd>
<dt>Code to read</dt>
<dd markdown="span">[`Outbox.java`](hands-on/7/outbox/index.md), [`WaitingRoom.java`](hands-on/7/waiting-room/index.md)</dd>
<dt>See it</dt>
<dd markdown="span">`async-queue`, `event-fanout`, [`boxoffice-outbox`](../playground/scenarios/index.md#boxoffice-outbox), [`boxoffice-tickets-pdf`](../playground/scenarios/index.md#boxoffice-tickets-pdf)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">asynchrony hides failures: where did that order go?</p>

### Operating at scale <span class="spine-weeks">weeks 11–13</span> { #part-operating-at-scale .spine-part }

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">9</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Observability</p>
<p class="chapter-problem" markdown="span">Asynchrony hides failures: an order vanishes between Kafka and the e-mail, and the dashboards stay green while fans cannot pay. What exactly do we promise (the SLO), and how do we know we keep it?</p>
<dl class="chapter-refs" markdown>
<dt>Class</dt>
<dd markdown="span">[Observability](classes/observability/index.md)</dd>
<dt>Built in</dt>
<dd markdown="span">[Lab 8](hands-on/8/index.md)</dd>
<dt>Code to read</dt>
<dd markdown="span">[`slo-catalog.yaml`](hands-on/8/slo/index.md)</dd>
<dt>See it</dt>
<dd markdown="span">`observability-stack`, [`boxoffice-observability`](../playground/scenarios/index.md#boxoffice-observability)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">now we see it: the provider answers in 4 s and drags checkout down</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">10</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Reliability</p>
<p class="chapter-problem" markdown="span">Now we can see it: at 10:02 the payment provider answers in 4 s instead of 200 ms. Nothing is down, yet every `order` thread waits on it and checkout dies with it.</p>
<dl class="chapter-refs" markdown>
<dt>Class</dt>
<dd markdown="span">[Reliability](classes/reliability/index.md)</dd>
<dt>Built in</dt>
<dd markdown="span">[Lab 9](hands-on/9/index.md), [Lab 14](hands-on/14/index.md)</dd>
<dt>Code to read</dt>
<dd markdown="span">[`PaymentClient.java`](hands-on/9/patterns/index.md), [`StripePsp.java`](hands-on/14/index.md)</dd>
<dt>See it</dt>
<dd markdown="span">`cascading-failure`, `retry-storm`, `db-failover`, [`boxoffice-payment`](../playground/scenarios/index.md#boxoffice-payment)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">a laptop with Compose cannot heal, scale or deploy safely</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">11</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Cloud-native platforms</p>
<p class="chapter-problem" markdown="span">Compose on one machine does not restart a dead replica on another node, scale at 09:45 or roll a bad release back.</p>
<dl class="chapter-refs" markdown>
<dt>Class</dt>
<dd markdown="span">[Cloud-Native](classes/cloud-native/index.md)</dd>
<dt>Built in</dt>
<dd markdown="span">[Lab 10](hands-on/10/index.md), [Lab 11](hands-on/11/index.md)</dd>
<dt>Code to read</dt>
<dd markdown="span">[`catalog-hpa.yaml`](hands-on/10/autoscaling/index.md), [`catalog-rollout.yaml`](hands-on/11/canary/index.md)</dd>
<dt>See it</dt>
<dd markdown="span">`k8s-node-failure`, `serverless-burst`, [`boxoffice-hpa`](../playground/scenarios/index.md#boxoffice-hpa), [`boxoffice-canary`](../playground/scenarios/index.md#boxoffice-canary)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">many services on one platform: who may talk to whom? what do we ship?</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">12</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Network & security</p>
<p class="chapter-problem" markdown="span">Many services now share one platform: bots buy the best seats, a token leaks, every service trusts every other one, and nobody checks what the pipeline ships.</p>
<dl class="chapter-refs" markdown>
<dt>Class</dt>
<dd markdown="span">[Network & Security](classes/network-security/index.md)</dd>
<dt>Built in</dt>
<dd markdown="span">[Lab 11](hands-on/11/supply-chain/index.md) (supply chain)</dd>
<dt>Code to read</dt>
<dd markdown="span">[`.github/dependabot.yml`](hands-on/11/supply-chain/index.md)</dd>
<dt>See it</dt>
<dd markdown="span">`payment-system`, `flash-sale`</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">fans ask in plain language: 'two seats under R$ 300, Saturday'</p>

### AI <span class="spine-weeks">weeks 14–15</span> { #part-ai .spine-part }

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">13</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">AI systems</p>
<p class="chapter-problem" markdown="span">Fans ask "two seats under R$ 300 on Saturday?": the answer comes from a slow, expensive, non-deterministic dependency that reads the catalog and the seat map through tools, and must never invent a seat or obey text hidden in a page.</p>
<dl class="chapter-refs" markdown>
<dt>Class</dt>
<dd markdown="span">[AI Systems](classes/ai-systems/index.md)</dd>
<dt>Built in</dt>
<dd markdown="span">[Lab 12](hands-on/12/index.md)</dd>
<dt>Code to read</dt>
<dd markdown="span">[`agent.py`, `tools.py`](hands-on/12/tools/index.md)</dd>
<dt>See it</dt>
<dd markdown="span">`ai-assistant`, [`boxoffice-assistant`](../playground/scenarios/index.md#boxoffice-assistant)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">more changes, faster: who reviews, tests, releases?</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">14</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">AI-assisted delivery</p>
<p class="chapter-problem" markdown="span">With AI writing code, changes arrive faster than people can review, test and release them.</p>
<dl class="chapter-refs" markdown>
<dt>Class</dt>
<dd markdown="span">[AI-Assisted Delivery](classes/ai-delivery/index.md)</dd>
<dt>Built in</dt>
<dd markdown="span">[Lab 13](hands-on/13/index.md)</dd>
<dt>Code to read</dt>
<dd markdown="span">[`review.py`](hands-on/13/review/index.md)</dd>
<dt>See it</dt>
<dd markdown="span">`ai-assistant`, [`boxoffice-shared-llm`](../playground/scenarios/index.md#boxoffice-shared-llm)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">does the whole design hold the next on-sale? prove it</p>

### Prove it <span class="spine-weeks">weeks 16–19</span> { #part-prove-it .spine-part }

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">15</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Performance engineering</p>
<p class="chapter-problem" markdown="span">Every chapter added a box. Does the whole design hold the next on-sale, and what does it cost?</p>
<dl class="chapter-refs" markdown>
<dt>Class</dt>
<dd markdown="span">[Performance Engineering](classes/performance/index.md)</dd>
<dt>Built in</dt>
<dd markdown="span">[Lab 11](hands-on/11/performance-gate/index.md), [Project](exercises/project/index.md)</dd>
<dt>Code to read</dt>
<dd markdown="span">[`load/budget.js`](hands-on/11/performance-gate/index.md)</dd>
<dt>See it</dt>
<dd markdown="span">`flash-sale`</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">the same blocks, other systems</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">16</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Case studies</p>
<p class="chapter-problem" markdown="span">A different system tomorrow (a feed, a chat, a ride app): the same blocks, other numbers.</p>
<dl class="chapter-refs" markdown>
<dt>Class</dt>
<dd markdown="span">[Case Studies](classes/case-studies/index.md)</dd>
<dt>Built in</dt>
<dd markdown="span">[Exercises](exercises/index.md)</dd>
<dt>Code to read</dt>
<dd markdown="span">—</dd>
<dt>See it</dt>
<dd markdown="span">one per case; [`ticketing`](../playground/scenarios/index.md#ticketing), [`distributed-cache`](../playground/scenarios/index.md#distributed-cache)</dd>
</dl>
</div>
</div>

</div>

!!! tip "How to read a class with the story in mind"

    Every class opens with **"The story so far"** (where BoxOffice is and which number forces this class) and ends with **"What breaks next"** (the limit of what you just learned, which opens the next chapter). Every subpage has a **"How it connects"** map, a **"Best practices"** box (the habits a reviewer expects, next to the pitfalls to avoid) and, when a lab implements the idea, an **"In the BoxOffice code"** box with the real file; every lab lists the best practices its code applies. When you can say, for each component, *which number put it there* and *what it costs*, you can defend the design — in a review or in an interview.

## Week by week { #week-by-week }

Two meetings a week, about twenty weeks. As a rule, the **first meeting** of the week is a theory class (read the class pages before or after it; each has slides, a quiz and playground scenarios) and the **second meeting** is a hands-on lab on BoxOffice. Deliverables are due on the **last class day of the week, at 23:59**, unless announced otherwise.

<ol class="semester" aria-label="The semester, part by part">
<li class="part" style="--w: 3"><span class="seg-name">Foundations</span><span class="seg-weeks">weeks 1–3</span></li>
<li class="part" style="--w: 6"><span class="seg-name">Building blocks</span><span class="seg-weeks">weeks 4–9</span></li>
<li class="exam" style="--w: 1"><span class="seg-name">Midterm</span><span class="seg-weeks">week 10</span></li>
<li class="part" style="--w: 3"><span class="seg-name">Operating at scale</span><span class="seg-weeks">weeks 11–13</span></li>
<li class="part" style="--w: 2"><span class="seg-name">AI</span><span class="seg-weeks">weeks 14–15</span></li>
<li class="part" style="--w: 4"><span class="seg-name">Prove it</span><span class="seg-weeks">weeks 16–19</span></li>
<li class="exam" style="--w: 1"><span class="seg-name">Final</span><span class="seg-weeks">week 20</span></li>
</ol>

!!! info "Dates"

    The weeks are relative. The calendar dates, quiz days and exam days will be added here when Insper's academic calendar for 2027.1 is published.

<p class="week-legend"><span class="lg-class">Class</span><span class="lg-lab">Lab</span><span class="lg-other">Project, interviews</span><span class="lg-exam">Exam</span></p>

<div class="week-board" markdown>

| Week | Meeting 1 | Meeting 2 | Due |
|:-:|-|-|-|
| 1 | [1. What is System Design](classes/intro/index.md) | [Lab 0 — Environment](hands-on/0/index.md) | |
| 2 | [2. Estimation & Performance Math](classes/estimation/index.md) | [Lab 1 — First service](hands-on/1/index.md) | |
| 3 | [3. Distributed Systems](classes/distributed/index.md) | [Lab 2 — Measure first (k6)](hands-on/2/index.md) | [Ex. 1 Estimation](exercises/estimation/index.md) · team registration |
| 4 | [4. Traffic & Edge](classes/edge/index.md) | [Lab 3 — Edge (Nginx, scale-out)](hands-on/3/index.md) | |
| 5 | [5. Compute & Services](classes/compute/index.md) | [Lab 4 — Gateway & identity](hands-on/4/index.md) | [M1 Design doc](exercises/project/design-doc/index.md) |
| 6 | [6. Databases & Data Systems](classes/databases/index.md) | [7. Caching](classes/caching/index.md) | [Ex. 2 Load-test report](exercises/load-test-report/index.md) |
| 7 | [Lab 5 — Caching (Redis)](hands-on/5/index.md) | [Lab 6 — Data at scale](hands-on/6/index.md) | [M2 Core path](exercises/project/milestones/index.md#m2-core-path-running) · **Quiz 1** |
| 8 | [8. Messaging & Event-Driven](classes/messaging/index.md) | [Lab 7 — Async (Kafka, outbox)](hands-on/7/index.md) | [Ex. 3 Cache & database](exercises/cache-db/index.md) |
| 9 | [9. Observability](classes/observability/index.md) | [10. Reliability & Resilience](classes/reliability/index.md) | [M3 Scale & cache](exercises/project/milestones/index.md#m3-scale-cache) |
| 10 | **Midterm exams** | | |
| 11 | [Lab 8 — Observability (OTel)](hands-on/8/index.md) | [Lab 9 — Resilience & chaos](hands-on/9/index.md) | [Ex. 4 Event-driven](exercises/event-driven/index.md) |
| 12 | [11. Cloud-Native Platforms](classes/cloud-native/index.md) | [12. Network & Security](classes/network-security/index.md) | [M4 Async & resilience](exercises/project/milestones/index.md#m4-async-resilience) · **Quiz 2** |
| 13 | [Lab 10 — Kubernetes (HPA)](hands-on/10/index.md) | [Lab 11 — Delivery (CI/CD, GitOps)](hands-on/11/index.md) | [Ex. 8 Exchange service](exercises/exchange/index.md) (optional) |
| 14 | [13. AI Systems & Agents](classes/ai-systems/index.md) | [Lab 12 — AI assistant](hands-on/12/index.md) | [Ex. 5 Kubernetes autoscaling](exercises/kubernetes-autoscaling/index.md) · [M5 K8s + CI/CD](exercises/project/milestones/index.md#m5-kubernetes-cicd) |
| 15 | [14. AI-Assisted Delivery](classes/ai-delivery/index.md) | [Lab 13 — AI in CI/CD](hands-on/13/index.md) | [Ex. 6 Playground design](exercises/playground-design/index.md) |
| 16 | [15. Performance Engineering](classes/performance/index.md) | [16. Case Studies](classes/case-studies/index.md) — mock interviews, round 1 | [M6 Load-test campaign](exercises/project/load-test-campaign/index.md) · **Quiz 3** |
| 17 | [Chaos game day](exercises/project/game-day/index.md) | [Mock interviews](support/interview/mock/index.md), round 2 · design-doc defences | [M7 Game day](exercises/project/game-day/index.md) · [Ex. 7 Design doc](exercises/design-doc/index.md) |
| 18 | Design reviews (case studies) | Project work | [M8 Cost report](exercises/project/cost-report/index.md) |
| 19 | [Final presentations](exercises/project/presentation/index.md) | Final presentations | M9 Presentation |
| 20 | **Final exams** | | |

</div>

The order follows the [story of the course](#story): each class starts from the problem the previous one left, and each lab builds, in BoxOffice, the answer of a class you have already seen. Some weeks pair two classes and the next week pairs their two labs, because the labs need both: caching (lab 5) and data at scale (lab 6) after classes 6 and 7; observability (lab 8) and resilience (lab 9) after classes 9 and 10; Kubernetes (lab 10) and delivery (lab 11) after classes 11 and 12. Observability comes before reliability on purpose: you cannot improve what you cannot see, the SLO is defined where it is measured, and in the labs you instrument BoxOffice (lab 8) before you break it on purpose (lab 9) — otherwise the chaos experiments have nothing to show.

## How a week works

<div class="week-flow" markdown>

1. **Before the class**: skim the class overview and try the first playground scenario of the page.
2. **In class**: theory with the slides, a "think first" question, a live playground run.
3. **After class**: read the subpages, do the quiz of the class, and the matching activity of the [workbook](support/workbook/index.md).
4. **Lab day**: build the BoxOffice piece and **measure it**; push the code to your repository.
5. **Every week**: one project step (see the [milestones](exercises/project/milestones/index.md)).

</div>

## Lab deliverables { #lab-deliverables }

This semester the deliverables are built around the labs. The matrix says, for each lab, what **every** student hands in and what is **optional**. Every lab also hands in the `labN` tag in the repository and `results/labN.md` with the main measurement. The "everyone" column holds the code the next labs depend on, working, and the lab's central measurement. Optional means the experiment and its write-up, not the code: the labs are incremental and the files of an optional item enter the repository anyway (through the overlay or the catch-up zip), so skipping an optional item does not break the next lab.

| Lab | Everyone | Optional |
|-|-|-|
| [0 — Baseline](hands-on/0/index.md) | `check-env.sh` prints `All set.`; `boxoffice` repository on GitHub; baseline table (1, 10 and 50 virtual users, VUs) | Little's Law check; `monolith` scenario in the playground |
| [1 — Catalog](hands-on/1/index.md) | `catalog` starts with Flyway V1/V2; endpoints answer as described, including `400`/`404` as `problem+json`; `smoke.js` passes its thresholds | OpenAPI document at `/catalog/openapi` |
| [2 — Under load](hands-on/2/index.md) | Scripts in the repository; two sweeps (pool 10 and 30) with knee and capacity; one paragraph "what is the bottleneck and what is the evidence" | Little's Law table; stress test report |
| [3 — Replicas and edge](hands-on/3/index.md) | 3 replicas + Nginx; 3/3/3 distribution; sweeps with 1 and 3 replicas with scaling efficiency | Failure experiment (stop/pause); rate-limit table |
| [4 — Auth and gateway](hands-on/4/index.md) | `auth` + `gateway` in the path; curl session with `201`, `200`, `401`, `403` and an admin update; `X-User-Id` spoofing test; hop cost table | Login capacity |
| [5 — Cache](hands-on/5/index.md) | Redis + `EventCache`; `X-Cache` MISS → HIT; an update evicts the entry; a stopped Redis does not break `catalog`; three runs and capacity | Stampede table; Redis stats |
| [6 — Data at scale](hands-on/6/index.md) | `inventory` behind the gateway; flash sale with the 3 strategies and the audit (`naive` with double bookings, the others with 0); `EXPLAIN ANALYZE` before and after the index | Replica and read-your-writes; PgBouncer; failover and split brain |
| [7 — Async](hands-on/7/index.md) | Kafka up; `order` and outbox in one transaction, with an idempotent `POST /orders`; relay loses no event while Kafka is down; one e-mail per order | Poison message in the dead-letter topic (DLT); waiting room admitting at a rate |
| [8 — Observability](hands-on/8/index.md) | OTel agent on every service; metrics, traces and logs in Grafana; one end-to-end trace `POST /orders` → `notification`; dashboard and SLO provisioned | Fast-burn alert drill (stop `db`) |
| [9 — Resilience](hands-on/9/index.md) | `payment`, `psp` and Toxiproxy; idempotent `POST /payments`; protected `pay`; the cascade without protection and each pattern's effect, in numbers | Game day with 3 hidden experiments and a blameless review |
| [10 — Kubernetes](hands-on/10/index.md) | kind cluster and `kubectl apply -k`; `curl` through Traefik; probes, limits and graceful shutdown; the HPA scales up and down, with the comma-separated values (CSV) log | Rolling-update experiment (readiness + `preStop`) |
| [11 — Delivery](hands-on/11/index.md) | CI with tests, performance budget and an image on the GitHub Container Registry (GHCR); regression pull request (PR) blocked; Argo CD with self-healing | Canary with Argo Rollouts; Trivy, software bill of materials (SBOM) and attestation |
| [12 — AI assistant](hands-on/12/index.md) | Ollama, `assistant` and pgvector, with `uv.lock`; ingestion of ≥ 300 events with hit@5 and mean reciprocal rank (MRR); chat with citations and the injection blocked (`422`); `get_order_status` answers only its own user | Streaming; `assistant_*` metrics in Grafana; part D (larger model or Claude, paid) |
| [13 — AI in delivery](hands-on/13/index.md) | `.github/ai/` scripts; `CONVENTIONS.md` with ≥ 5 rules; review workflow with `permissions:` and one reviewed PR with the cost table; injection PR and `ai-eval`; keep, tune or remove conclusion | **At least one of:** test generator (mutation score), fix agent, release notes, canary verdict. Also: live canary (5.4), an architecture decision record (ADR) |
| [14 — Payments](hands-on/14/index.md) | Charge in the Stripe sandbox (authorized, repeated, declined); webhook signature (forged `400`, replayed `duplicate`); the lost answer and reconciliation | Three sentences on Pix with Mercado Pago |

!!! question "Still open"

    - **Each lab's quiz**: optional for now, because the grade already has its own three quizzes; if it counts as a deliverable, it moves to the "everyone" column.
    - **Lab 14**: needs a Stripe account (the sandbox is free); it may be optional as a whole, as an extra chapter.
    - **Lab 9's game day**: repeats the project's M7 milestone, so it is optional in the lab.
