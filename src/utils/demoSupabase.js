/**
 * Cliente "falso" de Supabase para MODO DEMO (VITE_DEMO_MODE=true).
 * Todo vive en memoria con los datos de ejemplo: no toca la base real
 * y se reinicia al recargar la página. Sesión: admin de ejemplo.
 */
import {
  MOCK_USERS, MOCK_LABELS, MOCK_COLUMNS, MOCK_CARDS, MOCK_COMMENTS, MOCK_NOTIFICATIONS,
} from '../data/mockData';

const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const uid = () => (globalThis.crypto?.randomUUID?.() ?? `id-${Date.now()}-${Math.random()}`);

const db = {
  users: clone(MOCK_USERS),
  columns: clone(MOCK_COLUMNS),
  labels: clone(MOCK_LABELS),
  comments: clone(MOCK_COMMENTS),
  notifications: clone(MOCK_NOTIFICATIONS),
  attachments: [],
  card_subtasks: [],
  problem_reports: [],
  fix_requests: [],
  activity_log: [],
  pushSubscriptions: [],
  cards: MOCK_CARDS.map(({ assignees, labels, ...c }) => clone(c)),
  card_assignees: MOCK_CARDS.flatMap((c) => (c.assignees || []).map((userId) => ({ cardId: c.id, userId }))),
  card_labels: MOCK_CARDS.flatMap((c) => (c.labels || []).map((labelId) => ({ cardId: c.id, labelId }))),
};

const demoUser = db.users.find((u) => u.role === 'admin') || db.users[0];

let seq = 1;
const logActivity = (cardId, actionType, oldValue, newValue) =>
  db.activity_log.push({ id: seq++, cardId, actorId: demoUser.id, actionType, oldValue, newValue, createdAt: new Date().toISOString() });

// Historial de ejemplo (sintético, para ver las métricas)
{
  const order = db.columns.slice().sort((a, b) => a.position - b.position).map((c) => c.id);
  const DAY = 86400000;
  db.cards.forEach((card, i) => {
    let t = Date.now() - (40 + (i % 5) * 7) * DAY;
    db.activity_log.push({ id: seq++, cardId: card.id, actorId: demoUser.id, actionType: 'card_created', oldValue: null, newValue: { title: card.title }, createdAt: new Date(t).toISOString() });
    const target = Math.max(0, order.indexOf(card.columnId));
    for (let k = 0; k < target; k++) {
      t += (1 + ((i + k) % 4)) * DAY;
      db.activity_log.push({ id: seq++, cardId: card.id, actorId: demoUser.id, actionType: 'card_moved', oldValue: order[k], newValue: order[k + 1], createdAt: new Date(t).toISOString() });
    }
  });
}
let session = { user: { id: demoUser.id, email: demoUser.email } };
const listeners = new Set();
const demoMfa = { on: false, verified: false }; // en la demo, el código válido es 123456
const emit = (event) => listeners.forEach((cb) => cb(event, session));

class Query {
  constructor(table) {
    this.table = table;
    this.op = 'select';
    this.filters = [];
    this.orders = [];
    this.max = null;
    this.mode = 'many';
    this.opts = {};
  }
  select(_cols, opts) { this.opts = opts || {}; return this; }
  insert(v) { this.op = 'insert'; this.payload = v; return this; }
  update(v) { this.op = 'update'; this.payload = v; return this; }
  upsert(v, opts) { this.op = 'upsert'; this.payload = v; this.opts = opts || {}; return this; }
  delete() { this.op = 'delete'; return this; }
  eq(c, v) { this.filters.push((r) => r[c] === v); return this; }
  neq(c, v) { this.filters.push((r) => r[c] !== v); return this; }
  is(c, v) { this.filters.push((r) => (v === null ? r[c] == null : r[c] === v)); return this; }
  not(c, op, v) { if (op === 'is' && v === null) this.filters.push((r) => r[c] != null); return this; }
  in(c, vs) { this.filters.push((r) => vs.includes(r[c])); return this; }
  ilike(c, p) { const re = new RegExp(`^${String(p).replace(/%/g, '.*')}$`, 'i'); this.filters.push((r) => re.test(String(r[c] ?? ''))); return this; }
  filter(c, op, v) { return op === 'eq' ? this.eq(c, v) : this; }
  order(c, o) { this.orders.push([c, o?.ascending !== false]); return this; }
  limit(n) { this.max = n; return this; }
  single() { this.mode = 'single'; return this; }
  maybeSingle() { this.mode = 'maybe'; return this; }

  run() {
    const rows = (db[this.table] ||= []);
    const match = (r) => this.filters.every((f) => f(r));
    let out;
    if (this.op === 'insert' || this.op === 'upsert') {
      const list = Array.isArray(this.payload) ? this.payload : [this.payload];
      out = list.map((item) => {
        const row = { ...clone(item) };
        if (this.op === 'upsert' && this.opts.onConflict) {
          const i = rows.findIndex((r) => r[this.opts.onConflict] === row[this.opts.onConflict]);
          if (i >= 0) { rows[i] = { ...rows[i], ...row }; return rows[i]; }
        }
        if (['users', 'columns', 'labels', 'comments', 'cards', 'notifications', 'attachments', 'card_subtasks', 'problem_reports', 'fix_requests'].includes(this.table) && !row.id) row.id = uid();
        if (this.table === 'card_subtasks') row.createdBy = demoUser.id;
        if (this.table === 'problem_reports') { row.authorId = demoUser.id; row.status = 'new'; row.createdAt = new Date().toISOString(); }
        if (this.table === 'fix_requests') { row.createdBy = demoUser.id; row.status = 'pending'; row.createdAt = new Date().toISOString(); }
        rows.push(row);
        if (this.table === 'cards') logActivity(row.id, 'card_created', null, { title: row.title });
        if (this.table === 'card_assignees') {
          logActivity(row.cardId, 'assignee_added', null, { userId: row.userId });
          if (row.userId !== demoUser.id) {
            db.notifications.push({
              id: `notif-${uid()}`, userId: row.userId, type: 'assignment', isRead: false, createdAt: new Date().toISOString(),
              payload: { cardId: row.cardId, cardTitle: db.cards.find((c) => c.id === row.cardId)?.title, assignedBy: demoUser.fullName },
            });
          }
        }
        return row;
      });
    } else if (this.op === 'update') {
      out = rows.filter(match);
      out.forEach((r) => {
        if (this.table === 'cards' && this.payload.columnId && this.payload.columnId !== r.columnId) {
          logActivity(r.id, 'card_moved', r.columnId, this.payload.columnId);
        }
        Object.assign(r, clone(this.payload));
      });
    } else if (this.op === 'delete') {
      out = rows.filter(match);
      if (this.table === 'card_assignees') out.forEach((r) => logActivity(r.cardId, 'assignee_removed', { userId: r.userId }, null));
      db[this.table] = rows.filter((r) => !match(r));
    } else {
      out = rows.filter(match);
      this.orders.forEach(([c, asc]) => {
        out = [...out].sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1));
      });
      if (this.max != null) out = out.slice(0, this.max);
    }
    out = clone(out);
    if (this.opts.head) return { data: null, error: null, count: out.length };
    if (this.mode !== 'many') {
      if (out.length === 0 && this.mode === 'single') return { data: null, error: { message: 'No rows found' } };
      return { data: out[0] ?? null, error: null };
    }
    return { data: out, error: null, count: out.length };
  }
  then(resolve, reject) { return Promise.resolve(this.run()).then(resolve, reject); }
}

export const demoSupabase = {
  from: (table) => new Query(table),
  rpc: async (fn) => {
    if (fn === 'create_invitation') return { data: 'demo' + uid().replace(/-/g, ''), error: null };
    if (fn === 'purge_trash') {
      const before = db.cards.length + db.columns.length;
      db.cards = db.cards.filter((c) => !c.deletedAt);
      db.columns = db.columns.filter((c) => !c.deletedAt);
      return { data: before - db.cards.length - db.columns.length, error: null };
    }
    return { data: null, error: { message: 'No disponible en modo demo' } };
  },
  auth: {
    getSession: async () => ({ data: { session }, error: null }),
    onAuthStateChange: (cb) => {
      listeners.add(cb);
      return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } };
    },
    signInWithPassword: async () => {
      session = { user: { id: demoUser.id, email: demoUser.email } };
      emit('SIGNED_IN');
      return { data: { user: session.user, session }, error: null };
    },
    signOut: async () => { demoMfa.verified = false; session = null; emit('SIGNED_OUT'); return { error: null }; },
    mfa: {
      getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: demoMfa.on && demoMfa.verified ? 'aal2' : 'aal1', nextLevel: demoMfa.on ? 'aal2' : 'aal1' }, error: null }),
      listFactors: async () => ({ data: { totp: demoMfa.on ? [{ id: 'demo-factor', status: 'verified' }] : [], all: [] }, error: null }),
      enroll: async () => ({ data: { id: 'demo-factor', totp: { qr_code: '', secret: 'DEMOSECRETDEMOSECRET' } }, error: null }),
      challengeAndVerify: async ({ code }) => {
        if (code !== '123456') return { error: { message: 'invalid' } };
        demoMfa.on = true;
        demoMfa.verified = true;
        return { data: {}, error: null };
      },
      unenroll: async () => { demoMfa.on = false; return { data: {}, error: null }; },
    },
    resetPasswordForEmail: async () => ({ data: {}, error: null }),
    updateUser: async () => ({ data: {}, error: null }),
  },
  channel: () => {
    const ch = { on: () => ch, subscribe: () => ch };
    return ch;
  },
  removeChannel: () => {},
  storage: {
    from: () => ({
      upload: async () => ({ data: {}, error: null }),
      getPublicUrl: (name) => ({ data: { publicUrl: `https://demo.example/archivos/${name}` } }),
    }),
  },
  functions: { invoke: async () => ({ data: null, error: { message: 'No disponible en modo demo' } }) },
};
