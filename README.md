# DNS Manager

Gerenciador DNS para ambientes com **Unbound** e **bind9**, com painel web, API, automações e operações remotas via SSH.

## Visão geral

Este projeto é um monorepo com duas aplicações:

- `apps/api`: API Node.js/Express (TypeScript), responsável por autenticação, SSH remoto, backups, auditoria e automações.
- `apps/web`: Frontend React/Vite (TypeScript), responsável pela interface de operação.

Também há `docker-compose.yml` para execução integrada (API + Web) em servidor.

## Estrutura principal

- `apps/api/src/routes`: rotas da API (`auth`, `servers`, `dashboard`, `admin`)
- `apps/api/src/storage`: persistência local em JSON (dados, usuários, auditoria, backups)
- `apps/api/src/automation`: rotinas automáticas (ex.: backups)
- `apps/web/src/pages`: telas do sistema
- `apps/web/src/components`: componentes reutilizáveis

## Requisitos

- Node.js 22+
- npm 10+
- (Opcional) Docker e Docker Compose plugin

## Executar localmente (desenvolvimento)

Na raiz do projeto:

```bash
npm run dev:api
```

Em outro terminal:

```bash
npm run dev:web
```

Builds:

```bash
npm run build:api
npm run build:web
```

## Variáveis de ambiente

Use o `env.example` como base:

```bash
cp env.example .env
```

Campos principais:

- `JWT_SECRET`: segredo JWT (obrigatório em produção)
- `CORS_ORIGIN`: origem permitida no CORS (ex.: `https://seu-dominio.com`)

## Como subir para o Git

Se o repositório já existe no GitHub/GitLab:

```bash
git status
git add .
git commit -m "docs: adiciona guia do projeto e deploy"
git push origin <sua-branch>
```

Se ainda não está conectado a remoto:

```bash
git init
git add .
git commit -m "chore: inicializa projeto DNS Manager"
git branch -M main
git remote add origin <URL_DO_REPOSITORIO>
git push -u origin main
```

## Deploy em servidor (recomendado: Docker Compose)

### 1) Preparar servidor

- Instalar Docker Engine
- Instalar Docker Compose plugin
- Liberar portas necessárias (normalmente `80` e `8080`)

### 2) Clonar projeto

```bash
git clone <URL_DO_REPOSITORIO>
cd DNS-MANAGER
```

### 3) Configurar `.env`

```bash
cp env.example .env
```

Edite valores de produção, principalmente:

- `JWT_SECRET` com valor forte
- `CORS_ORIGIN` com seu domínio final

### 4) Subir stack

```bash
docker compose up -d --build
```

### 5) Verificar

```bash
docker compose ps
docker compose logs -f api
docker compose logs -f web
```

Por padrão:

- Web: `http://IP_DO_SERVIDOR` (porta 80)
- API: `http://IP_DO_SERVIDOR:8080`

## Deploy manual (alternativa sem Docker)

### API (Node + PM2)

```bash
cd apps/api
npm install
npm run build
pm2 start dist/index.js --name dns-manager-api
pm2 save
```

### Web (build estático + Nginx)

```bash
cd apps/web
npm install
npm run build
```

Publicar conteúdo de `apps/web/dist` no Nginx (root do site) e configurar proxy para API em `:8080`.

## Atualização em produção

Com Docker:

```bash
git pull
docker compose up -d --build
```

Sem Docker:

```bash
git pull
# rebuild API/Web e reiniciar processos
pm2 restart dns-manager-api
```

## Boas práticas de produção

- Não versionar `.env` com segredos
- Fazer backup periódico do diretório de dados da API (`DATA_DIR`/volume)
- Usar HTTPS com proxy reverso (Nginx/Traefik/Caddy)
- Restringir acesso SSH por IP e usar chaves quando possível

