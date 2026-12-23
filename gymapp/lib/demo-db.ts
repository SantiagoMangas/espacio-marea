// Base en memoria con datos de ejemplo, usada cuando no hay Supabase configurado (modo demo).
/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;
type Store = Record<string, Row[]>;

const PK: Record<string, string> = { settings: "key" };
// Restricciones UNIQUE del esquema real (supabase/schema.sql)
const UNIQUE: Record<string, string[][]> = {
  students: [["dni"]],
  enrollments: [["student_id", "slot_id", "period"]],
  slot_changes: [["student_id", "slot_id", "class_date"]],
};

function seed(): Store {
  const period = new Date().toISOString().slice(0, 7);
  const names = [
    "Ana Pérez", "Lucía Gómez", "Martín Díaz", "Sofía Ruiz", "Julián Torres", "Camila Sosa",
    "Nicolás Vega", "Valentina Paz", "Tomás Luna", "Agustina Roca", "Franco Ledesma", "Micaela Ibarra",
    "Bruno Acosta", "Paula Herrera", "Matías Silva", "Rocío Medina",
  ];
  const students = names.map((full_name, i) => ({
    id: i + 1, full_name, dni: String(30000001 + i), phone: null, plan_id: (i % 3) + 1, active: true,
  }));
  const slots: Row[] = [];
  let sid = 1;
  const times: [string, string, number][] = [
    ["08:00", "09:00", 1], ["10:00", "11:00", 1], ["18:00", "19:00", 2], ["19:00", "20:00", 2], ["20:00", "21:00", 2],
  ];
  for (const wd of [1, 2, 3, 4, 5])
    for (const [s, e, st] of times) slots.push({ id: sid++, weekday: wd, start_time: s + ":00", end_time: e + ":00", staff_id: st, capacity: 10 });
  const enrollments: Row[] = [];
  let eid = 1;
  students.forEach((st, i) => {
    slots.forEach((sl, j) => {
      // Lunes y miércoles a la tarde con poca gente, resto más lleno
      const lowTarde = [1, 3].includes(sl.weekday) && sl.start_time >= "18:00";
      const pick = lowTarde ? (i + j) % 8 === 0 && i < 3 : (i * 7 + j * 3) % 5 < 2;
      if (pick) enrollments.push({ id: eid++, student_id: st.id, slot_id: sl.id, period });
    });
  });
  const payments = students.slice(0, 11).map((st, i) => ({
    id: i + 1, student_id: st.id, period, amount: [20000, 25000, 30000][st.plan_id! - 1],
    method: i % 2 ? "efectivo" : "transferencia", note: null, paid_at: new Date().toISOString().slice(0, 10),
  }));
  return {
    staff: [{ id: 1, name: "Profe Mañana", hourly_cost: 6000 }, { id: 2, name: "Profe Tarde", hourly_cost: 7000 }],
    plans: [
      { id: 1, name: "2 veces por semana", monthly_price: 20000 },
      { id: 2, name: "3 veces por semana", monthly_price: 25000 },
      { id: 3, name: "Libre", monthly_price: 30000 },
    ],
    students, slots, enrollments, payments,
    slot_changes: [],
    settings: [{ key: "open_period", value: period }],
  };
}

const g = globalThis as any;
const store = (): Store => (g.__demoStore ??= seed());
const counters = (): Record<string, number> => (g.__demoIds ??= {});

class Query implements PromiseLike<any> {
  private op: "select" | "insert" | "upsert" | "update" | "delete" = "select";
  private filters: ((r: Row) => boolean)[] = [];
  private orders: [string, boolean][] = [];
  private payload: any;
  private conflict?: string;
  private single = false;
  private rangeFrom?: number;
  private rangeTo?: number;
  constructor(private table: string) {}

  select() { return this; }
  insert(p: any) { this.op = "insert"; this.payload = p; return this; }
  upsert(p: any, o?: { onConflict?: string }) { this.op = "upsert"; this.payload = p; this.conflict = o?.onConflict; return this; }
  update(p: any) { this.op = "update"; this.payload = p; return this; }
  delete() { this.op = "delete"; return this; }
  eq(c: string, v: any) { this.filters.push((r) => r[c] === v); return this; }
  neq(c: string, v: any) { this.filters.push((r) => r[c] !== v); return this; }
  gte(c: string, v: any) { this.filters.push((r) => r[c] >= v); return this; }
  lte(c: string, v: any) { this.filters.push((r) => r[c] <= v); return this; }
  in(c: string, vs: any[]) { this.filters.push((r) => vs.includes(r[c])); return this; }
  range(from: number, to: number) { this.rangeFrom = from; this.rangeTo = to; return this; }
  order(c: string, o?: { ascending?: boolean }) { this.orders.push([c, o?.ascending !== false]); return this; }
  maybeSingle() { this.single = true; return this; }

  private nextId() {
    const c = counters();
    const rows = store()[this.table];
    c[this.table] = Math.max(c[this.table] ?? 0, ...rows.map((r) => r.id ?? 0)) + 1;
    return c[this.table];
  }

  private run() {
    const rows = (store()[this.table] ??= []);
    const match = (r: Row) => this.filters.every((f) => f(r));
    try {
      if (this.op === "insert" || this.op === "upsert") {
        const snapshot = rows.map((r) => ({ ...r }));
        const fail = (message: string) => {
          store()[this.table] = snapshot; // como Postgres: la sentencia es atomica
          return { data: null, error: { message } };
        };
        const list: Row[] = Array.isArray(this.payload) ? this.payload : [this.payload];
        const target = (this.conflict ?? PK[this.table] ?? "").split(",").map((c) => c.trim()).filter(Boolean);
        const same = (a: Row, b: Row, cols: string[]) => cols.every((c) => a[c] === b[c]);
        const touched: Row[] = [];
        for (const item of list) {
          const live = store()[this.table];
          const existing = this.op === "upsert" && target.length ? live.find((r) => same(r, item, target)) : undefined;
          if (existing) {
            if (touched.includes(existing)) return fail("ON CONFLICT DO UPDATE command cannot affect row a second time");
            Object.assign(existing, item);
            touched.push(existing);
            continue;
          }
          // restricciones unicas del esquema (excepto la que resuelve el upsert)
          for (const cols of UNIQUE[this.table] ?? []) {
            if (this.op === "upsert" && cols.join(",") === target.join(",")) continue;
            if (live.some((r) => same(r, item, cols))) return fail(`duplicate key value violates unique constraint (${cols.join(",")})`);
          }
          if (PK[this.table] && live.some((r) => r[PK[this.table]] === item[PK[this.table]]))
            return fail("duplicate key value violates primary key");
          const row = PK[this.table] ? { ...item } : { id: this.nextId(), ...item };
          live.push(row);
          touched.push(row);
        }
        return { data: null, error: null };
      }
      if (this.op === "update") {
        rows.filter(match).forEach((r) => Object.assign(r, this.payload));
        return { data: null, error: null };
      }
      if (this.op === "delete") {
        const keep = rows.filter((r) => !match(r));
        const removed = rows.filter(match);
        store()[this.table] = keep;
        // cascadas
        const ids = new Set(removed.map((r) => r.id));
        // on delete cascade
        const cascade: Record<string, [string, string][]> = {
          students: [["enrollments", "student_id"], ["payments", "student_id"], ["slot_changes", "student_id"]],
          slots: [["enrollments", "slot_id"], ["slot_changes", "slot_id"], ["slot_changes", "new_slot_id"]],
        };
        for (const [t, col] of cascade[this.table] ?? [])
          store()[t] = (store()[t] ??= []).filter((r) => !ids.has(r[col]));
        // on delete set null
        const setNull: Record<string, [string, string][]> = {
          staff: [["slots", "staff_id"]],
          plans: [["students", "plan_id"]],
        };
        for (const [t, col] of setNull[this.table] ?? [])
          store()[t].forEach((r) => { if (ids.has(r[col])) r[col] = null; });
        return { data: null, error: null };
      }
      let out = rows.filter(match).map((r) => ({ ...r }));
      for (const [c, asc] of [...this.orders].reverse())
        out = out.sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1));
      if (this.rangeFrom !== undefined) out = out.slice(this.rangeFrom, (this.rangeTo ?? 0) + 1);
      return { data: this.single ? (out[0] ?? null) : out, error: null };
    } catch (e) {
      return { data: null, error: { message: String(e) } };
    }
  }

  then<R1 = any, R2 = never>(ok?: ((v: any) => R1 | PromiseLike<R1>) | null, err?: ((e: any) => R2 | PromiseLike<R2>) | null) {
    return Promise.resolve(this.run()).then(ok, err);
  }
}

export const demoClient = { from: (t: string) => new Query(t) } as any;
