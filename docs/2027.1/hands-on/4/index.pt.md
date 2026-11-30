!!! abstract "Neste lab"

    - Construa o **`auth`**: usuários, senhas com BCrypt, login que devolve um **JSON Web Token (JWT) assinado com RS256**, uma assinatura Rivest–Shamir–Adleman (RSA) sobre SHA-256, e um endpoint público **JSON Web Key Set (JWKS)**.
    - Coloque o **Spring Cloud Gateway** atrás do edge: um único lugar para **roteamento**, **validação de token** e **autorização** (rotas abertas vs protegidas vs de administrador).
    - Propague a identidade do usuário para os serviços como headers confiáveis (`X-User-Id`).
    - **Meça** quanto custam o salto extra e a verificação do token e quantos logins por segundo o `auth` aguenta.

Até agora qualquer um podia criar ou apagar eventos no catálogo. O BoxOffice precisa saber **quem** está chamando (autenticação) e **o que essa pessoa pode fazer** (autorização) — e não deve pedir a cada serviço que resolva esse problema de novo. A resposta padrão é um gateway para a interface de programação de aplicações (API, *application programming interface*), um **API gateway**[^1]: a porta de entrada única, onde os tokens são validados uma vez e as requisições são roteadas para o serviço certo. Atrás dele, os serviços confiam na identidade que o gateway repassa.

Este lab implementa o [API gateway](../../classes/edge/api-gateway/index.md) da aula 4, o [mapa de serviços](../../classes/compute/services/index.md) da aula 5 e a [validação de token no gateway](../../classes/edge/identity/index.md#gateway-validation) da página de identidade.

!!! quote "A história até aqui"

    Capítulos 4 e 5 da [história da disciplina](../../planning.md#story). O [lab 3](../3/index.md) pôs três réplicas do `catalog` atrás do Nginx: um ganho grande para os detalhes de evento, pouco para a carga mista do lab 2, em que o gargalo é o PostgreSQL compartilhado. E a borda não sabe quem está chamando: o seu limite de 20 requisições por segundo por chave confia num cabeçalho que o próprio cliente escolhe. Às 10:00 os 2 milhões de fãs precisam provar quem são uma única vez (não para cada serviço) e nenhuma réplica pode guardar uma sessão de login que morre com ela ([aula 5](../../classes/compute/index.md#stateless-app-servers)). **Este lab** constrói o `auth` e um gateway atrás da borda — o token é verificado uma vez para todos os serviços e nenhuma réplica guarda sessão — e mede quanto custam o salto extra e a verificação do token, e quantos logins por segundo o `auth` aguenta.

## Antes de começar { #before-you-start }

| | |
|---|---|
| **Tempo** | 3–4 horas |
| **Você precisa de** | as ferramentas do lab 0; Docker com pelo menos **6 GB** — cinco máquinas virtuais Java (JVM, *Java virtual machine*) a partir de agora; portas **80** e **8080** livres |
| **Diretório** | todo comando roda na raiz do seu repositório `boxoffice/` |

``` { .bash .copy }
docker compose version        # Docker Compose v2.x (or newer)
java -version                 # 21 or newer
mvn -v                        # Apache Maven 3.9+
k6 version                    # k6 v1.0+
uv --version                  # uv (runs the Python helper scripts)
```

**Estado inicial** — o fim do lab 3:

``` { .tree title="boxoffice/ at the start of lab 4" }
boxoffice/
    compose.yaml               # db, catalog-1..3, edge
    infra/nginx/nginx.conf     # edge -> catalog replicas
    load/  hello.js smoke.js load.js stress.js ratelimit.js
    results/ ...
    scripts/ ...
    services/catalog/          # with InstanceHeaderFilter
```

!!! tip "Recupere o atraso"

    Pulou ou quebrou o lab 3? Baixe [boxoffice-after-lab-3.zip](../3/boxoffice-after-lab-3.zip), descompacte e `cd boxoffice`. Este lab **adiciona** dois serviços (`services/auth`, `services/gateway`) e dois scripts do k6, e **substitui** o `compose.yaml` e o `infra/nginx/nginx.conf`; todo arquivo aparece completo nas próximas páginas e está em [`code/`](code/compose.yaml).

## Slides

<div class="slides-embed">
  <iframe src="slides/gateway.html" title="Slides: hands-on 4 — gateway e identidade" loading="lazy" allowfullscreen></iframe>
</div>

Clique nos slides e use ← → para navegar; **F** abre em tela cheia e **P** abre a visão do apresentador, com as notas.
[:material-presentation: Abrir os slides em uma nova aba](slides/gateway.html){:target="_blank"}

!!! info "Conexão com a teoria"

    - Aula 4, [API gateway](../../classes/edge/api-gateway/index.md): roteamento, autenticação na borda, rate limiting, backend for frontend (BFF).
    - Aula 4, [Identidade](../../classes/edge/identity/index.md): OAuth 2.1/OpenID Connect (OIDC), JWT, sessões; [Zero trust](../../classes/network-security/zero-trust/index.md): por que "confiar nos headers do gateway" só é aceitável dentro de uma rede protegida.
    - Catálogo de componentes: [API Gateway](../../reference/components/edge/index.md#apigw), [Auth Service](../../reference/components/compute/index.md#auth).

## O que você vai construir { #what-you-will-build }

``` diagram-sim
sequenceDiagram
    autonumber
    actor Fan as Fã
    participant E as edge :80
    participant G as gateway :8080
    participant A as auth :8081
    participant C as catalog-1..3 :8082
    Fan->>E: POST /auth/login {email, password}
    E->>G: encaminha
    G->>A: rota /auth/** (aberta)
    A->>A: confere o BCrypt, assina o JWT com a chave privada
    A-->>Fan: 200 {accessToken: "eyJ..."}
    Fan->>E: POST /catalog/events + Authorization: Bearer eyJ...
    E->>G: encaminha
    G->>A: GET /auth/.well-known/jwks.json (só na primeira vez, depois em cache)
    G->>G: verifica assinatura, exp, iss, aud — scope "admin"?
    G->>C: rota lb://catalog + X-User-Id, X-User-Scope
    C-->>Fan: 201 Created
```

Os tokens são JWTs[^2]: notação de objetos JavaScript (JSON, *JavaScript Object Notation*) assinada que qualquer um com a chave pública consegue verificar sem chamar o `auth`.

| Rota | Quem pode chamar | Imposto por |
|---|---|---|
| `POST /auth/register`, `POST /auth/login`, `GET /auth/.well-known/jwks.json` | qualquer um | gateway: `permitAll` |
| `GET /catalog/**` | qualquer um | gateway: `permitAll` |
| `POST`/`PUT`/`DELETE /catalog/**` | tokens com scope `admin` | gateway: `hasAuthority("SCOPE_admin")` |
| `GET /auth/me` e **toda outra rota** (inclusive as futuras) | qualquer token válido | gateway: `anyExchange().authenticated()` |

A topologia depois deste lab: **edge** (Nginx: terminação da segurança da camada de transporte (TLS, *Transport Layer Security*) em produção, rate limiting, balanceamento de carga entre réplicas do gateway) → **gateway** (identidade, roteamento, balanceamento de carga entre instâncias dos serviços) → **serviços**.

``` diagram
flowchart LR
    F(["fãs · k6"]) -->|":80"| E["edge · Nginx<br/>rate limit, /actuator → 404"]
    E -->|"balanceia os gateways"| G["gateway :8080<br/>JWT, regras, rotas"]
    G -->|"/auth/**"| A["auth :8081"]
    G -->|"lb://catalog"| C1["catalog-1 :8082"]
    G -->|"lb://catalog"| C2["catalog-2 :8082"]
    G -->|"lb://catalog"| C3["catalog-3 :8082"]
    A --> DB[("db<br/>schemas auth, catalog")]
    C1 --> DB
    C2 --> DB
    C3 --> DB
```

## Passos { #steps }

<div class="grid cards" markdown>

-   :material-account-key:{ .lg .middle } **[1. O serviço `auth`](auth/index.md)**

    ---

    Tabela de usuários, BCrypt, login, assinatura de JWT com um par de chaves RSA, o documento JWKS.

-   :material-gate:{ .lg .middle } **[2. O gateway](gateway/index.md)**

    ---

    Rotas do Spring Cloud Gateway, balanceamento de carga no cliente entre `catalog-1..3`, validação de JWT, headers de identidade, o novo edge e o Compose.

</div>

## 3. Teste de ponta a ponta { #3-try-it-end-to-end }

Com os dois passos feitos, reconstrua e suba tudo:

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

Agora como administrador (criado na inicialização a partir de `ADMIN_EMAIL`/`ADMIN_PASSWORD`):

``` { .bash .copy }
ADMIN=$(curl -s -X POST localhost/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"admin@boxoffice.dev","password":"boxoffice-admin"}' | jq -r .accessToken)

curl -s -X PUT localhost/catalog/events/2 -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' \
  -d '{"title":"Match #2 (rescheduled)","category":"SPORTS","venueId":15,"startsAt":"2027-03-02T21:00:00-03:00","priceFrom":100}' | jq .title

# look inside the token: header and claims are only Base64URL, NOT encrypted
echo "$ADMIN" | jq -R 'split(".")[1] | gsub("-";"+") | gsub("_";"/") | @base64d | fromjson'
```

??? question "Pense primeiro: um cliente envia ele mesmo `X-User-Id: <o id do admin>`. O que acontece?"

    Nada de útil para o atacante: o `UserHeadersFilter` do gateway **remove** qualquer header `X-User-*` vindo de fora antes de definir os seus a partir do token validado. Sem essa linha, qualquer cliente poderia se passar por qualquer usuário, porque os serviços confiam cegamente nesses headers. Essa confiança só é aceitável porque os serviços não são alcançáveis a não ser pelo gateway — redes zero trust (aula 12) vão além e autenticam cada salto (mTLS, ou revalidando o JWT em cada serviço).

Teste também os outros casos de falha: um token expirado (`JWT_TTL=PT30S docker compose up -d auth`, faça login de novo, espere dois minutos — o gateway tolera 60 s de diferença de relógio além do `exp` — e depois `docker compose up -d auth` para voltar a uma hora), um token com um caractere alterado (a verificação da assinatura falha) e reiniciar o `auth` (um novo par de chaves: um token antigo ainda passa até o gateway ver o primeiro token com o `kid` novo e baixar o JWKS de novo; a partir daí todo token antigo é rejeitado — veja o aviso no [passo 1](auth/index.md)).

<div class="csim" data-sim="front-door" data-script="curl"></div>

!!! tip "Experimente"
    O simulador roda esta página sem Docker: a mesma pilha, os mesmos comandos e o salto que respondeu cada um. **Teste de ponta a ponta** repete a sessão de curl: 201, 200, 200, 401, 403, depois a atualização do admin e três leituras anônimas espalhadas por `catalog-1..3`, com um download do JWKS para todas elas, porque a validação é local. **Casos de falha** repete o parágrafo acima: o `X-User-Id` forjado é trocado pelo da Ana, um payload editado recebe `401` mesmo numa rota aberta, o token antigo do admin ainda passa logo depois que o `auth` é recriado e falha quando o gateway baixa o novo JWKS; um token de 30 segundos é aceito até 60 s depois do `exp`. **Borda e réplicas**: `/actuator` é um 404 do Nginx mas um 200 na porta 8080, uma réplica parada custa um GET repetido até a próxima sondagem e, de 50 requisições mandadas de uma vez com uma `X-Api-Key`, 41 passam e 9 recebem 429 da borda (o limite do lab 3, ainda neste `nginx.conf`).

## Meça: o preço de uma porta de entrada { #measure-it }

Cada salto e cada verificação custam algo. Envie a mesma requisição, `GET /catalog/events/{id}`, na mesma taxa por quatro caminhos — direto numa réplica do catalog, na porta do gateway, pelo edge e pelo edge com um token que o gateway valida — para que cada diferença isole um custo; depois meça a vazão do próprio `auth`.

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

Registre em `results/lab4.md`:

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

Como ler:

- Cada cenário leva o nome do seu caminho no resumo do k6 (`http_req_duration{scenario:service}` …). Cada caminho acrescenta uma peça ao anterior, então as diferenças são os custos: o **salto pelo gateway** e o **salto pelo edge** acrescentam, cada um, de uma fração de milissegundo a alguns milissegundos no p50 (um salto de rede extra e um proxy). Verificar a assinatura com RS256 custa microssegundos de unidade central de processamento (CPU, *central processing unit*): a validação do JWT é barata **porque é local** — o gateway buscou a chave pública uma vez e nunca chama o `auth` a cada requisição —, então `jwt` e `open` ficam dentro do ruído um do outro. A rota do catálogo é aberta, mas uma requisição que *traz* um token ainda tem o token validado: um adulterado recebe `401` ali também.
- **O login é caro de propósito.** O BCrypt com custo 10 queima dezenas de milissegundos de CPU por tentativa, então o `auth` com 1 CPU chega no máximo a **dez a vinte logins por segundo** (numa execução deste lab, 10 logins/s mantiveram o p99 abaixo de 200 ms com o `auth` a ~80% de CPU e 20 logins/s o sobrecarregaram). Passado o teto, a degradação não é suave: os logins dividem a CPU, todos ficam lentos e, quando passam do `response-timeout` de 5 s do gateway, falham com `504` — a maioria deles, a 20 logins/s. É exatamente isso que torna lento adivinhar senhas — e por isso os clientes precisam **reutilizar tokens** em vez de fazer login a cada requisição e o `/auth/login` merece um rate limit próprio na borda. Numa venda relâmpago, os logins devem acontecer *antes* das 10:00.

Veja a corrida de logins antes de provocá-la: em `boxoffice-gateway`, 200 req/s com 5% de logins triplicam por 30 s quando todo mundo faz login antes da venda. Com uma réplica do `auth`, os logins esperam até o timeout de 5 s e cerca de 3,8% de todas as requisições falham; aumente as réplicas do `auth` até a utilização ficar abaixo de cerca de 0,7 durante a corrida (4 réplicas: nada falha). As leituras do catálogo nem percebem, porque o gateway valida os tokens sozinho.

<div class="sdp" data-scenario="boxoffice-gateway" data-mode="compact" data-height="440"></div>

!!! note "Se os seus números forem diferentes"

    Num notebook, o gateway (1 CPU) divide a máquina com outras cinco JVMs e o PostgreSQL, então o salto pode custar mais do que em produção — numa execução deste lab em uma máquina ocupada, o p50 chegou a centenas de milissegundos a 150 req/s. Compare custos **relativos** na mesma máquina e na mesma execução: serviço vs direto no gateway vs pelo edge vs com JWT. O k6 roda num contêiner para que todo caminho comece dentro da mesma rede; no Docker Desktop, o k6 no host somaria o encaminhamento de portas da máquina virtual (VM, *virtual machine*) a cada caminho. Logo depois de um build a cauda ainda paga a compilação no momento da execução (JIT, *just-in-time*) mesmo após o aquecimento: se os limites de p99 falharem, rode a medição mais uma vez e registre a segunda execução. Para logins, o teto escala com a CPU: um núcleo dá cerca de 10–20 verificações BCrypt por segundo.

## Solução de problemas { #troubleshooting }

| Sintoma | Causa | Correção |
|---|---|---|
| `503` em `/catalog/**` por alguns segundos depois que o gateway sobe; log `No servers available for service: catalog` | os health checks do load balancer ainda não rodaram | espere ~10 s; se persistir, confira `docker compose ps` (réplicas do catalog saudáveis?) e se o pom do gateway tem `spring-boot-starter-webclient` |
| `401` em toda rota protegida | sem header `Authorization: Bearer …`, token expirado, ou o `auth` reiniciou (chave nova) | faça login de novo: `export TOKEN=$(curl -s -X POST localhost/auth/login -H 'Content-Type: application/json' -d '{"email":"ana@example.com","password":"secret-123"}' \| jq -r .accessToken)` |
| `403` como admin | você usou o token do usuário, ou o admin não foi criado | `docker compose logs auth \| grep administrator`; faça login com `admin@boxoffice.dev` / `boxoffice-admin` |
| `409 e-mail already registered` | você rodou o comando de cadastro duas vezes | tudo bem: só faça login |
| `Bind for 0.0.0.0:8080 failed` | outro programa usa a 8080 | mude só o lado do host: `"18080:8080"` |
| o gateway registra `Unable to resolve the Configuration with the provided Issuer` ou erros de JWKS | `AUTH_JWKS_URI`/`JWT_ISSUER` diferem entre `auth` e `gateway` | use o `compose.yaml` deste lab sem alterações |
| contêineres reiniciam ou são mortos (`exit 137`) | o Docker está sem memória | dê ≥ 6 GB ao Docker (Docker Desktop → Settings → Resources) |

!!! success "Boas práticas neste lab"

    - **Valide toda claim do token, em um só lugar** — assinatura contra o JWKS do `auth`, mais `exp`, `iss` e `aud`, no `SecurityConfig.java`; veja [Identidade — validando tokens no gateway](../../classes/edge/identity/index.md#gateway-validation).
    - **Negue por padrão** — `.anyExchange().authenticated()` no `SecurityConfig.java` protege toda rota que ninguém listou ainda, inclusive as futuras; veja [API gateway](../../classes/edge/api-gateway/index.md).
    - **Nunca confie em headers de identidade vindos do cliente** — o `UserHeadersFilter.java` remove `X-User-*` antes de defini-los a partir do token; veja [Zero Trust](../../classes/network-security/zero-trust/index.md).
    - **Ponha um timeout em cada salto e só repita requisições idempotentes** — `connect-timeout: 1000`, `response-timeout: 5s` e um único retry de `GET` no `application.yaml` do gateway; veja [Confiabilidade — retry com backoff e jitter](../../classes/reliability/patterns/index.md#retry-with-backoff-and-jitter).
    - **Faça o hash das senhas com uma função lenta e com salt** — BCrypt com custo 10 no `AuthService.java`, medido em 10–20 logins/s por núcleo e é por isso que os clientes reutilizam tokens; veja [Servidores de aplicação stateless](../../classes/compute/index.md#stateless-app-servers).

## Limpeza { #clean-up }

``` { .bash .copy }
docker compose down          # keeps the database (users and events)
# docker compose down -v     # resets everything: users are created again from scratch
```

Guarde tudo: o lab 5 adiciona o Redis a esta stack.

## Entrega { #deliverable }

- [ ] `services/auth` e `services/gateway` rodando; o novo `infra/nginx/nginx.conf` manda tudo para o gateway.
- [ ] A sessão de curl acima reproduzida: `201`, `200`, `401`, `403` e uma atualização como admin que funciona.
- [ ] O teste de falsificação: enviar `X-User-Id` você mesmo não tem efeito (mostre a evidência).
- [ ] `results/lab4.md` com a tabela de saltos, a capacidade de login e as duas respostas.
- [ ] Repositório com a tag `lab4`; [quiz](quiz.md) respondido.

## Estado final { #end-state }

``` { .tree title="changed in lab 4" }
boxoffice/
    compose.yaml               # replaced: + auth (8081), + gateway (8080); edge -> gateway
    infra/nginx/nginx.conf     # replaced: everything goes to the gateway, /actuator hidden
    load/gateway.js  load/login.js           # new
    services/auth/             # new: users, BCrypt, RS256 JWT, JWKS
    services/gateway/          # new: routes, lb://catalog, JWT validation, identity headers
    results/lab4.md  results/lab4/
```

## O que quebra em seguida { #what-breaks-next }

A porta de entrada é barata — o salto do gateway e a verificação do token somam de uma fração de milissegundo a poucos milissegundos, porque a validação é local —, mas o login não é: o BCrypt limita o `auth` a dez a vinte por segundo por núcleo, então os fãs precisam fazer login antes das 10:00 e reutilizar os seus tokens. As réplicas agora são stateless, o que significa que toda leitura e toda escrita caem no PostgreSQL, o recurso que o lab 3 já encontrou cheio na carga mista (`db` a ~670% de CPU). As páginas de evento são lidas cerca de 100× mais do que mudam, então boa parte desse trabalho responde de novo à mesma pergunta. O [Lab 5 — Caching](../5/index.md) põe o Redis na frente do banco, a resposta da [aula 7 — Cache](../../classes/caching/index.md); os holds, que nunca podem vir de uma cópia, esperam pela [aula 6 — Bancos de Dados](../../classes/databases/index.md) e pelo lab 6.

[^1]: Referência do Spring Cloud Gateway, [Server WebFlux](https://docs.spring.io/spring-cloud-gateway/reference/spring-cloud-gateway-server-webflux.html){target="_blank"}; referência do Spring Security, [OAuth 2.0 Resource Server — JWT](https://docs.spring.io/spring-security/reference/reactive/oauth2/resource-server/jwt.html){target="_blank"}.
[^2]: IETF, [RFC 7519 — JSON Web Token](https://www.rfc-editor.org/rfc/rfc7519){target="_blank"} e [RFC 7517 — JSON Web Key](https://www.rfc-editor.org/rfc/rfc7517){target="_blank"}.
