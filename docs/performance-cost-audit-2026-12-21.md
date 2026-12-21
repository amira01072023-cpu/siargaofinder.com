# SiargaoFinder performance and cost audit — 2026-12-21

## Scope and safety boundary

This audit covers the production project `usfvvputzwgnvohooedw` and the SiargaoFinder application. No business records, user accounts, RLS policies, database schema, or subscription settings were changed during this audit.

The application-only release in this branch is safe to roll back with a Git/Vercel rollback and makes no database writes or policy changes.

## Measured baseline

Read-only Supabase measurements on 2026-12-21:

- `business_listings`: **3,376** rows
- `site_visits`: **42,105** rows
- Last 24 hours: **17,054** anonymous `GET /rest/v1/business_listings` requests, all recorded with Cloudflare client trust score `1`; average origin time **510.8 ms**.
- Last 24 hours: **409** server-side `POST /rest/v1/site_visits` requests; average origin time **569.7 ms**.
- `pg_stat_user_tables` reported **11,747** sequential scans and **31,912,930** tuples read for `business_listings` since statistics reset.
- `pg_stat_statements` shows the leading public-listing query families have each run roughly 52,000–62,000 times, with cumulative execution time above 0.5 seconds per family.

Conclusion: direct unauthenticated Supabase REST traffic is the dominant source of request volume. App-level caching alone cannot demonstrate the requested 80% total API-request reduction while this endpoint remains publicly callable.

## Safe application changes in this release

1. **Persist listing-detail cache for 30 minutes**
   - Prevents repeated crawler and visitor slug-resolution queries across requests.
2. **Remove deploy-time pre-rendering of every listing detail page**
   - Listing routes remain available on demand with ISR; deployment no longer fans out into a full-directory Supabase read.
3. **Reduce related-listing query cost**
   - Uses exact municipality/category predicates instead of broad `ilike` scans and only runs applicable related queries.
4. **Reduce cache refresh frequency**
   - Directory facets: 15 minutes → 1 hour (**75% fewer scheduled refreshes**).
   - Sitemap data: 1 hour → 6 hours (**83% fewer scheduled refreshes**).
5. **Reduce public search load**
   - Uses planned counts instead of expensive exact counts.
   - Lets the browser honor the existing shared API cache instead of forcing `no-store`.
   - Raises suggestion lookups from two to three characters and debounce from 250 ms to 400 ms.
6. **Avoid non-consented analytics work**
   - GA and custom visit logging run only after analytics consent; no credentials or private content are placed in public caches.

## Validation completed

- `npm run typecheck` — passed
- targeted ESLint — passed
- `npm test` — **23/23 tests passed**
- `npm run build` — passed
- Existing canonical URL logic, listing routes, sitemap, metadata, structured data, auth, and database data paths remain in place.

## Approval-gated recommendations

These changes were **not applied**. They require an owner-approved migration and a verified restorable backup first.

### Highest impact: stop direct anonymous database scraping

The public `business_listings` SELECT policies permit direct Supabase REST reads. The measured 17,054 daily REST reads bypass Next/Vercel caching. Recommended design:

1. Move public listing reads behind cached Next API/server routes using the server-only key.
2. Replace the public anonymous SELECT policy with a deny policy after route coverage is validated.
3. Add edge/WAF rate limiting for search and bot traffic at the application domain.

This is the necessary path to validate an 80%+ reduction in Supabase API requests. It must be staged first because it changes an RLS policy and could affect public clients if coverage is incomplete.

### Database/index cleanup

Supabase advisories found:

- duplicate public SELECT policies on `business_listings`;
- duplicate trigram indexes on `business_name`;
- unindexed foreign keys on `content_items.related_listing_id`, `leads.business_listing_id`, and `outreach_contacts.linked_listing_id`;
- unused indexes, including `site_visits(path, created_at)`;
- RLS-enabled tables without explicit policies;
- public executable `SECURITY DEFINER` functions;
- mutable function search paths; and
- leaked-password protection disabled.

Do not drop indexes or alter policies solely from advisory output. First capture `EXPLAIN (ANALYZE, BUFFERS)` for the live query shapes and validate access paths in a Supabase development branch.

### Analytics migration

Replace `site_visits` with Cloudflare Web Analytics when the domain owner enables it in the Cloudflare dashboard. After the Cloudflare site token is configured and verified, retire the custom write tracker and the `site_visits` admin metric in a separately approved change. This removes one database write per consenting browser per day while retaining analytics through Cloudflare.

### Free-plan feasibility

The project is currently on Supabase **Pro**, not Free. With the current direct REST traffic, Free-plan reliability is not technically defensible. Reassess after the public-read proxy/RLS change and 7 days of measured traffic. The target is a sustained request volume below Free limits with no elevated latency or error rate; no subscription change is included here.

## Backup and rollback plan

### Application release rollback

- Production release is a Git commit and Vercel deployment only.
- Roll back by redeploying the previous production commit (`656f96f`) or reverting this release commit.
- No data migration is associated with this release.

### Before any database/RLS migration

1. Confirm a current Supabase backup and restore point in the project’s Backups dashboard.
2. Create a named, timestamped logical export of all affected table schemas/data and an auth-user export where permitted by the platform.
3. Record row counts and policy/index definitions before the migration.
4. Apply and test the migration in a Supabase development branch first.
5. Verify public routes, authenticated admin routes, sitemap, and structured data after production release.
6. Keep the rollback SQL beside the migration and use a quiet traffic window.

A database backup has **not** been claimed as verified by this audit because the available API does not expose a completed restore test. That verification is required before the approval-gated database work proceeds.

## Post-release measurement plan

After this application-only release, compare 24-hour windows using Supabase logs:

- total `edge_logs` requests to `/rest/v1/business_listings`;
- `site_visits` POST count;
- database origin latency and error rate;
- `pg_stat_user_tables` scan/tuple counters; and
- Vercel cache hit rate for public routes/APIs.

Do not declare the 80% target met until the direct REST policy/proxy control is staged, released, and measured.
