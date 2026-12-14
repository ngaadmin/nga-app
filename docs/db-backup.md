# Production database backup

The `Nightly production database backup` workflow dumps the production Supabase Postgres database, restores that dump into a throwaway Postgres 17, checks row counts, encrypts the dump, and uploads only the ciphertext.

This repository is public. Anyone can download the artifact. The passphrase is what keeps the backup private. The Actions log records pass or fail for each compared table and the number of tables compared. It does not record row counts, row contents, or the connection string.

## Schedule

- Every day at 16:00 UTC. That is 02:00 in Australia/Brisbane. Brisbane stays on AEST (UTC+10) all year.
- Manual run: Actions, then **Nightly production database backup**, then **Run workflow**.
- A push to `cursor/nightly-db-backup` also runs it, so the job can be rehearsed before the file is on `main`.

GitHub runs the schedule from the default branch. Until this workflow is on `main`, use a manual run or a push to `cursor/nightly-db-backup`.

One run at a time. A second run waits until the first finishes.

## Secrets

Both are repository Actions secrets. The workflow file does not contain placeholder values.

| Secret | What to store |
| --- | --- |
| `SUPABASE_DB_URL` | Session pooler URI from the Supabase Connect dialog, port **5432**, user `postgres.<project-ref>`. Copy the host from that dialog. GitHub-hosted runners have no IPv6 route, and the direct `db.<project>.supabase.co` host is often IPv6-only, so the job cannot reach it. The pooler cluster index is not implied by the region. Port 6543 is transaction mode and cannot run `pg_dump`. |
| `BACKUP_PASSPHRASE` | Passphrase for the AES-256 file. Use a long random value from a password manager. Keep it out of git, tickets, and shell history. |

If either secret is missing, the job stops before it connects.

## What is in the backup

`pg_dump -Fc` of the whole application database, schema and data:

- `public` and `private` — application tables and functions
- `auth` — Supabase Auth, including `auth.users`
- `storage` — bucket and object metadata. Object bytes live in Supabase Storage and are not in this dump.
- `extensions` — `citext`, `pgcrypto`, and `uuid-ossp`
- `supabase_migrations` — migration history
- any later schema that is not in the exclusion list below

The archive keeps owners and grants. The restore test passes `--no-owner` because the throwaway server is stock Postgres, not Supabase.

Production statements are read-only. The session pooler ignores startup parameters, so each `psql` session runs `SET default_transaction_read_only = on` and `BEGIN READ ONLY` after it connects. `pg_dump` uses its own connection and starts a `REPEATABLE READ, READ ONLY` transaction; it only takes read locks and copies rows. Counts use that same snapshot so they match the dump.

## What is left out

These schemas are skipped. On hosted Supabase the `postgres` role is not a superuser, and `pg_dump` fails on them or they are platform internals.

| Schema | Why it is excluded |
| --- | --- |
| `vault` | `supabase_vault` secrets. The hosted role cannot dump them, and current Postgres rejects restoring those rows. |
| `graphql`, `graphql_public` | Platform GraphQL. A new project recreates them. |
| `realtime` | Owned by the Realtime service. Dumps hit permission denied on its tables. |
| `pgbouncer` | Pooler internals. |
| `pgsodium`, `pgsodium_masks`, `_realtime`, `supabase_functions`, `net`, `cron`, `_analytics`, `_supavisor`, `pgmq`, `dbdev`, `pgtle`, `repack`, `tiger`, `tiger_data`, `topology`, `timescaledb_*`, `_timescaledb_*` | Skipped if they appear later. They are extension or platform internals. Hosted dumps fail, and several of them can hold operational secrets. |

| Extension | Why it is excluded |
| --- | --- |
| `supabase_vault` | Lives in `vault`. Stock Postgres 17 cannot create it. |
| `pg_stat_statements` | Monitoring data. The throwaway `postgres:17` image does not preload it, so `CREATE EXTENSION` would fail the restore proof. |

Event triggers are omitted because this is a schema-scoped dump. Hosted event triggers belong to `supabase_admin`. A new Supabase project recreates them. Publications and subscriptions are omitted; `supabase_realtime` is platform-managed.

### Roles

`pg_dumpall --roles-only` is not run. It reads `pg_authid`. The hosted `postgres` role is not a superuser, so that read is permission denied. Password hashes are not in the backup.

The restore test creates a `NOLOGIN` stub for every non-system role except `postgres`. Stubs have no password and are not superuser. The production role list today is:

`anon`, `authenticated`, `authenticator`, `dashboard_user`, `pgbouncer`, `service_role`, `supabase_admin`, `supabase_auth_admin`, `supabase_etl_admin`, `supabase_privileged_role`, `supabase_read_only_user`, `supabase_realtime_admin`, `supabase_replication_admin`, `supabase_storage_admin`.

## What the job checks

After `pg_restore --no-owner --exit-on-error`, the job compares `count(*)` for every ordinary or partitioned table in `public`, plus `auth.users`. Views such as `public.usage_events_report` are not counted. `storage` and `supabase_migrations` have to restore without error; their counts are not part of the proof.

The job fails on a restore error or any count mismatch. It uploads an artifact only after that proof. The plaintext dump is deleted before the upload step. The artifact is one `.gpg` file, kept for 30 days. The name is `nga-prod-db-YYYY-MM-DD`.

## Download

1. Open the workflow run.
2. Download the artifact `nga-prod-db-YYYY-MM-DD`.
3. Unzip it if the browser saved a zip. Inside is one file: `nga-prod-YYYYMMDDTHHMMSSZ.dump.gpg`.

```bash
gh run download RUN_ID --name nga-prod-db-YYYY-MM-DD --repo ngaadmin/nga-app
```

## Decrypt

`gpg -d` prompts for `BACKUP_PASSPHRASE`. Leave the passphrase off the command line so it does not land in shell history.

```bash
gpg -d --output nga-prod.dump nga-prod-YYYYMMDDTHHMMSSZ.dump.gpg
```

The output is a PostgreSQL custom-format archive (`pg_restore`, not `psql`). It contains parent and child account records. Keep the decrypted file off shared disks and delete it when the restore is done.

For a prompt-free decrypt, put the passphrase in a mode-600 file:

```bash
gpg --batch --pinentry-mode loopback --passphrase-file ./passphrase \
  --decrypt --output nga-prod.dump nga-prod-YYYYMMDDTHHMMSSZ.dump.gpg
shred -u ./passphrase
```

The backup was encrypted with `gpg --symmetric --cipher-algo AES256 --batch --pinentry-mode loopback`. `gpg -d` reads the cipher and the key settings from the file.

## Restore into empty Postgres 17

This is the path the nightly job rehearses. Use a new server. Point these commands at that server.

```bash
docker run -d --name nga-restore \
  -e POSTGRES_PASSWORD=local-only \
  -e POSTGRES_DB=postgres \
  -p 5432:5432 \
  postgres:17
```

Create the stub roles, then the database, then restore:

```bash
psql "postgresql://postgres:local-only@127.0.0.1:5432/postgres" -v ON_ERROR_STOP=1 <<'SQL'
DO $body$
DECLARE role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY[
    'anon', 'authenticated', 'authenticator', 'dashboard_user', 'pgbouncer',
    'service_role', 'supabase_admin', 'supabase_auth_admin', 'supabase_etl_admin',
    'supabase_privileged_role', 'supabase_read_only_user', 'supabase_realtime_admin',
    'supabase_replication_admin', 'supabase_storage_admin'
  ]
  LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format(
        'CREATE ROLE %I NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS INHERIT',
        role_name
      );
    END IF;
    EXECUTE format('GRANT %I TO postgres', role_name);
  END LOOP;
END
$body$;
SQL

psql "postgresql://postgres:local-only@127.0.0.1:5432/postgres" -v ON_ERROR_STOP=1 \
  -c "CREATE DATABASE restore_test TEMPLATE template0 ENCODING 'UTF8' LOCALE 'en_US.UTF-8'"

psql "postgresql://postgres:local-only@127.0.0.1:5432/restore_test" -v ON_ERROR_STOP=1 \
  -c "DROP SCHEMA IF EXISTS public CASCADE"

pg_restore --no-owner --exit-on-error --single-transaction \
  --dbname "postgresql://postgres:local-only@127.0.0.1:5432/restore_test" \
  nga-prod.dump
```

`postgres:17` supplies `citext`, `pgcrypto`, `uuid-ossp`, and `plpgsql`. The archive creates them. `DROP SCHEMA public` runs on the empty local database so the archive can recreate `public`.

Compare `count(*)` for each `public` table and for `auth.users` if you need to confirm the copy against production.

## Restore into a new Supabase project

Create a new Postgres 17 project. A new project already has `auth`, `storage`, roles, and extensions, so restoring the whole archive collides with those schemas.

Restore the application schemas onto that new project:

```bash
pg_restore --no-owner --clean --if-exists --exit-on-error \
  --schema=public --schema=private \
  --dbname "$NEW_DATABASE_URL" \
  nga-prod.dump
```

`--clean` drops and recreates objects in `public` and `private` on the target. Use the new project's URL.

`auth` and `storage` are in the archive for the empty-Postgres restore above. Copying them into a project that already has Auth and Storage is a data-only restore and conflicts with the users the new project already created. Do that only as a planned recovery, with the new project out of use, one table at a time. The nightly job rehearses the empty Postgres 17 restore, which is the path that has to stay green.

## Permissions

The workflow sets `contents: read`, so the job cannot push to the repository. It also sets `actions: write`. With a permissions block, the artifact API returns 403 without that scope, and the encrypted file would not be stored.

## When a run fails

A missing secret fails with `SUPABASE_DB_URL is not set` or `BACKUP_PASSPHRASE is not set`. A restore error or a count mismatch fails the job and skips the upload. The plaintext file is removed before the runner exits. Re-run after the restore problem is fixed. Leave shell tracing off in this workflow so the environment is not echoed.
