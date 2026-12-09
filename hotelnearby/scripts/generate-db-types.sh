#!/usr/bin/env sh
set -eu
sh scripts/assert-nonproduction-link.sh
npx supabase gen types typescript --linked --schema public > lib/supabase/database.types.ts
