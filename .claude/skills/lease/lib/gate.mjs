/**
 * gate.mjs — the pure decision behind `commit-gate`'s post-heartbeat re-check.
 *
 * The gate's heartbeat (`renew --all`) can yield a lease (clone fell behind) or find it
 * revoked, and removes the cached held file when it does. The scope computed BEFORE the
 * heartbeat is then stale: a commit authorized by it would rest on a lease already released.
 * This function re-derives coverage from the leases still held AFTER the heartbeat, and only
 * from leases that were already held BEFORE it, using the scope they had BEFORE it (a key that
 * reappears with a wider scope after the heartbeat gains nothing): a heartbeat may shrink
 * authorization, never grow it, for keys and for scope alike.
 *
 * It also holds the decision BEFORE the heartbeat (preGateVerdict): which held lease
 * authorizes each staged path, including the task-lease cover.
 *
 * Exit codes mirror lease.mjs EXIT (CONFLICT 2, STALE 3, NO_LEASE 4, REVOKED 5, NO_AUTH 6,
 * SCOPE 7); kept local so this module needs nothing from lease.mjs and stays unit-testable
 * (it imports only keys.mjs).
 */
import { matchesAny } from './keys.mjs';

export const GATE_EXIT = { OK: 0, CONFLICT: 2, STALE: 3, NO_LEASE: 4, REVOKED: 5, NO_AUTH: 6, SCOPE: 7 };

/**
 * A task lease is an `issue:` lease on the task repo. task-register, task-update and
 * task-resume take it with no --scope: a task rarely knows up front which files it will write.
 */
export function isTaskLease(c, taskRepo) {
  const m = /^issue:([^#]+)#[0-9]+$/.exec(String(c?.key ?? ''));
  return !!(m && taskRepo && m[1] === taskRepo);
}

/** The paths a claim reserves: its scope, or the glob of a path: key that recorded none. */
export function claimCover(rec) {
  if (Array.isArray(rec?.scope) && rec.scope.length) return rec.scope;
  const k = String(rec?.key ?? '');
  return k.startsWith('path:') ? [k.slice('path:'.length)] : [];
}

/**
 * The decision before the heartbeat: does some lease this clone holds authorize every staged path?
 *
 * A path inside the scope of a held lease is authorized by that lease, as before. A path outside
 * every held scope is authorized by a held TASK lease, but only when no other holder's live lease
 * reserves it. That keeps what the gate exists for: a second session still cannot commit paths
 * that another live lease covers, while a session doing ordinary task work is no longer refused
 * because its task lease carries no scope.
 *
 * @param {object} p
 * @param {string[]} p.staged      staged paths
 * @param {object[]} p.held        this clone's unexpired cached leases ({key, scope})
 * @param {string|null} p.taskRepo the task repo (owner/name), for isTaskLease
 * @param {() => (object[]|null)} p.foreign  live claim records of OTHER holders, or null when
 *   they cannot be read. Called only when a task lease is actually needed, so a commit that
 *   scoped leases fully cover costs no extra read.
 * @returns {{ok: true, held: object[], viaTask: string[], taskKeys: string[]}
 *   | {ok: false, code: number, uncovered: string[], scope: string[], blocked?: {path: string, rec: object}[]}}
 *   On success, `held` gives each task lease the paths it authorized as extra literal scope, so
 *   postRenewVerdict refuses them if the heartbeat loses that task lease.
 */
export function preGateVerdict({ staged, held, taskRepo = null, foreign = () => [] }) {
  const scope = held.flatMap((c) => c.scope ?? []);
  const uncovered = staged.filter((f) => !matchesAny(f, scope));
  if (!uncovered.length) return { ok: true, held, viaTask: [], taskKeys: [] };
  const tasks = held.filter((c) => isTaskLease(c, taskRepo));
  if (!tasks.length) {
    return { ok: false, code: scope.length ? GATE_EXIT.SCOPE : GATE_EXIT.NO_LEASE, uncovered, scope };
  }
  // Fail closed: records that could not be read must never look like "nobody holds these paths".
  const others = foreign();
  if (!Array.isArray(others)) return { ok: false, code: GATE_EXIT.NO_AUTH, uncovered, scope };
  const blocked = [];
  for (const f of uncovered) {
    const rec = others.find((r) => matchesAny(f, claimCover(r)));
    if (rec) blocked.push({ path: f, rec });
  }
  if (blocked.length) return { ok: false, code: GATE_EXIT.CONFLICT, uncovered, scope, blocked };
  const taskKeys = tasks.map((c) => c.key);
  return {
    ok: true, viaTask: uncovered, taskKeys,
    held: held.map((c) => (taskKeys.includes(c.key) ? { ...c, scope: [...(c.scope ?? []), ...uncovered] } : c)),
  };
}

/**
 * @param {object} p
 * @param {string[]} p.staged        staged paths
 * @param {object[]} p.before        held records (with .key, .scope) before the heartbeat
 * @param {object[]} p.after         held records still cached and unexpired after it
 * @param {Object<string, number>} [p.outcomes]  renew's per-key result code, by lease key; absent when renew threw or did not run
 * @returns {{ok: true, scope: string[]} | {ok: false, code: number, lostKeys: string[], uncovered: string[]}}
 *   code is the lost covering lease's own outcome: 5 if any was revoked, else 3 if any yielded, else 4.
 *   lostKeys are only the lost leases whose scope covered an uncovered staged path.
 */
export function postRenewVerdict({ staged, before, after, outcomes = {} }) {
  const beforeKeys = new Set(before.map((c) => c.key));
  const kept = after.filter((c) => beforeKeys.has(c.key));
  const keptKeys = new Set(kept.map((c) => c.key));
  const scope = before.filter((c) => keptKeys.has(c.key)).flatMap((c) => c.scope ?? []);
  const uncovered = staged.filter((f) => !matchesAny(f, scope));
  if (!uncovered.length) return { ok: true, scope };
  const lost = before.filter((c) => !keptKeys.has(c.key) && uncovered.some((f) => matchesAny(f, c.scope ?? [])));
  const lostKeys = lost.map((c) => c.key);
  const codes = lost.map((c) => outcomes[c.key]);
  const code = codes.includes(GATE_EXIT.REVOKED) ? GATE_EXIT.REVOKED
    : codes.includes(GATE_EXIT.STALE) ? GATE_EXIT.STALE : GATE_EXIT.NO_LEASE;
  return { ok: false, code, lostKeys, uncovered };
}
