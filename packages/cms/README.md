# graphics-cms

## Development

### Prerequisites

- Node 22 (see [nvmrc](../../.nvmrc), run `nvm use` to setup)
- PNPM 10 (see [packageManager](../../package.json), run `corepack enable` to setup)
- Database: PostgreSQL 18

### Setup

```bash
# Start local database
docker compose up

# Install dependencies
pnpm i

# Migrate your
pnpm db:migrate

# Create `.env` file locally, reference env.ts for lateset definition.

# Start development server
pnpm dev
```
