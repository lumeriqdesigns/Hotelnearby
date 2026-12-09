#!/usr/bin/env sh
set -eu

node scripts/assert-production-db-target.mjs
expected='APPLY HOTELNEARBY PRODUCTION MIGRATIONS'
printf '\nWARNING: this applies pending migrations to the LIVE production database.\n'
printf 'Type exactly "%s" to continue: ' "$expected"
read confirmation
if [ "$confirmation" != "$expected" ]; then
  echo 'Confirmation did not match; no migration was run.' >&2
  exit 1
fi
npx supabase db push --linked
