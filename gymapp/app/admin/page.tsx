import { DAYS, db, getOpenPeriod, hhmm, must, selectAll, type Enrollment, type Slot, type Staff } from "@/lib/db";
import { btnGhost, card, input, td, th } from "@/lib/ui";
import { CambiosDeLaSemana } from "@/app/admin/cambios-semana";

export const dynamic = "force-dynamic";

const WEEKS_PER_MONTH = 4.33;
const money = (n: number) => `$${Math.round(n).toLocaleString("es-AR")}`;
const hours = (a: string, b: string) => {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return Math.max(0, (m(b) - m(a)) / 60);
};

export default async function Ocupacion({
  searchParams,
}: {
  searchParams: Promise<{ period?: string; sem?: string }>;
}) {
  const { period: p, sem } = await searchParams;
  const open = await getOpenPeriod();
  const period = p && /^\d{4}-\d{2}$/.test(p) ? p : open;

  const [slots, staff, enrolls, history] = await Promise.all([
    db().from("slots").select("*").order("weekday").order("start_time").then((r) => must<Slot[]>(r as never)),
    db().from("staff").select("*").then((r) => must<Staff[]>(r as never)),
    selectAll<Enrollment>(() => db().from("enrollments").select("*").eq("period", period)),
    selectAll<{ period: string; student_id: number }>(() => db().from("enrollments").select("id,period,student_id")),
  ]);
  const staffById = new Map(staff.map((s) => [s.id, s]));
  const count = new Map<number, number>();
  for (const e of enrolls) count.set(e.slot_id, (count.get(e.slot_id) ?? 0) + 1);
  const max = Math.max(1, ...count.values());

  // Heatmap: filas = hora de inicio, columnas = dia
  const times = [...new Set(slots.map((s) => hhmm(s.start_time)))].sort();
  const cell = (day: number, t: string) => slots.filter((s) => s.weekday === day && hhmm(s.start_time) === t);

  const rows = slots.map((s) => {
    const n = count.get(s.id) ?? 0;
    const cost = (staffById.get(s.staff_id ?? -1)?.hourly_cost ?? 0) * hours(s.start_time, s.end_time) * WEEKS_PER_MONTH;
    return { s, n, cost, perStudent: n ? cost / n : null };
  });

  // Tendencia: alumnos distintos por periodo
  const byPeriod = new Map<string, Set<number>>();
  for (const h of history) {
    if (!byPeriod.has(h.period)) byPeriod.set(h.period, new Set());
    byPeriod.get(h.period)!.add(h.student_id);
  }
  const trend = [...byPeriod.entries()].sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 6);

  return (
    <div className="space-y-6">
      <form className="flex items-end gap-2">
        <div>
          <label className="block text-sm">Mes</label>
          <input name="period" defaultValue={period} pattern="\d{4}-\d{2}" className={input} />
        </div>
        <button className={btnGhost}>Ver</button>
      </form>

      <section className={`${card} overflow-x-auto`}>
        <h2 className="mb-2 font-bold">Alumnos por franja ({period})</h2>
        {slots.length === 0 ? (
          <p className="text-sm text-slate-500">Cargá franjas en Horarios.</p>
        ) : (
          <table className="w-full text-center">
            <thead>
              <tr><th className={th}>Hora</th>{DAYS.slice(1, 7).map((d) => <th key={d} className={th}>{d.slice(0, 3)}</th>)}</tr>
            </thead>
            <tbody>
              {times.map((t) => (
                <tr key={t}>
                  <td className={`${td} font-medium`}>{t}</td>
                  {[1, 2, 3, 4, 5, 6].map((d) => {
                    const ss = cell(d, t);
                    const n = ss.reduce((a, s) => a + (count.get(s.id) ?? 0), 0);
                    return (
                      <td
                        key={d}
                        className={td}
                        style={ss.length ? { backgroundColor: `rgba(29,168,143,${0.08 + 0.8 * (n / max)})`, color: n / max > 0.55 ? "#fff" : undefined } : undefined}
                      >
                        {ss.length ? n : ""}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <CambiosDeLaSemana sem={sem} period={period} />

      <section className={`${card} overflow-x-auto`}>
        <h2 className="mb-1 font-bold">¿Rinde cada franja?</h2>
        <p className="mb-2 text-xs text-slate-500">Costo mensual estimado = costo/hora del profe x duración x {WEEKS_PER_MONTH} semanas.</p>
        <table className="w-full">
          <thead><tr><th className={th}>Franja</th><th className={th}>Profe</th><th className={th}>Alumnos</th><th className={th}>Costo mes</th><th className={th}>Costo/alumno</th></tr></thead>
          <tbody className="divide-y">
            {rows.map(({ s, n, cost, perStudent }) => (
              <tr key={s.id} className={n <= 3 ? "bg-coral-100" : ""}>
                <td className={td}>{DAYS[s.weekday]} {hhmm(s.start_time)}-{hhmm(s.end_time)}</td>
                <td className={td}>{staffById.get(s.staff_id ?? -1)?.name ?? "-"}</td>
                <td className={td}>{n}{s.capacity ? ` / ${s.capacity}` : ""}</td>
                <td className={td}>{money(cost)}</td>
                <td className={td}>{perStudent === null ? "sin alumnos" : money(perStudent)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-slate-500">Resaltado: 3 alumnos o menos.</p>
      </section>

      <section className={card}>
        <h2 className="mb-2 font-bold">Tendencia (alumnos anotados por mes)</h2>
        <ul className="text-sm">
          {trend.map(([per, set]) => (
            <li key={per} className="flex justify-between py-1"><span>{per}</span><span>{set.size}</span></li>
          ))}
          {!trend.length && <li className="text-slate-500">Sin datos todavía.</li>}
        </ul>
      </section>
    </div>
  );
}
