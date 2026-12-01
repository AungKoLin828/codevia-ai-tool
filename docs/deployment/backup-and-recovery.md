# Backup and Recovery

## PostgreSQL

- Back up the database before every production migration.
- Retain encrypted, point-in-time recoverable backups for the configured retention period.
- Test restore procedures in a non-production environment before release.
- Verify application migrations, row counts and authentication after restore.

## Application and configuration

- Deploy from a tagged Git revision.
- Preserve the Netlify configuration and environment variable inventory.
- Store provider credentials only as encrypted environment secrets.
- Keep migration scripts and the Prisma schema under version control.

## Recovery verification

After a restore or failed deployment:

1. Run `npm run prisma:generate`.
2. Run `npm run db:check`.
3. Run the health endpoint and confirm the database is reachable.
4. Run authentication, RAG, model-policy and workflow smoke tests.
5. Confirm provider credentials are not exposed by API or client responses.
