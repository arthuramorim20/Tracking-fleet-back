# Fleet Tracking — Backend

Sistema de rastreamento de frota em tempo real: veículos enviam pings de GPS, o backend processa via RabbitMQ e transmite atualizações ao vivo por WebSocket para o dashboard (projeto independente `fleet-tracking-front`).

Este projeto é **independente** — seu próprio git, `package.json`, `node_modules`, lockfile e infra (`docker-compose.yml`, abaixo). Frontend: veja `../fleet-tracking-front/` (projeto separado, próprio repo).

## Arquitetura e por que existe um RabbitMQ aqui

![Fluxo de arquitetura](docs/architecture-flow.png)

**Por que RabbitMQ entre a ingestão e a persistência?** `POST /pings` nunca escreve no Postgres diretamente — ele só publica na fila e responde na hora. Isso desacopla picos de alta frequência de GPS (vários veículos enviando a cada poucos segundos) da gravação no banco: se o worker ou o Postgres ficarem momentaneamente lentos ou indisponíveis, as mensagens ficam em fila com segurança (RabbitMQ durável) em vez de travar a API ou perder dados. API e worker são processos Node independentes, cada um iniciado com seu próprio script `pnpm`, deixando o desacoplamento visível e não apenas teórico.

**Por que existe um segundo exchange (`realtime.events`)?** O socket.io roda no processo da API (é lá que os navegadores se conectam), mas é o worker que descobre as novas posições e transições de geofence. Sem introduzir Redis só para compartilhar estado entre processos, reaproveitamos a conexão RabbitMQ que já existe: o worker publica um evento pequeno em `realtime.events`, e a API consome essa fila e re-emite via socket.io. Esse é o único motivo de o worker "emitir" eventos de tempo real sem hospedar seu próprio servidor socket.io.

## Stack

- Node.js + TypeScript + Express 5 + Prisma + PostgreSQL, RabbitMQ via `amqplib`, tempo real via `socket.io`, auth com `jsonwebtoken` + `bcryptjs`, validação com `zod`, geoespacial com `@turf/turf`.
- Camadas: `routes/` (montagem fina) → `controllers/` (parse + resposta) → `services/` (regra de negócio) → Prisma. Middleware único de erro centralizado (`src/middleware/errorHandler.ts`). TypeScript em modo strict.

## Portas

| Serviço                  | Porta no host |
|---------------------------|---------------|
| PostgreSQL                | 5441          |
| RabbitMQ (AMQP)            | 5681          |
| RabbitMQ (management UI)   | 15681         |
| API backend                | 4001          |
| Worker                     | (sem porta HTTP própria) |

Essas portas fogem do padrão (5432/5672/15672) de propósito, para não colidir com outros projetos rodando localmente.

## Setup

Pré-requisitos: Node 24+, pnpm 10+. Localmente esta máquina usa **Podman** (com `podman compose`, compatível com a sintaxe do `docker-compose.yml`). Se você tiver Docker instalado, os mesmos comandos funcionam trocando `podman` por `docker`.

```bash
# 1. Instalar dependências
pnpm install

# 2. Subir Postgres e RabbitMQ
pnpm docker:up
# (com Docker instalado: docker compose up -d)

# 3. Variáveis de ambiente
cp .env.example .env

# 4. Rodar migrations e seed
pnpm prisma:migrate
pnpm seed
```

## Executando

Cada processo roda separado, em terminais diferentes:

```bash
pnpm dev        # API (porta 4001)
pnpm worker     # Worker (consumidor RabbitMQ)
pnpm simulate   # Simulador de GPS (requer API + worker rodando)
```

O simulador (`scripts/simulate.ts`) move os 5 veículos seedados ao longo de rotas (GeoJSON LineString) usando `turf.along`/`turf.length`, enviando um POST de ping a cada ~3 segundos — o suficiente para ver os veículos andando no mapa e disparar eventos de geofence (as rotas cruzam o depósito e a zona restrita seedados).

## Credenciais de demonstração

```
E-mail: admin@fleet.local
Senha:  admin123
```

(Perfil ADMIN, criado por `prisma/seed.ts`. Valores configuráveis via `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` no `.env`.)

## Estrutura

```
fleet-tracking-back/
├── docker-compose.yml      # Postgres + RabbitMQ (sintaxe vanilla, Docker ou Podman)
├── prisma/                 # schema, migrations, seed.ts
├── scripts/simulate.ts     # simulador de GPS
└── src/
    ├── routes/             # montagem das rotas Express
    ├── controllers/        # parse de request + resposta
    ├── services/           # regra de negócio (fleetService, geofenceService, ...)
    ├── middleware/         # auth (JWT) + error handler centralizado
    ├── lib/                 # prisma client, rabbitmq, socket.io, jwt, env
    ├── index.ts            # entrypoint da API
    └── worker.ts           # entrypoint do worker (consumidor RabbitMQ)
```

## Frontend

O dashboard (Next.js + shadcn/ui + react-leaflet) é um projeto independente em `../fleet-tracking-front/` — veja o README dele para setup. Ele consome esta API em `http://localhost:4001` e conecta ao socket.io na mesma porta.
