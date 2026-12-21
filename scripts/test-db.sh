#!/usr/bin/env bash
# Applique les migrations sur un PostgreSQL local jetable, puis lance les tests de sécurité.
# Utilise les variables PGHOST, PGPORT, PGUSER, PGPASSWORD habituelles.
set -euo pipefail
DB=${TEST_DB:-bellanova_test}
cd "$(dirname "$0")/.."
dropdb --if-exists "$DB"
psql -q -d postgres -c "drop role if exists anon; drop role if exists authenticated; drop role if exists service_role;"
createdb "$DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f supabase/tests/supabase_shim.sql
for f in supabase/migrations/*.sql supabase/seed.sql; do
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"
done
out=$(psql -q -d "$DB" -f supabase/tests/permissions_test.sql 2>&1 | sed 's/^psql:[^:]*:[0-9]*: //')
echo "$out" | grep -E 'OK :|ÉCHEC|ERROR|passés' || true
echo "$out" | grep -q 'Tous les tests sont passés.'
