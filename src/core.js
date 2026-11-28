export const USER_KINDS = new Set(['approval', 'question', 'plan-review', 'completed', 'failed', 'job-end', 'subagent-end', 'workflow-end']);

/**
 * `exit_plan_mode` has no question text of its own, so the tool/call path uses this until the
 * matching `user-questions/request` (which does carry "Approve this plan…") can replace it.
 * Never let it clobber a real question if both paths fire.
 */
export const PLAN_REVIEW_FALLBACK = '计划待审：请在页面里查看并批准或拒绝';

const isUnlinkedKey = (mergeKey) => typeof mergeKey === 'string' && mergeKey.includes(':unlinked:');

function preferredQuestionBody(existing, incoming) {
  const next = sanitizeBody(incoming);
  const previous = existing?.body;
  if (!previous) return next;
  if (next === PLAN_REVIEW_FALLBACK) return previous;
  if (previous === PLAN_REVIEW_FALLBACK && next) return next;
  return next || previous;
}

export function sanitizeBody(body = '', verbosity = 'normal') {
  const text = String(body)
    .replace(/(?:[A-Za-z]:\\|\/)[^\s]+/g, '[path]')
    .replace(/\b(?:token|secret|key|password)\s*[:=]\s*\S+/gi, '[redacted]')
    .replace(/\$\{?\w+\}?/g, '[redacted]');
  return (verbosity === 'detailed' ? text : text.replace(/\s+/g, ' ').slice(0, 120)).slice(0, 240);
}

export function isNotifiableEnd(reason) {
  const kind = typeof reason === 'string' ? reason : reason?.kind;
  return kind === 'completed' || kind === 'error';
}

/**
 * Events become records. The map is memory-only and deliberately small: a record exists so the live
 * delivery can merge an interaction that is asked and then decided into one notification, and so the
 * toast can tell a still-pending question from a settled one. Nothing survives the process, so the
 * oldest settled entries are simply dropped once the map grows past `RECORD_MEMORY`.
 */
export const RECORD_MEMORY = 100;

export class EventReducer {
  #seq = 0;
  constructor(now = () => Date.now()) {
    this.now = now;
    this.records = new Map();
  }
  makeId() { this.#seq += 1; const nonce = globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2); return `nt-${this.now()}-${this.#seq}-${nonce}`; }
  #trim() {
    while (this.records.size > RECORD_MEMORY) {
      let oldest = null;
      for (const record of this.records.values()) {
        if (record.phase === 'open') continue;   // something still waits on the user: never the one dropped
        if (!oldest || record.at < oldest.at) oldest = record;
      }
      if (!oldest) return;                       // every record is pending; keep them all
      this.records.delete(oldest.mergeKey);
    }
  }
  upsert(input) {
    if (!USER_KINDS.has(input.kind) || typeof input.mergeKey !== 'string') return null;
    const existing = this.records.get(input.mergeKey);
    if (existing) {
      // An interrupted turn emits no `approval/decided`, so a replay re-asks an interaction the user
      // already settled. A resolved interaction stays resolved; a replay of it is not news.
      if (existing.phase !== 'open' && (input.phase ?? 'settled') === 'open') return null;
      const patch = { ...input, eventId: existing.eventId };
      // An update must go through the same redaction as a first arrival, and an empty follow-up body
      // (a `turn/end` that carried no message) must not erase the error the immediate card already had.
      if (patch.body === undefined || patch.body === '') delete patch.body;
      else patch.body = sanitizeBody(patch.body, input.verbosity);
      return Object.assign(existing, patch);
    }
    const record = { eventId: this.makeId(), kind: input.kind, mergeKey: input.mergeKey, sessionId: input.sessionId, title: sanitizeBody(input.title || input.kind), body: sanitizeBody(input.body, input.verbosity), at: this.now(), phase: input.phase || 'settled', outcome: input.outcome, deepLink: input.deepLink, ...(Number.isSafeInteger(input.turn) && input.turn > 0 ? { turn: input.turn } : {}) };
    this.records.set(input.mergeKey, record);
    this.#trim();
    return record;
  }
  approvalAsked(event, sessionId) {
    return this.upsert({ kind: 'approval', mergeKey: `approval:${event.id}`, sessionId, title: '需要审批', body: event.reason || event.toolName, phase: 'open', turn: event.turn });
  }
  approvalRequest(next) { try { /* observation only */ } finally { return next?.(); } }
  approvalDecided(id, outcome) {
    const record = this.records.get(`approval:${id}`);
    if (!record) return null;
    record.phase = outcome === 'unavailable' || outcome === 'cancelled' ? 'expired' : 'settled';
    record.outcome = outcome;
    return record;
  }
  #openOf(sessionId, kind) {
    const open = [];
    for (const record of this.records.values()) {
      if (record.sessionId === sessionId && record.kind === kind && record.phase === 'open') open.push(record);
    }
    return open;
  }
  question(event) {
    const kind = event.intent?.kind === 'plan-review' ? 'plan-review' : 'question';
    const title = kind === 'plan-review' ? '计划待审' : '需要回复';
    const incomingCallId = typeof event.callId === 'string' && event.callId !== '' ? event.callId : '';
    const turn = Number.isSafeInteger(event.turn) && event.turn > 0 ? { turn: event.turn } : {};
    // A profile plugin sees both the live `tool/call` (real callId) and the `user-questions/request`
    // waterfall (no source-proven callId). Those are one interaction, not two: merge only that
    // complementary pair. Never FIFO-bind two unlinked records or two different callIds — concurrent
    // requests can reverse, and that is why unlinked keys exist.
    const open = this.#openOf(event.sessionId, kind);
    if (open.length === 1) {
      const current = open[0];
      const currentLinked = !isUnlinkedKey(current.mergeKey);
      const incomingLinked = incomingCallId !== '';
      if (currentLinked !== incomingLinked) {
        if (incomingLinked) {
          const mergeKey = `question:${event.sessionId}:${incomingCallId}`;
          if (current.mergeKey !== mergeKey) {
            this.records.delete(current.mergeKey);
            current.mergeKey = mergeKey;
            this.records.set(mergeKey, current);
          }
        }
        return this.upsert({ kind, mergeKey: current.mergeKey, sessionId: event.sessionId, title, body: preferredQuestionBody(current, event.title), phase: 'open', ...turn });
      }
    }
    const callId = incomingCallId || `unlinked:${event.uniqueId || this.makeId()}`;
    return this.upsert({ kind, mergeKey: `question:${event.sessionId}:${callId}`, sessionId: event.sessionId, title, body: event.title, phase: 'open', ...turn });
  }
  settleQuestionKey(mergeKey, outcome = 'settled') {
    if (typeof mergeKey !== 'string') return null;
    const record = this.records.get(mergeKey);
    if (!record || record.phase !== 'open' || (record.kind !== 'question' && record.kind !== 'plan-review')) return null;
    record.phase = outcome === 'settled' ? 'settled' : 'expired';
    record.outcome = outcome;
    return record;
  }
  questionResult({ sessionId, callId, outcome = 'settled' }) {
    if (!callId) return null;
    return this.settleQuestionKey(`question:${sessionId}:${callId}`, outcome);
  }
  /**
   * At the end of a turn nothing can still be waiting on that session, so any record left open is a
   * leftover whose decision event we never saw. Expiring it here matters: a single stale open record
   * used to shadow every later notification (see the client toast queue).
   */
  expireOpenForSession(sessionId, endedTurn = Number.POSITIVE_INFINITY) {
    const expired = [];
    for (const record of this.records.values()) {
      if (record.sessionId !== sessionId || record.phase !== 'open') continue;
      // During a rebuild we only know which turns already ended; a record asked during a later turn
      // (or without a turn) is left alone so a live question is never closed by a restart.
      if (Number.isSafeInteger(record.turn) ? record.turn > endedTurn : endedTurn !== Number.POSITIVE_INFINITY) continue;
      record.phase = 'expired';
      record.outcome = 'expired';
      expired.push(record);
    }
    return expired;
  }
  turnEnd(event, options = {}) {
    const reason = isNotifiableEnd(event.reason) ? (typeof event.reason === 'string' ? event.reason : event.reason.kind) : undefined;
    const failed = reason === 'error';
    // A subagent turn is a subtask, not the main task: it stays silent unless the user opted into
    // subtask notifications. The label comes from the parent's `subagent/catalog` record.
    if (event.origin === 'subagent') {
      if (!isNotifiableEnd(event.reason) || options.subagentNotify !== true) return null;
      const label = event.label || options.label;
      const key = `subagent:${event.sessionId}:${event.turn}`;
      // A label is a title-grade hint, not an error detail: never let it overwrite the message an
      // earlier `agent/error` already delivered on this card.
      const body = failed
        ? (event.body || event.reason?.error?.message || (this.records.get(key)?.body ? undefined : label))
        : (label || event.body);
      return this.upsert({ kind: failed ? 'failed' : 'subagent-end', mergeKey: key, sessionId: event.sessionId, title: failed ? '子任务失败' : '子任务完成', body, phase: 'settled', outcome: reason, turn: event.turn });
    }
    // A goal that had to stop is not a completion, but it still ends the main task the human was
    // waiting on. Report the state and the supervisor/model reason instead of a green 任务完成.
    if (event.goalStop?.state === 'blocked') {
      // If an error already produced this turn's card, update that card instead of adding a second.
      const failKey = `fail:${event.sessionId}:${event.turn}`;
      const key = failed || this.records.has(failKey) ? failKey : `turn:${event.sessionId}:${event.turn}`;
      return this.upsert({ kind: 'failed', mergeKey: key, sessionId: event.sessionId, title: '任务受阻', body: event.goalStop.reason || event.body, phase: 'settled', outcome: 'blocked', turn: event.turn });
    }
    if (!isNotifiableEnd(event.reason)) return null;
    return this.upsert({ kind: failed ? 'failed' : 'completed', mergeKey: `${failed ? 'fail' : 'turn'}:${event.sessionId}:${event.turn}`, sessionId: event.sessionId, title: failed ? '运行失败' : '任务完成', body: event.body || event.reason?.error?.message, phase: 'settled', outcome: reason, turn: event.turn });
  }
  agentError(event, options = {}) {
    // A subtask failure shares its card identity with the `turn/end` that may follow, so the two
    // arrivals update one card instead of queueing two.
    if (options.subagent === true) {
      return this.upsert({ kind: 'failed', mergeKey: `subagent:${event.sessionId}:${event.turn}`, sessionId: event.sessionId, title: '子任务失败', body: event.message || event.error?.message || options.label || String(event.error || ''), phase: 'settled', outcome: 'error', turn: event.turn });
    }
    return this.upsert({ kind: 'failed', mergeKey: `fail:${event.sessionId}:${event.turn}`, sessionId: event.sessionId, title: '运行失败', body: event.message || event.error?.message || String(event.error || ''), phase: 'settled', outcome: 'error', turn: event.turn });
  }
}

export function validateRequest({ rejection, authenticated, originOK = true, bodyBytes = 0, limit = 16384, fields = {}, allowed = [] }) {
  if (rejection === undefined && authenticated === false) return 401;
  if (rejection === 401 || rejection === 403) return rejection;
  if (rejection !== undefined) return 403;
  if (!originOK) return 403;
  if (bodyBytes > limit || Object.keys(fields).some((key) => !allowed.includes(key))) return 400;
  return 200;
}

