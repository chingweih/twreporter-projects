# graphics-cms

## Development

### Prerequisites

- Node 22 (see [nvmrc](../../.nvmrc), run `nvm use` to setup)
- PNPM 10 (see [packageManager](../../package.json), run `corepack enable` to setup)
- Create `.env` file locally, see [env.ts](./env.ts) for latest definition.
- Database: PostgreSQL 18

### Setup

```bash
# Start local database using the workspace Compose file
docker compose -f ../../docker-compose.yaml up

# Install dependencies
pnpm i

# Migrate your local database
pnpm db:migrate

# Start development server
pnpm dev
```

## Deployment

The Cloud Build configuration is at `ddd/cloudbuild.yaml` relative to the repository root.

### Storage

The CMS uploads published graph and illustration files to the bucket named in `STORAGE_BUCKET`. Set `STORAGE_BASE_URL` to the public URL that serves the bucket. The base URL may contain a path prefix.

Cloud Build sets `STORAGE_BUCKET` to `dev-graphics-storage.twreporter.org` and `STORAGE_BASE_URL` to `https://dev-graphics-storage.twreporter.org` on Cloud Run. Override `_STORAGE_BUCKET` and `_STORAGE_BASE_URL` on triggers for other environments.

Before deploying, grant the Cloud Run service account [Storage Object User](https://docs.cloud.google.com/storage/docs/access-control/iam-roles) (`roles/storage.objectUser`) on the bucket. The SDK uses Application Default Credentials.

The SDK writes object names relative to the bucket root. If the old mount used a subdirectory, check the existing object names before switching.

After deploying, publish a file and confirm it loads at `STORAGE_BASE_URL`. Then remove the old Cloud Storage volume mount and `STORAGE_PATH` from the Cloud Run service. New uploads have a 60-second cache lifetime. To apply it to existing objects, update their `Cache-Control` metadata in Cloud Storage.

For local development without a bucket, `STORAGE_PATH` defaults to `./storage`. Keystone serves published files at `http://localhost:3000/storage` with the same cache lifetime. To use GCS locally, set both `STORAGE_BUCKET` and `STORAGE_BASE_URL`.
