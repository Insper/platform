---
hide:
  - toc
---

# Planejamento { #planning }

<div class="ed-lead" markdown>

A maioria dos sistemas que você vai construir ou manter na carreira precisa ser **rápida, disponível, consistente o suficiente, segura e barata — ao mesmo tempo, sob carga, enquanto partes dela falham**. Esta edição da disciplina trata de como projetar esses sistemas, como **provar** com números que um design funciona e como **explicá-lo** — para um time numa revisão de design e para um entrevistador numa entrevista de system design.

</div>

!!! abstract "O que muda em 2027.1"

    A disciplina é reorganizada em torno dos **blocos de construção das arquiteturas modernas** — a mesma paleta de componentes que você encontra no [System Design Playground](../playground/index.md): cliente, tráfego e borda, computação, armazenamento, mensageria, observabilidade, rede, IA e agentes e serviços externos.

    - Cada aula ensina um grupo de componentes, com os trade-offs, os números e os modos de falha que importam na prática e nas entrevistas.
    - Cada página de aula embute o **playground**, já carregado com um cenário, para você *ver* o conceito sob carga: mude um parâmetro, rode um teste de carga com aleatoriedade (quedas, picos, chaves quentes, queda de região) e leia o relatório.
    - Os labs práticos constroem um único sistema ao longo do semestre — o **BoxOffice**, uma plataforma de ingressos com uma venda relâmpago às 10:00 — e todo lab termina com uma etapa **"Meça"**.
    - A seção [Apoio](support/interview/index.md) traz o material de entrevista, um caderno de exercícios, uma folha de consulta, um mapa de conceitos e cartas de estudo.

## O exemplo condutor: BoxOffice { #the-running-example-boxoffice }

<div class="ed-split" markdown>

<div markdown>

Um show no estádio abre as vendas às 10:00. Dois milhões de fãs, sessenta mil lugares. O catálogo é dominado por leituras, o estoque de lugares nunca pode vender o mesmo lugar duas vezes, os pagamentos passam por um provedor externo que às vezes fica lento, as confirmações saem por e-mail, bots tentam comprar tudo e um assistente de IA responde "encontre dois lugares abaixo de R$ 300 para sábado e reserve". Quase todo tema da disciplina aparece neste único sistema.

<dl class="ed-facts">
<div><dt>10:00</dt><dd>abertura das vendas</dd></div>
<div><dt>2 M</dt><dd>fãs</dd></div>
<div><dt>60 mil</dt><dd>lugares</dd></div>
<div><dt>p99 &lt; 300 ms</dt><dd>meta de latência</dd></div>
</dl>

</div>

``` diagram
flowchart TB
    U["fãs<br/>(web, mobile)"] --> edge
    subgraph edge["borda"]
        direction LR
        DNS["DNS"] --> CDN["CDN"] --> WAF["WAF"]
    end
    edge --> GW["API gateway"]
    GW --> AUTH["auth"]
    GW --> CAT["catalog"]
    GW --> Q["sala de espera<br/>(fila)"]
    GW --> AI["assistente<br/>(gateway de LLM, ferramentas, RAG)"]
    CAT --> CACHE[("cache")]
    Q --> INV["inventory<br/>(reservas de lugar)"]
    CAT --> SQL[("SQL")]
    INV --> SQL
    INV --> ORD["order"]
    ORD --> PAY["payment"] --> EXT["provedor de pagamento"]
    ORD --> K["stream de eventos"]
    K --> NOTIF["notification"] --> MAIL["e-mail"]
    K --> AN["analytics / DWH"]
```

</div>

## A história da disciplina { #story }

As aulas não são uma lista de temas: são os capítulos de uma única história. O BoxOffice começa como **um serviço e um banco de dados** e cada capítulo começa com o problema que o anterior deixou, expresso com um número. Um componente só entra no design quando um número o exige e cada um traz um novo problema. Cada capítulo abaixo tem o seu número, o problema e onde você o responde:

Cada ingresso é um capítulo: o **problema** que o abre, a **aula** que o responde, o **lab** em que você constrói a resposta no BoxOffice (e o arquivo para ler primeiro) e o **cenário do playground** em que você o vê falhar e se recuperar. Entre dois ingressos, a passagem: o que este capítulo deixa para o próximo. O [plano semana a semana](#week-by-week) põe os capítulos no calendário.

<div class="story-spine" markdown>

### Fundamentos <span class="spine-weeks">semanas 1–3</span> { #part-foundations .spine-part }

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">1</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">O que o BoxOffice precisa fazer e quão bem?</p>
<p class="chapter-problem" markdown="span">Ninguém escreveu o que "funcionar" significa: quantos fãs, quão rápido, quão disponível.</p>
<dl class="chapter-refs" markdown>
<dt>Aula</dt>
<dd markdown="span">[O que é Design de Sistemas](classes/intro/index.md)</dd>
<dt>Construído em</dt>
<dd markdown="span">[Lab 0](hands-on/0/index.md)</dd>
<dt>Código para ler</dt>
<dd markdown="span">`scripts/check-env.sh`</dd>
<dt>Veja</dt>
<dd markdown="span">`monolith`, `flash-sale`</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">2 M de fãs, 60 mil lugares, p99 &lt; 300 ms: um banco de dados basta?</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">2</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Estime antes de construir</p>
<p class="chapter-problem" markdown="span">Um único PostgreSQL aguenta a abertura de vendas das 10:00? A demanda é de **~33.000 holds/s**; um banco faz **~1.100** numa utilização sensata.</p>
<dl class="chapter-refs" markdown>
<dt>Aula</dt>
<dd markdown="span">[Estimativas](classes/estimation/index.md)</dd>
<dt>Construído em</dt>
<dd markdown="span">[Lab 1](hands-on/1/index.md), [Lab 2](hands-on/2/index.md)</dd>
<dt>Código para ler</dt>
<dd markdown="span">[`load/stress.js`, `scripts/sweep.sh`](hands-on/2/index.md)</dd>
<dt>Veja</dt>
<dd markdown="span">`monolith` (ponto de ruptura), [`boxoffice-onsale`](../playground/scenarios/index.md#boxoffice-onsale)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">33.000 holds/s contra ~1.100: precisamos de mais de uma máquina</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">3</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Mais máquinas, uma rede que mente</p>
<p class="chapter-problem" markdown="span">Uma diferença de 30× significa muitas máquinas e entre máquinas a rede perde, atrasa e duplica mensagens: um "comprar" repetido pode cobrar duas vezes.</p>
<dl class="chapter-refs" markdown>
<dt>Aula</dt>
<dd markdown="span">[Sistemas Distribuídos](classes/distributed/index.md)</dd>
<dt>Construído em</dt>
<dd markdown="span">[Lab 2](hands-on/2/index.md) (o joelho, medido)</dd>
<dt>Código para ler</dt>
<dd markdown="span">—</dd>
<dt>Veja</dt>
<dd markdown="span">`db-replicas`, `multi-region`</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">as réplicas existem: quem recebe as 2 M de requisições às 10:00?</p>

### Blocos de construção <span class="spine-weeks">semanas 4–9</span> { #part-building-blocks .spine-part }

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">4</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Tráfego, borda e identidade</p>
<p class="chapter-problem" markdown="span">Dois milhões de celulares apertam *atualizar* às 10:00:00. A maior parte dessas requisições nunca deve chegar a um serviço, o resto deve chegar a uma réplica saudável e todo chamador precisa provar quem é.</p>
<dl class="chapter-refs" markdown>
<dt>Aula</dt>
<dd markdown="span">[Tráfego e Borda](classes/edge/index.md)</dd>
<dt>Construído em</dt>
<dd markdown="span">[Lab 3](hands-on/3/index.md), [Lab 4](hands-on/4/index.md)</dd>
<dt>Código para ler</dt>
<dd markdown="span">[`infra/nginx/nginx.conf`](hands-on/3/index.md), [`TokenService.java`](hands-on/4/auth/index.md)</dd>
<dt>Veja</dt>
<dd markdown="span">`scale-out`, `cdn-static`, `rate-limiter`, [`boxoffice-edge`](../playground/scenarios/index.md#boxoffice-edge), [`boxoffice-gateway`](../playground/scenarios/index.md#boxoffice-gateway)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">a borda espalha a carga entre réplicas: o que uma réplica precisa ser?</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">5</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Computação e serviços</p>
<p class="chapter-problem" markdown="span">Atrás da borda, réplicas vêm e vão: uma réplica que guarda a sessão ou a reserva em memória a perde. O que um serviço precisa ser para escalar horizontalmente?</p>
<dl class="chapter-refs" markdown>
<dt>Aula</dt>
<dd markdown="span">[Computação e Serviços](classes/compute/index.md)</dd>
<dt>Construído em</dt>
<dd markdown="span">[Lab 4](hands-on/4/index.md)</dd>
<dt>Código para ler</dt>
<dd markdown="span">[`SecurityConfig.java`](hands-on/4/gateway/index.md) (gateway)</dd>
<dt>Veja</dt>
<dd markdown="span">`microservices`, `serverless-burst`</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">serviços stateless empurram todo o estado para o banco</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">6</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Bancos de dados</p>
<p class="chapter-problem" markdown="span">Serviços stateless empurram toda decisão para o banco e 2 fãs clicam no mesmo lugar no mesmo milissegundo.</p>
<dl class="chapter-refs" markdown>
<dt>Aula</dt>
<dd markdown="span">[Bancos de Dados](classes/databases/index.md)</dd>
<dt>Construído em</dt>
<dd markdown="span">[Lab 6](hands-on/6/index.md)</dd>
<dt>Código para ler</dt>
<dd markdown="span">[`HoldService.java`](hands-on/6/holds/index.md)</dd>
<dt>Veja</dt>
<dd markdown="span">`db-replicas`, `sharding`, `db-failover`, [`boxoffice-read-your-writes`](../playground/scenarios/index.md#boxoffice-read-your-writes)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">as páginas de evento são lidas 100× mais do que mudam</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">7</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Cache</p>
<p class="chapter-problem" markdown="span">As páginas de evento são lidas ~100× mais do que mudam; o banco gasta sua capacidade respondendo à mesma pergunta.</p>
<dl class="chapter-refs" markdown>
<dt>Aula</dt>
<dd markdown="span">[Cache](classes/caching/index.md)</dd>
<dt>Construído em</dt>
<dd markdown="span">[Lab 5](hands-on/5/index.md)</dd>
<dt>Código para ler</dt>
<dd markdown="span">[`EventCache.java`](hands-on/5/cache-aside/index.md)</dd>
<dt>Veja</dt>
<dd markdown="span">`read-heavy-cache`, [`boxoffice-cache`](../playground/scenarios/index.md#boxoffice-cache)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">o checkout ainda espera pelo provedor de e-mail</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">8</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Mensageria</p>
<p class="chapter-problem" markdown="span">O checkout espera pelo e-mail e pelo provedor; quando o servidor de e-mail cai, ninguém consegue comprar. 30× mais fãs do que a capacidade precisam de uma fila justa.</p>
<dl class="chapter-refs" markdown>
<dt>Aula</dt>
<dd markdown="span">[Mensageria](classes/messaging/index.md)</dd>
<dt>Construído em</dt>
<dd markdown="span">[Lab 7](hands-on/7/index.md)</dd>
<dt>Código para ler</dt>
<dd markdown="span">[`Outbox.java`](hands-on/7/outbox/index.md), [`WaitingRoom.java`](hands-on/7/waiting-room/index.md)</dd>
<dt>Veja</dt>
<dd markdown="span">`async-queue`, `event-fanout`, [`boxoffice-outbox`](../playground/scenarios/index.md#boxoffice-outbox), [`boxoffice-tickets-pdf`](../playground/scenarios/index.md#boxoffice-tickets-pdf)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">a assincronia esconde falhas: para onde foi aquele pedido?</p>

### Operando em escala <span class="spine-weeks">semanas 11–13</span> { #part-operating-at-scale .spine-part }

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">9</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Observabilidade</p>
<p class="chapter-problem" markdown="span">A assincronia esconde falhas: um pedido some entre o Kafka e o e-mail e os dashboards ficam verdes enquanto os fãs não conseguem pagar. O que exatamente prometemos (o SLO) e como sabemos que cumprimos?</p>
<dl class="chapter-refs" markdown>
<dt>Aula</dt>
<dd markdown="span">[Observabilidade](classes/observability/index.md)</dd>
<dt>Construído em</dt>
<dd markdown="span">[Lab 8](hands-on/8/index.md)</dd>
<dt>Código para ler</dt>
<dd markdown="span">[`slo-catalog.yaml`](hands-on/8/slo/index.md)</dd>
<dt>Veja</dt>
<dd markdown="span">`observability-stack`, [`boxoffice-observability`](../playground/scenarios/index.md#boxoffice-observability)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">agora enxergamos: o provedor responde em 4 s e arrasta o checkout junto</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">10</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Confiabilidade</p>
<p class="chapter-problem" markdown="span">Agora conseguimos ver: às 10:02 o provedor de pagamento responde em 4 s em vez de 200 ms. Nada está fora do ar, mas toda thread do `order` fica esperando por ele e o checkout morre junto.</p>
<dl class="chapter-refs" markdown>
<dt>Aula</dt>
<dd markdown="span">[Confiabilidade](classes/reliability/index.md)</dd>
<dt>Construído em</dt>
<dd markdown="span">[Lab 9](hands-on/9/index.md), [Lab 14](hands-on/14/index.md)</dd>
<dt>Código para ler</dt>
<dd markdown="span">[`PaymentClient.java`](hands-on/9/patterns/index.md), [`StripePsp.java`](hands-on/14/index.md)</dd>
<dt>Veja</dt>
<dd markdown="span">`cascading-failure`, `retry-storm`, `db-failover`, [`boxoffice-payment`](../playground/scenarios/index.md#boxoffice-payment)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">um notebook com Compose não se cura, não escala nem faz deploy com segurança</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">11</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Plataformas cloud-native</p>
<p class="chapter-problem" markdown="span">O Compose numa única máquina não reinicia uma réplica morta em outro nó, não escala às 09:45 nem faz rollback de um release ruim.</p>
<dl class="chapter-refs" markdown>
<dt>Aula</dt>
<dd markdown="span">[Cloud-Native](classes/cloud-native/index.md)</dd>
<dt>Construído em</dt>
<dd markdown="span">[Lab 10](hands-on/10/index.md), [Lab 11](hands-on/11/index.md)</dd>
<dt>Código para ler</dt>
<dd markdown="span">[`catalog-hpa.yaml`](hands-on/10/autoscaling/index.md), [`catalog-rollout.yaml`](hands-on/11/canary/index.md)</dd>
<dt>Veja</dt>
<dd markdown="span">`k8s-node-failure`, `serverless-burst`, [`boxoffice-hpa`](../playground/scenarios/index.md#boxoffice-hpa), [`boxoffice-canary`](../playground/scenarios/index.md#boxoffice-canary)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">muitos serviços numa plataforma: quem pode falar com quem? o que entregamos?</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">12</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Redes e segurança</p>
<p class="chapter-problem" markdown="span">Muitos serviços agora dividem uma plataforma: bots compram os melhores lugares, um token vaza, todo serviço confia em todos os outros e ninguém verifica o que o pipeline entrega.</p>
<dl class="chapter-refs" markdown>
<dt>Aula</dt>
<dd markdown="span">[Redes e Segurança](classes/network-security/index.md)</dd>
<dt>Construído em</dt>
<dd markdown="span">[Lab 11](hands-on/11/supply-chain/index.md) (cadeia de suprimentos)</dd>
<dt>Código para ler</dt>
<dd markdown="span">[`.github/dependabot.yml`](hands-on/11/supply-chain/index.md)</dd>
<dt>Veja</dt>
<dd markdown="span">`payment-system`, `flash-sale`</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">os fãs perguntam em linguagem natural: 'dois lugares abaixo de R$ 300, sábado'</p>

### IA <span class="spine-weeks">semanas 14–15</span> { #part-ai .spine-part }

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">13</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Sistemas de IA</p>
<p class="chapter-problem" markdown="span">Os fãs perguntam "dois lugares abaixo de R$ 300 no sábado?": a resposta vem de uma dependência lenta, cara e não determinística, que lê o catálogo e o mapa de lugares por ferramentas e nunca pode inventar um lugar nem obedecer a um texto escondido numa página.</p>
<dl class="chapter-refs" markdown>
<dt>Aula</dt>
<dd markdown="span">[Sistemas de IA](classes/ai-systems/index.md)</dd>
<dt>Construído em</dt>
<dd markdown="span">[Lab 12](hands-on/12/index.md)</dd>
<dt>Código para ler</dt>
<dd markdown="span">[`agent.py`, `tools.py`](hands-on/12/tools/index.md)</dd>
<dt>Veja</dt>
<dd markdown="span">`ai-assistant`, [`boxoffice-assistant`](../playground/scenarios/index.md#boxoffice-assistant)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">mais mudanças, mais rápido: quem revisa, testa, faz o release?</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">14</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Entrega assistida por IA</p>
<p class="chapter-problem" markdown="span">Com a IA escrevendo código, as mudanças chegam mais rápido do que as pessoas conseguem revisá-las, testá-las e fazer o release.</p>
<dl class="chapter-refs" markdown>
<dt>Aula</dt>
<dd markdown="span">[Entrega Assistida por IA](classes/ai-delivery/index.md)</dd>
<dt>Construído em</dt>
<dd markdown="span">[Lab 13](hands-on/13/index.md)</dd>
<dt>Código para ler</dt>
<dd markdown="span">[`review.py`](hands-on/13/review/index.md)</dd>
<dt>Veja</dt>
<dd markdown="span">`ai-assistant`, [`boxoffice-shared-llm`](../playground/scenarios/index.md#boxoffice-shared-llm)</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">o design inteiro aguenta a próxima abertura de vendas? prove</p>

### Prove <span class="spine-weeks">semanas 16–19</span> { #part-prove-it .spine-part }

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">15</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Engenharia de desempenho</p>
<p class="chapter-problem" markdown="span">Cada capítulo acrescentou uma caixa. O design inteiro aguenta a próxima abertura de vendas e quanto custa?</p>
<dl class="chapter-refs" markdown>
<dt>Aula</dt>
<dd markdown="span">[Engenharia de Desempenho](classes/performance/index.md)</dd>
<dt>Construído em</dt>
<dd markdown="span">[Lab 11](hands-on/11/performance-gate/index.md), [Projeto](exercises/project/index.md)</dd>
<dt>Código para ler</dt>
<dd markdown="span">[`load/budget.js`](hands-on/11/performance-gate/index.md)</dd>
<dt>Veja</dt>
<dd markdown="span">`flash-sale`</dd>
</dl>
</div>
</div>

<p class="chapter-handoff">os mesmos blocos, outros sistemas</p>

<div class="chapter" markdown>
<div class="chapter-stub"><span class="chapter-no">16</span></div>
<div class="chapter-main" markdown>
<p class="chapter-title">Estudos de caso</p>
<p class="chapter-problem" markdown="span">Um sistema diferente amanhã (um feed, um chat, um app de corridas): os mesmos blocos, outros números.</p>
<dl class="chapter-refs" markdown>
<dt>Aula</dt>
<dd markdown="span">[Estudos de Caso](classes/case-studies/index.md)</dd>
<dt>Construído em</dt>
<dd markdown="span">[Exercícios](exercises/index.md)</dd>
<dt>Código para ler</dt>
<dd markdown="span">—</dd>
<dt>Veja</dt>
<dd markdown="span">um por caso; [`ticketing`](../playground/scenarios/index.md#ticketing), [`distributed-cache`](../playground/scenarios/index.md#distributed-cache)</dd>
</dl>
</div>
</div>

</div>

!!! tip "Como ler uma aula com a história em mente"

    Toda aula abre com **"A história até aqui"** (onde o BoxOffice está e qual número força esta aula) e termina com **"O que quebra a seguir"** (o limite do que você acabou de aprender, que abre o próximo capítulo). Toda subpágina tem um mapa **"Como se conecta"**, um quadro **"Boas práticas"** (os hábitos que um revisor espera, ao lado das armadilhas a evitar) e, quando um lab implementa a ideia, um quadro **"No código do BoxOffice"** com o arquivo real; todo lab lista as boas práticas que seu código aplica. Quando você souber dizer, para cada componente, *qual número o colocou ali* e *quanto ele custa*, você consegue defender o design — numa revisão ou numa entrevista.

## Semana a semana { #week-by-week }

Dois encontros por semana, cerca de vinte semanas. Em geral, o **primeiro encontro** da semana é uma aula teórica (leia as páginas da aula antes ou depois; cada uma tem slides, um quiz e cenários do playground) e o **segundo encontro** é um lab prático sobre o BoxOffice. As entregas vencem no **último dia de aula da semana, às 23:59**, salvo aviso em contrário.

<ol class="semester" aria-label="O semestre, parte a parte">
<li class="part" style="--w: 3"><span class="seg-name">Fundamentos</span><span class="seg-weeks">semanas 1–3</span></li>
<li class="part" style="--w: 6"><span class="seg-name">Blocos de construção</span><span class="seg-weeks">semanas 4–9</span></li>
<li class="exam" style="--w: 1"><span class="seg-name">Intermediária</span><span class="seg-weeks">semana 10</span></li>
<li class="part" style="--w: 3"><span class="seg-name">Operando em escala</span><span class="seg-weeks">semanas 11–13</span></li>
<li class="part" style="--w: 2"><span class="seg-name">IA</span><span class="seg-weeks">semanas 14–15</span></li>
<li class="part" style="--w: 4"><span class="seg-name">Prove</span><span class="seg-weeks">semanas 16–19</span></li>
<li class="exam" style="--w: 1"><span class="seg-name">Final</span><span class="seg-weeks">semana 20</span></li>
</ol>

!!! info "Datas"

    As semanas são relativas. As datas do calendário, os dias de quiz e os dias de prova serão incluídos aqui quando o calendário acadêmico do Insper para 2027.1 for publicado.

<p class="week-legend"><span class="lg-class">Aula</span><span class="lg-lab">Lab</span><span class="lg-other">Projeto, entrevistas</span><span class="lg-exam">Prova</span></p>

<div class="week-board" markdown>

| Semana | Encontro 1 | Encontro 2 | Entrega |
|:-:|-|-|-|
| 1 | [1. O que é Design de Sistemas](classes/intro/index.md) | [Lab 0 — Ambiente](hands-on/0/index.md) | |
| 2 | [2. Estimativas e Matemática de Desempenho](classes/estimation/index.md) | [Lab 1 — Primeiro serviço](hands-on/1/index.md) | |
| 3 | [3. Sistemas Distribuídos](classes/distributed/index.md) | [Lab 2 — Meça primeiro (k6)](hands-on/2/index.md) | [Ex. 1 Estimativas](exercises/estimation/index.md) · inscrição das equipes |
| 4 | [4. Tráfego e Borda](classes/edge/index.md) | [Lab 3 — Borda (Nginx, scale-out)](hands-on/3/index.md) | |
| 5 | [5. Computação e Serviços](classes/compute/index.md) | [Lab 4 — Gateway e identidade](hands-on/4/index.md) | [M1 Documento de design](exercises/project/design-doc/index.md) |
| 6 | [6. Bancos de Dados e Sistemas de Dados](classes/databases/index.md) | [7. Cache](classes/caching/index.md) | [Ex. 2 Relatório de teste de carga](exercises/load-test-report/index.md) |
| 7 | [Lab 5 — Cache (Redis)](hands-on/5/index.md) | [Lab 6 — Dados em escala](hands-on/6/index.md) | [M2 Caminho principal](exercises/project/milestones/index.md#m2-core-path-running) · **Quiz 1** |
| 8 | [8. Mensageria e Eventos](classes/messaging/index.md) | [Lab 7 — Assíncrono (Kafka, outbox)](hands-on/7/index.md) | [Ex. 3 Cache e banco de dados](exercises/cache-db/index.md) |
| 9 | [9. Observabilidade](classes/observability/index.md) | [10. Confiabilidade e Resiliência](classes/reliability/index.md) | [M3 Escala e cache](exercises/project/milestones/index.md#m3-scale-cache) |
| 10 | **Provas intermediárias** | | |
| 11 | [Lab 8 — Observabilidade (OTel)](hands-on/8/index.md) | [Lab 9 — Resiliência e caos](hands-on/9/index.md) | [Ex. 4 Orientado a eventos](exercises/event-driven/index.md) |
| 12 | [11. Plataformas Cloud-Native](classes/cloud-native/index.md) | [12. Redes e Segurança](classes/network-security/index.md) | [M4 Assíncrono e resiliência](exercises/project/milestones/index.md#m4-async-resilience) · **Quiz 2** |
| 13 | [Lab 10 — Kubernetes (HPA)](hands-on/10/index.md) | [Lab 11 — Entrega (CI/CD, GitOps)](hands-on/11/index.md) | [Ex. 8 Serviço de câmbio](exercises/exchange/index.md) (opcional) |
| 14 | [13. Sistemas de IA e Agentes](classes/ai-systems/index.md) | [Lab 12 — Assistente de IA](hands-on/12/index.md) | [Ex. 5 Autoscaling no Kubernetes](exercises/kubernetes-autoscaling/index.md) · [M5 K8s + CI/CD](exercises/project/milestones/index.md#m5-kubernetes-cicd) |
| 15 | [14. Entrega Assistida por IA](classes/ai-delivery/index.md) | [Lab 13 — IA no CI/CD](hands-on/13/index.md) | [Ex. 6 Design no playground](exercises/playground-design/index.md) |
| 16 | [15. Engenharia de Desempenho](classes/performance/index.md) | [16. Estudos de Caso](classes/case-studies/index.md) — entrevistas simuladas, rodada 1 | [M6 Campanha de testes de carga](exercises/project/load-test-campaign/index.md) · **Quiz 3** |
| 17 | [Game day de caos](exercises/project/game-day/index.md) | [Entrevistas simuladas](support/interview/mock/index.md), rodada 2 · defesas dos documentos de design | [M7 Game day](exercises/project/game-day/index.md) · [Ex. 7 Documento de design](exercises/design-doc/index.md) |
| 18 | Revisões de design (estudos de caso) | Trabalho no projeto | [M8 Relatório de custos](exercises/project/cost-report/index.md) |
| 19 | [Apresentações finais](exercises/project/presentation/index.md) | Apresentações finais | M9 Apresentação |
| 20 | **Provas finais** | | |

</div>

A ordem segue a [história da disciplina](#story): cada aula parte do problema que a anterior deixou e cada lab constrói, no BoxOffice, a resposta de uma aula que você já viu. Algumas semanas juntam duas aulas e a semana seguinte junta os dois labs correspondentes, porque os labs precisam de ambas: cache (lab 5) e dados em escala (lab 6) depois das aulas 6 e 7; observabilidade (lab 8) e resiliência (lab 9) depois das aulas 9 e 10; Kubernetes (lab 10) e entrega (lab 11) depois das aulas 11 e 12. A observabilidade vem antes da confiabilidade de propósito: não dá para melhorar o que não se vê, o SLO é definido onde é medido e nos labs você instrumenta o BoxOffice (lab 8) antes de quebrá-lo de propósito (lab 9) — senão os experimentos de caos não têm nada para mostrar.

## Como funciona uma semana { #how-a-week-works }

<div class="week-flow" markdown>

1. **Antes da aula**: passe os olhos na visão geral da aula e experimente o primeiro cenário do playground da página.
2. **Na aula**: teoria com os slides, uma pergunta para "pensar primeiro", uma execução ao vivo no playground.
3. **Depois da aula**: leia as subpáginas, faça o quiz da aula e a atividade correspondente do [caderno](support/workbook/index.md).
4. **Dia de lab**: construa a peça do BoxOffice e **meça**; faça push do código para o seu repositório.
5. **Toda semana**: uma etapa do projeto (veja os [marcos](exercises/project/milestones/index.md)).

</div>

## Entregas dos labs { #lab-deliverables }

Neste semestre as entregas giram em torno dos labs. A matriz diz, para cada lab, o que **todos** os estudantes entregam e o que é **opcional**. Todo lab entrega também a tag `labN` no repositório e o `results/labN.md` com a medição principal. O critério da coluna "todos" é o código de que os labs seguintes dependem, funcionando, e a medição central do lab. Opcional é o experimento e o seu relatório, não o código: os labs são incrementais e os arquivos de um item opcional entram no repositório de qualquer jeito (pelo overlay ou pelo zip de *catch-up*), então pular um opcional não quebra o lab seguinte.

| Lab | Todos | Opcional |
|-|-|-|
| [0 — Linha de base](hands-on/0/index.md) | `check-env.sh` imprime `All set.`; repositório `boxoffice` no GitHub; tabela da linha de base (1, 10 e 50 usuários virtuais, VUs, *virtual users*) | Conferência da Lei de Little; cenário `monolith` no playground |
| [1 — Catalog](hands-on/1/index.md) | `catalog` sobe com Flyway V1/V2; endpoints corretos, inclusive `400`/`404` em `problem+json`; `smoke.js` passa nos limites | Documento OpenAPI em `/catalog/openapi` |
| [2 — Sob carga](hands-on/2/index.md) | Scripts no repositório; duas varreduras (pool 10 e 30) com joelho e capacidade; parágrafo "qual é o gargalo e qual a evidência" | Tabela da Lei de Little; relatório do teste de estresse |
| [3 — Réplicas e borda](hands-on/3/index.md) | 3 réplicas + Nginx; distribuição 3/3/3; varreduras com 1 e 3 réplicas com eficiência de escala | Experimento de falha (stop/pause); tabela de limite de taxa |
| [4 — Auth e gateway](hands-on/4/index.md) | `auth` + `gateway` no caminho; sessão curl com `201`, `200`, `401`, `403` e update de admin; teste de falsificação do `X-User-Id`; tabela de custo dos saltos | Capacidade de login |
| [5 — Cache](hands-on/5/index.md) | Redis + `EventCache`; `X-Cache` MISS → HIT; update invalida a entrada; Redis parado não derruba o `catalog`; três execuções e capacidade | Tabela da debandada (*stampede*); estatísticas do Redis |
| [6 — Dados em escala](hands-on/6/index.md) | `inventory` atrás do gateway; venda relâmpago com as 3 estratégias e auditoria (`naive` com venda dupla, as outras com 0); `EXPLAIN ANALYZE` antes e depois do índice | Réplica e ler-o-que-escreveu (*read-your-writes*); PgBouncer; failover e *split brain* |
| [7 — Assíncrono](hands-on/7/index.md) | Kafka no ar; `order` e outbox na mesma transação, com `POST /orders` idempotente; relay sem perder evento com o Kafka parado; um e-mail por pedido | Mensagem envenenada na fila de mensagens mortas (DLT, *dead-letter topic*); sala de espera com admissão por taxa |
| [8 — Observabilidade](hands-on/8/index.md) | Agente OTel em todos os serviços; métricas, traces e logs no Grafana; um trace de ponta a ponta `POST /orders` → `notification`; dashboard e SLO provisionados | Exercício do alerta de queima rápida (parar o `db`) |
| [9 — Resiliência](hands-on/9/index.md) | `payment`, `psp` e Toxiproxy; `POST /payments` idempotente; `pay` protegido; cascata sem proteção e efeito de cada padrão, em números | Game day com 3 experimentos ocultos e revisão sem culpados (*blameless*) |
| [10 — Kubernetes](hands-on/10/index.md) | Cluster kind e `kubectl apply -k`; `curl` via Traefik; probes, limites e desligamento gracioso; HPA sobe e desce, com o log CSV (*comma-separated values*) | Experimento de rolling update (readiness + `preStop`) |
| [11 — Entrega](hands-on/11/index.md) | CI com testes, orçamento de desempenho e imagem no GitHub Container Registry (GHCR); pull request (PR) com regressão bloqueado; Argo CD com autocorreção | Canary com Argo Rollouts; Trivy, lista de materiais de software (SBOM, *software bill of materials*) e atestação |
| [12 — Assistente de IA](hands-on/12/index.md) | Ollama, `assistant` e pgvector, com `uv.lock`; ingestão de ≥ 300 eventos com hit@5 e MRR (*mean reciprocal rank*, posto recíproco médio); chat com citações e injeção barrada (`422`); `get_order_status` só responde ao próprio usuário | Streaming; métricas `assistant_*` no Grafana; parte D (modelo maior ou Claude, pago) |
| [13 — IA na entrega](hands-on/13/index.md) | Scripts `.github/ai/`; `CONVENTIONS.md` com ≥ 5 regras; workflow de revisão com `permissions:` e um PR revisado com a tabela de custo; PR de injeção e `ai-eval`; conclusão manter, ajustar ou remover | **Pelo menos um de:** gerador de testes (score de mutação), agente de correção, release notes, veredito de canary. Além disso: canary ao vivo (5.4), um registro de decisão de arquitetura (ADR, *architecture decision record*) |
| [14 — Pagamentos](hands-on/14/index.md) | Cobrança no sandbox do Stripe (autorizada, repetida, recusada); assinatura do webhook (forjado `400`, repetido `duplicate`); resposta perdida e reconciliação | Três frases sobre Pix com Mercado Pago |

!!! question "Em aberto"

    - **Quiz de cada lab**: opcional por enquanto, porque a nota já tem os três quizzes próprios; se valer como entrega, passa para a coluna "todos".
    - **Lab 14**: exige uma conta no Stripe (o sandbox é grátis); pode ficar inteiro opcional, como um capítulo extra.
    - **Game day do lab 9**: repete o marco M7 do projeto, por isso está como opcional no lab.
