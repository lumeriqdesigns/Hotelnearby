#!/usr/bin/env sh
set -eu
sh scripts/assert-nonproduction-link.sh
npx supabase db push --linked
