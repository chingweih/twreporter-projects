#!/usr/bin/env sh
set -eu

pnpm db:migrate
exec pnpm start
