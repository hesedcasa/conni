import {Buffer} from 'node:buffer'
import {randomBytes} from 'node:crypto'

import {CQL_INDEX_BUDGET_MS, E2E_SPACE, requireEnv} from './helpers.js'

/**
 * One token per mocha process, so concurrent runs never delete each other's
 * fixtures.
 *
 * E2E_RUN_ID overrides it so a *separate* process can address this run's
 * fixtures by label — `scripts/e2e.sh` and the CI workflow both set it, which
 * is what lets their post-run sweep reclaim fixtures a killed mocha never got
 * to clean up.
 */
export const RUN_ID = process.env.E2E_RUN_ID || randomBytes(4).toString('hex')
export const RUN_LABEL = `e2e-run-${RUN_ID}`
/** Carried by every fixture ever created, so a crashed run can be reclaimed later. */
export const SHARED_LABEL = 'e2e-cli'

/**
 * Both labels, in the shape the label endpoint expects.
 *
 * v2 page creation takes no labels and v2 pages expose no label-add route, so
 * fixtures stamp these through the v1 label endpoint after each create.
 */
const LABEL_METADATA = [SHARED_LABEL, RUN_LABEL].map((name) => ({name, prefix: 'global'}))

type ConfluenceResponse = {body: unknown; status: number}

/**
 * Page ids created by this process, as a fallback for `cleanupRun`.
 *
 * Confluence's CQL index is asynchronous — a fixture took as long as 14 seconds
 * to become searchable — so a CQL lookup alone can miss a page created moments
 * earlier and silently leave it behind. `trackPage` feeds it the pages the CLI
 * creates, which carry no label of their own until it stamps one on.
 */
const created = new Set<string>()

/**
 * Confluence requires page titles to be unique within a space, so every
 * generated title gets its own suffix. A bare counter would collide across the
 * two processes that share a RUN_ID (mocha and the sweep), so it is seeded
 * randomly per process.
 */
let titleCounter = 0

async function call(method: string, endpoint: string, body?: unknown): Promise<ConfluenceResponse> {
  const {apiToken, email, host} = requireEnv()
  const authorization = `Basic ${Buffer.from(`${email}:${apiToken}`).toString('base64')}`

  const response = await fetch(host + endpoint, {
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: {accept: 'application/json', authorization, 'content-type': 'application/json'},
    method,
  })

  const text = await response.text()
  return {body: text ? JSON.parse(text) : null, status: response.status}
}

/**
 * Stamps labels onto a page through the v1 label endpoint.
 *
 * The v2 pages API exposes label reads but no add route (POST answers 405),
 * and the v1 create-with-labels payload went away with the removed v1 create,
 * so the label endpoint — still served — is the one place labels can be
 * written from.
 *
 * @param id The page id.
 * @param labels The labels to add, in endpoint shape.
 * @returns Nothing; throws on failure.
 * @throws {Error} If Confluence refuses the request.
 */
async function addLabels(id: string, labels: Array<{name: string; prefix: string}>): Promise<void> {
  const {body, status} = await call('POST', `/wiki/rest/api/content/${id}/label`, labels)
  if (status !== 200) {
    throw new Error(`addLabels ${id} failed: ${status} ${JSON.stringify(body)}`)
  }
}

/**
 * The id of the fixture space, resolved once per process.
 *
 * The v2 pages API keys everything by space *id* and has no space-key
 * parameter, so the space key this suite is written against has to be
 * resolved before the first create or trash listing.
 *
 * @returns The space id.
 * @throws {Error} If the space lookup fails or the space is unknown.
 */
let spaceIdPromise: Promise<string> | undefined

function resolveSpaceId(): Promise<string> {
  spaceIdPromise ??= (async () => {
    const query = new URLSearchParams({keys: E2E_SPACE})
    const {body, status} = await call('GET', `/wiki/api/v2/spaces?${query.toString()}`)
    if (status !== 200) {
      throw new Error(`resolveSpaceId failed: ${status} ${JSON.stringify(body)}`)
    }

    const space = (body as {results?: Array<{id?: string}>}).results?.[0]
    if (!space?.id) {
      throw new Error(`resolveSpaceId: space "${E2E_SPACE}" not found`)
    }

    return space.id
  })()

  return spaceIdPromise
}

/**
 * Builds a title that is unique within the space.
 *
 * @param prefix A short human-readable hint about what the fixture is for.
 * @returns A title carrying the run id and a per-process counter.
 */
export function fixtureTitle(prefix: string): string {
  titleCounter += 1
  return `[e2e ${RUN_ID}] ${prefix} ${titleCounter}-${randomBytes(2).toString('hex')}`
}

/**
 * The per-run parent page every fixture is nested under, created on first use.
 *
 * Memoised as a promise rather than an id so concurrent seeds share one
 * in-flight request instead of racing to create two parents — Confluence would
 * reject the second on the unique-title constraint.
 */
let parentPage: Promise<string> | undefined
/** The resolved id of the above, so `deletePage` can recognise the parent. */
let parentPageId: string | undefined

/**
 * Forgets the memoised parent page, so the next seed creates a fresh one.
 *
 * The parent carries the run label, which means cleanup deletes it along with
 * everything else. Without this, a suite that cleans up and then seeds again
 * would point new pages at a purged ancestor and get a 404.
 */
function forgetParentPage(): void {
  parentPage = undefined
  parentPageId = undefined
}

/**
 * Creates a page in the fixture space via the REST API directly.
 *
 * Fixtures are never created through the CLI: they are the oracle the CLI is
 * checked against, so they must not share its code path.
 *
 * v2 page creation takes no labels, so the base label set is stamped through
 * the label endpoint after the create. A `metadata` override keeps controlling
 * that stamp: `{metadata: {}}` (the unlabelled look-alike case) removes every
 * label, and any other `metadata.labels` replaces the default names wholesale.
 *
 * @param overrides Extra or replacement create fields, e.g. a `title`. The
 *   `metadata` key is consumed here and never reaches the v2 payload.
 * @param extraLabels Labels to add on top of the base set. Pass a
 *   suite-specific label when the suite makes CQL assertions: the shared
 *   run label is churned by every other suite's cleanup, and a search racing
 *   those deletions is the flakiest thing in this suite.
 * @returns The created page id.
 * @throws {Error} If Confluence rejects the create or the labelling.
 */
export async function seedPage(overrides: Record<string, unknown> = {}, extraLabels: string[] = []): Promise<string> {
  const ancestorId = await ensureParentPage()
  const metadata = overrides.metadata as undefined | {labels?: Array<{name: string}>}
  const createFields = {...overrides}
  delete createFields.metadata

  const {body, status} = await call('POST', '/wiki/api/v2/pages', {
    body: {representation: 'storage', value: '<p>e2e fixture</p>'},
    parentId: ancestorId,
    spaceId: await resolveSpaceId(),
    title: fixtureTitle('fixture'),
    ...createFields,
  })

  // The create endpoint answers 200, not the 201 the REST conventions suggest.
  if (status !== 200 && status !== 201) {
    throw new Error(`seedPage failed: ${status} ${JSON.stringify(body)}`)
  }

  const {id} = body as {id: string}
  // Recorded before labelling, so even a labelling failure leaves the page in
  // the in-run backstop set.
  created.add(id)

  const names = metadata ? (metadata.labels ?? []).map((label) => label.name) : [SHARED_LABEL, RUN_LABEL]
  const labels = [...names, ...extraLabels]
  // The label endpoint rejects an empty list, which is exactly what a
  // `metadata: {}` override (no labels at all) computes — so skip the call.
  if (labels.length > 0) {
    await addLabels(
      id,
      labels.map((name) => ({name, prefix: 'global'})),
    )
  }

  return id
}

/**
 * Creates a footer comment on a page via the REST API directly, optionally as a
 * reply to another comment.
 *
 * Fixtures are never created through the CLI: they are the oracle the CLI is
 * checked against, so they must not share its code path.
 *
 * Comments hang off their page and are reclaimed when `cleanupRun` deletes that
 * page, so no tracking of their own is needed.
 *
 * @param pageId The page to comment on. Ignored when `parentCommentId` is set —
 *   a reply belongs to its parent.
 * @param storageValue The comment body, already in storage format.
 * @param parentCommentId When set, the comment is created as a reply to it.
 * @returns The created comment id.
 * @throws {Error} If Confluence rejects the request.
 */
export async function seedFooterComment(pageId: string, storageValue: string, parentCommentId?: string): Promise<string> {
  const {body, status} = await call('POST', '/wiki/api/v2/footer-comments', {
    body: {representation: 'storage', value: storageValue},
    // The v2 API accepts exactly one container id, so a reply names only its parent.
    ...(parentCommentId ? {parentCommentId} : {pageId}),
  })

  // The create endpoint answers 200, not the 201 the REST conventions suggest.
  if (status !== 200 && status !== 201) {
    throw new Error(`seedFooterComment failed: ${status} ${JSON.stringify(body)}`)
  }

  const {id} = body as {id: string}
  return id
}

/**
 * Creates (once per process) the parent page fixtures are nested under.
 *
 * It carries the same labels as its children, so `cleanupRun` and `sweepStale`
 * reclaim it without needing to know it is special.
 *
 * @returns The parent page id.
 * @throws {Error} If Confluence rejects the request.
 */
async function ensureParentPage(): Promise<string> {
  parentPage ??= (async () => {
    const {body, status} = await call('POST', '/wiki/api/v2/pages', {
      body: {representation: 'storage', value: '<p>Fixtures for one e2e run. Safe to delete.</p>'},
      spaceId: await resolveSpaceId(),
      title: `[e2e ${RUN_ID}] fixtures`,
    })

    if (status !== 200 && status !== 201) {
      throw new Error(`ensureParentPage failed: ${status} ${JSON.stringify(body)}`)
    }

    const {id} = body as {id: string}
    created.add(id)
    await addLabels(id, LABEL_METADATA)
    parentPageId = id
    return id
  })()

  return parentPage
}

/**
 * Searches for pages carrying a label.
 *
 * Always scoped to E2E_SPACE. Both `cleanupRun` and `sweepStale` are
 * destructive queries driven by ambient environment variables (a label and an
 * age cutoff) with no other guard, so scoping every lookup to the fixture space
 * here — structurally, once — bounds their blast radius to that one space
 * instead of every space the credentials can see.
 *
 * Every value is quoted: Confluence answers an unquoted `space=Sidekick` with a
 * parse error and no `size` field at all, which an unguarded caller would read
 * as "nothing matched".
 *
 * @param label The exact label to match.
 * @param extraCql Optional additional CQL, ANDed onto the label clause.
 * @returns The matching page ids.
 * @throws {Error} If Confluence rejects the search.
 */
export async function findByLabel(label: string, extraCql = ''): Promise<string[]> {
  const cql = `space="${E2E_SPACE}" AND label="${label}"${extraCql ? ` AND (${extraCql})` : ''}`
  const limit = 100
  const ids: string[] = []

  // Every page, not just the first: a caller that stopped at 100 would delete
  // one page of fixtures and report success, leaving the rest in the sandbox.
  for (let start = 0; ; start += limit) {
    const query = new URLSearchParams({cql, limit: String(limit), start: String(start)})
    // eslint-disable-next-line no-await-in-loop
    const {body, status} = await call('GET', `/wiki/rest/api/content/search?${query.toString()}`)

    if (status !== 200) {
      throw new Error(`findByLabel failed: ${status} ${JSON.stringify(body)}`)
    }

    const page = body as {results?: Array<{id: string}>}
    const results = page.results ?? []
    ids.push(...results.map((result) => result.id))

    // A short page is the last page.
    if (results.length < limit) return ids
  }
}

/**
 * How many consecutive polls must agree before the index is believed.
 *
 * Confluence's CQL index is not monotonic: a freshly created page was observed
 * appearing at t+2s, *absent again* at t+4s, and only stable from t+5s. A
 * single sighting therefore proves nothing, and a caller that acted on one
 * would race the very flicker this guards against.
 */
const STABLE_POLLS = 3

/**
 * Polls until specific pages are stably visible to CQL.
 *
 * Takes ids rather than a count because a count cannot say *which* pages it
 * saw: every fixture shares the run label with the parent page they hang off,
 * so `expected = 1` was satisfied by the parent alone while the page the caller
 * actually cared about was still unindexed.
 *
 * @param label The label to search for.
 * @param ids The page ids that must all be visible.
 * @returns The ids seen on the final, confirming poll.
 * @throws {Error} If the deadline passes first — a silent return would let a
 *   `before` hook "succeed" with nothing indexed and defer the real failure
 *   into a confusing assertion error later.
 */
export async function waitForIndexed(label: string, ids: string[]): Promise<string[]> {
  const deadline = Date.now() + CQL_INDEX_BUDGET_MS
  let seen: string[] = []
  let streak = 0

  while (Date.now() < deadline) {
    // eslint-disable-next-line no-await-in-loop
    const found = await findByLabel(label)
    seen = found
    streak = ids.every((id) => found.includes(id)) ? streak + 1 : 0
    if (streak >= STABLE_POLLS) return found

    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => {
      setTimeout(resolve, 1000)
    })
  }

  const missing = ids.filter((id) => !seen.includes(id))
  throw new Error(
    `waitForIndexed: page(s) ${missing.join(', ')} never became stably visible under label "${label}"; ` +
      `last saw [${seen.join(', ')}]`,
  )
}

/**
 * Reads a page's HTTP status straight from the REST API.
 *
 * An existence check that does not go through CQL, so it is not subject to the
 * search index's lag — 404 means gone, right now.
 *
 * The v2 pages API keeps serving trashed pages on a plain read, so the v1
 * semantics — a trashed page reads as 404 — come from filtering to
 * `status=current`. An explicit `?status=` carried in `id` (the trash checks
 * pass `${id}?status=trashed`) wins over that default.
 *
 * @param id The page id, optionally carrying a query string.
 * @returns The status code: 200 if the page is there, 404 once it is gone.
 */
export async function pageHttpStatus(id: string): Promise<number> {
  const [pageId, query = ''] = id.split('?', 2)
  const params = new URLSearchParams(query)
  if (!params.has('status')) {
    params.set('status', 'current')
  }

  const suffix = params.toString()
  const {status} = await call('GET', `/wiki/api/v2/pages/${pageId}${suffix ? `?${suffix}` : ''}`)
  return status
}

/**
 * Adopts a page the CLI created, so cleanup can reclaim it.
 *
 * `conni content create` stamps no fixture label, so a page only the CLI made
 * is invisible to every label-driven sweep — and a test that fails between
 * creating it and its final `deletePage` would leak it into the sandbox.
 * Recording the id fixes the in-run leak; stamping the labels extends the
 * label-driven cleanup (and the ownership check inside `purgeTrashedFixtures`)
 * to the page as well.
 *
 * The id is recorded before labelling, so even a labelling failure leaves the
 * in-run backstop intact.
 *
 * @param id The page id the CLI just created.
 * @throws {Error} If Confluence refuses the label.
 */
export async function trackPage(id: string): Promise<void> {
  created.add(id)
  await addLabels(id, LABEL_METADATA)
}

/**
 * Trashes a page without purging it — the state `conni content delete` leaves
 * behind, and the state `purgeTrashedFixtures` has to make a decision about.
 *
 * The v2 delete answers 204 for a current page (moved to the trash) and 404
 * for one already trashed or gone — both tolerated.
 *
 * @param id The page id.
 * @throws {Error} If Confluence refuses the deletion.
 */
export async function trashPage(id: string): Promise<void> {
  const {body, status} = await call('DELETE', `/wiki/api/v2/pages/${id}`)
  if (status !== 204 && status !== 404) {
    throw new Error(`trashPage ${id} failed: ${status} ${JSON.stringify(body)}`)
  }
}

/**
 * Deletes a page, tolerating one that is already gone.
 *
 * Confluence's delete is two-phase: the plain v2 delete moves the page to the
 * space's trash, and only `?purge=true` removes it for good. Stopping at the
 * first would leave every nightly run's fixtures piling up in the trash, still
 * counting against the space and still visible to anyone browsing it.
 *
 * The purge does not cascade to children (the v1 purge did), so every fixture
 * is deleted individually and a child already deleted beforehand simply
 * answers 404 — tolerated here rather than treated as a failure.
 *
 * @param id The page id.
 * @throws {Error} If either phase fails for a reason other than "already gone".
 */
export async function deletePage(id: string): Promise<void> {
  await trashPage(id)

  const purged = await call('DELETE', `/wiki/api/v2/pages/${id}?purge=true`)
  if (purged.status !== 204 && purged.status !== 404) {
    throw new Error(`deletePage ${id} failed to purge: ${purged.status} ${JSON.stringify(purged.body)}`)
  }

  created.delete(id)
  if (id === parentPageId) {
    forgetParentPage()
  }
}

/**
 * Deletes every page in `ids`, tolerating individual failures until all
 * deletions have been attempted, then throwing if any actually failed.
 *
 * Sequential, not Promise.allSettled: each page needs its own trash and purge
 * now that a purge no longer cascades, and any delete call racing a concurrent
 * page move can fail to acquire the page move lock — 409 "Failed to acquire
 * page move lock within 7 SECONDS", observed intermittently since the sandbox
 * began enforcing the lock. In sequence an ancestor's move completing first
 * leaves a stranded descendant simply already gone, which trashPage and
 * deletePage both tolerate, and every deletion is still attempted even after
 * one fails, so a single stuck page never masks the rest.
 *
 * @param ids The page ids to delete.
 * @throws {Error} If any deletion failed.
 */
async function deleteAll(ids: string[]): Promise<void> {
  const failures: string[] = []
  for (const id of ids) {
    // eslint-disable-next-line no-await-in-loop
    await deletePage(id).catch((error: unknown) => {
      failures.push(`${id}: ${String(error)}`)
    })
  }

  if (failures.length > 0) {
    throw new Error(`deleteAll: ${failures.length}/${ids.length} deletion(s) failed: ${failures.join('; ')}`)
  }
}

/**
 * Deletes every fixture created by this process.
 *
 * Unions the CQL lookup with the ids `seedPage` recorded, because indexing lags
 * creation by seconds: a suite that seeds a page and then cleans up immediately
 * would otherwise find nothing and orphan it. The CQL half still matters for
 * pages this process never recorded. The post-run sweep, which has no `created`
 * set at all, uses `sweepRun` instead, because one lookup is not enough there.
 */
export async function cleanupRun(): Promise<void> {
  const indexed = await findByLabel(RUN_LABEL)
  try {
    await deleteAll([...new Set([...indexed, ...created])])
  } finally {
    // In a `finally` because a partial failure still leaves the parent's fate
    // unknown: re-seeding against a possibly-purged ancestor would fail with a
    // confusing 404 instead of the deletion error worth reporting.
    forgetParentPage()
  }
}

/**
 * Reclaims this run's fixtures from a process that did not create them.
 *
 * The post-run sweep (`scripts/sweep.ts`, with E2E_RUN_ID set) has an empty
 * `created` set, so the run label is all it has to go on — and a single CQL
 * lookup misses any page the index has not caught up with yet, letting the
 * sweep report success while the page stays in the sandbox until `sweepStale`
 * reaches it an hour later. So the lookup is repeated, deleting whatever each
 * poll finds, until STABLE_POLLS consecutive polls come back empty: one empty
 * answer proves nothing for an index that flickers.
 *
 * @param timeoutMs How long to keep polling before giving up.
 * @returns How many distinct pages were deleted.
 * @throws {Error} If pages still turn up when the deadline passes, or if a
 *   deletion fails — a silent return would hide fixtures left in the sandbox.
 */
export async function sweepRun(timeoutMs = 60_000): Promise<number> {
  const deadline = Date.now() + timeoutMs
  const deleted = new Set<string>()
  let emptyStreak = 0

  try {
    for (;;) {
      // eslint-disable-next-line no-await-in-loop
      const found = await findByLabel(RUN_LABEL)
      if (found.length === 0) {
        emptyStreak += 1
        if (emptyStreak >= STABLE_POLLS) return deleted.size
      } else {
        emptyStreak = 0
        // eslint-disable-next-line no-await-in-loop
        await deleteAll(found)
        for (const id of found) deleted.add(id)
      }

      if (Date.now() >= deadline) {
        throw new Error(
          `sweepRun: label "${RUN_LABEL}" still matched pages after ${timeoutMs}ms; ` +
            `last poll found [${found.join(', ')}]`,
        )
      }

      // eslint-disable-next-line no-await-in-loop
      await new Promise((resolve) => {
        setTimeout(resolve, 1000)
      })
    }
  } finally {
    forgetParentPage()
  }
}

/**
 * Purges e2e pages sitting in the fixture space's trash.
 *
 * Label-driven cleanup cannot reach these: a trashed page leaves the CQL index,
 * so neither `cleanupRun` nor `sweepStale` ever sees it again, and the trash is
 * exactly where `conni content delete` — single-phase — leaves every page a
 * test deleted through the CLI.
 *
 * Ownership is decided by the fixture label and nothing else. A title prefix is
 * not an ownership marker — a human's page can plausibly be titled
 * "[e2e notes]" — and purging is irreversible, so a candidate is purged only
 * once its label has actually been read back. That read goes through the v2
 * labels endpoint, which unlike the removed v1 view still serves trashed
 * content (both directions verified against the live API).
 *
 * @returns How many pages were purged.
 * @throws {Error} If the trash listing fails.
 */
export async function purgeTrashedFixtures(): Promise<number> {
  const limit = 100
  const candidates: string[] = []
  const spaceId = await resolveSpaceId()
  let cursor: string | undefined

  for (;;) {
    const query = new URLSearchParams({limit: String(limit), 'space-id': spaceId, status: 'trashed'})
    if (cursor) query.set('cursor', cursor)

    // eslint-disable-next-line no-await-in-loop
    const {body, status} = await call('GET', `/wiki/api/v2/pages?${query.toString()}`)

    if (status !== 200) {
      throw new Error(`purgeTrashedFixtures failed: ${status} ${JSON.stringify(body)}`)
    }

    const page = body as {_links?: {next?: string}; results?: Array<{id: string}>}
    const results = page.results ?? []
    candidates.push(...results.map((result) => result.id))

    // v2 collections paginate by cursor through `_links.next`, not `start`.
    cursor = page._links?.next
      ? (new URL(page._links.next, 'https://example.invalid').searchParams.get('cursor') ?? undefined)
      : undefined

    if (!cursor) break
  }

  const verdicts = await Promise.all(candidates.map(async (id) => ({id, owned: await carriesFixtureLabel(id)})))
  const owned = verdicts.filter((verdict) => verdict.owned).map((verdict) => verdict.id)

  // Already trashed, so only the purge phase is left; deletePage tolerates the
  // 404 its first phase gets back.
  await deleteAll(owned)
  return owned.length
}

/**
 * Whether a page carries the shared fixture label — the only marker this suite
 * treats as proof of ownership.
 *
 * A read that fails for any reason counts as "not ours": the failure mode of a
 * wrong guess is an unrecoverable purge of someone else's page, while leaving a
 * page in the trash only costs cleanup noise.
 */
async function carriesFixtureLabel(id: string): Promise<boolean> {
  const {body, status} = await call('GET', `/wiki/api/v2/pages/${id}/labels`)
  if (status !== 200) return false
  const labels = (body as {results?: Array<{name?: string}>}).results ?? []
  return labels.some((label) => label.name === SHARED_LABEL)
}

/**
 * Deletes fixtures older than an hour, left behind by a crashed run.
 *
 * The age filter is what makes this safe to run while another suite is in
 * flight: it can only ever reclaim fixtures no live run still owns.
 *
 * @returns How many pages were deleted.
 */
export async function sweepStale(): Promise<number> {
  const ids = await findByLabel(SHARED_LABEL, 'created <= now("-1h")')
  await deleteAll(ids)
  return ids.length
}
