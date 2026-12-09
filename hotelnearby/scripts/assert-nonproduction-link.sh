#!/usr/bin/env sh
set -eu

: "${SUPABASE_PROJECT_REF:?Set SUPABASE_PROJECT_REF to the linked non-production project ref.}"
: "${SUPABASE_PRODUCTION_PROJECT_REF:?Set SUPABASE_PRODUCTION_PROJECT_REF so production can be excluded.}"

if [ "$SUPABASE_PROJECT_REF" = "$SUPABASE_PRODUCTION_PROJECT_REF" ]; then
  echo "Refusing to modify or generate against the production Supabase project." >&2
  exit 1
fi

linked_ref_file="supabase/.temp/project-ref"
if [ ! -f "$linked_ref_file" ]; then
  echo "No linked Supabase project found at $linked_ref_file. Run 'npx supabase link --project-ref <non-production-ref>' first." >&2
  exit 1
fi
linked_ref=$(tr -d '\r\n' < "$linked_ref_file")
if [ "$linked_ref" != "$SUPABASE_PROJECT_REF" ]; then
  echo "Linked Supabase ref ($linked_ref) does not match SUPABASE_PROJECT_REF ($SUPABASE_PROJECT_REF)." >&2
  exit 1
fi
if [ "$linked_ref" = "$SUPABASE_PRODUCTION_PROJECT_REF" ]; then
  echo "Refusing to operate on the linked production Supabase project." >&2
  exit 1
fi
