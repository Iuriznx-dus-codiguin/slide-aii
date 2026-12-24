#!/usr/bin/env bash
# Aplica todas as migrações num banco descartável e roda os fluxos de cobrança.
# Precisa de um Postgres 15+ LOCAL (nunca aponte para produção: o banco
# "slideai_billing_test" é apagado e recriado). Usa PGHOST, PGPORT e PGUSER.
#
#   PGHOST=localhost PGUSER=postgres scripts/billing-db-test/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=slideai_billing_test
psql -q -d postgres -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB"
export PGOPTIONS="-c client_min_messages=error -c timezone=UTC"
psql -q -v ON_ERROR_STOP=1 -d $DB -f scripts/billing-db-test/setup.sql >/dev/null
# A migração da hospedagem existe só em drizzle/ e vem antes da tabela de planos.
for f in $(ls supabase/migrations/*.sql | awk '{ if ($0 ~ /20261224000100/) print "drizzle/migrations/0020_presentation_hosting_retention.sql"; print }'); do
  case "$f" in
    # Dá um papel a contas que só existem em produção: segue sem elas.
    *20260517133059*) psql -q -d $DB -f "$f" >/dev/null 2>&1 || true ;;
    *) psql -q -1 -v ON_ERROR_STOP=1 -d $DB -f "$f" >/dev/null ;;
  esac
done
psql -q -v ON_ERROR_STOP=1 -d $DB -f scripts/billing-db-test/flows.sql | grep '^\(ok\|TODOS\)'
