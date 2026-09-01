# graphics-cms

## Development

### Prerequisites

- Node 22 (see [nvmrc](../../.nvmrc), run `nvm use` to setup)
- PNPM 10 (see [packageManager](../../package.json), run `corepack enable` to setup)
- Create `.env` file locally, see [env.ts](./env.ts) for latest definition.
- Database: PostgreSQL 18

### Setup

```bash
# Start local database
docker compose up

# Install dependencies
pnpm i

# Migrate your local database
pnpm db:migrate

# Start development server
pnpm dev
```

## Deployment

### Storage

When a graph is published, static artifacts are written in `$STORAGE_PATH/stories/{story-slug}/graphs/{graph-id}`.

`STORAGE_PATH` defaults to `./storage`. Keystone serves that directory from `/storage/`, and `STORAGE_BASE_URL` defaults to `http://localhost:3000/storage`.

In production, mount the bucket at `STORAGE_PATH` and set `STORAGE_BASE_URL` to its public URL. The base URL may contain a path prefix.
