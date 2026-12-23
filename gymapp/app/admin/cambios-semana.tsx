import Link from "next/link";
import { DAYS, db, hhmm, must, selectAll, type Slot, type SlotChange, type Student } from "@/lib/db";
import { addDays, fmtDate, mondayOf, nowAR, validDate } from "@/lib/changes";

const linkCls =
  "inline-flex min-h-11 items-center rounded-xl border-2 border-turquesa bg-white px-4 text-sm font-semibold text-tinta hover:bg-turquesa-claro focus-visible:ring-2 focus-visible:ring-turquesa";

export async function CambiosDeLaSemana({ sem, period }: { sem?: string; period: string }) {
  const monday = mondayOf(sem && validDate(sem) ? sem : nowAR().date);
  const sunday = addDays(monday, 6);

  const [raw, slots] = await Promise.all([
    selectAll<SlotChange>(() =>
      db().from("slot_changes").select("*").gte("class_date", monday).lte("class_date", sunday),
    ),
    db().from("slots").select("*").then((r) => must<Slot[]>(r as never)),
  ]);

  // Ignorar avisos de alumnos que ya no están anotados en esa franja ese mes.
  const studentIds = [...new Set(raw.map((c) => c.student_id))];
  const periods = [...new Set(raw.map((c) => c.class_date.slice(0, 7)))];
  const [students, enrolls] = studentIds.length
    ? await Promise.all([
        db().from("students").select("id,full_name").in("id", studentIds).then((r) => must<Pick<Student, "id" | "full_name">[]>(r as never)),
        selectAll<{ student_id: number; slot_id: number; period: string }>(() =>
          db().from("enrollments").select("id,student_id,slot_id,period").in("student_id", studentIds).in("period", periods),
        ),
      ])
    : [[], []];
  const enrolled = new Set(enrolls.map((e) => `${e.student_id}:${e.slot_id}:${e.period}`));
  const name = new Map(students.map((s) => [s.id, s.full_name]));
  const slotById = new Map(slots.map((s) => [s.id, s]));
  const changes = raw
    .filter((c) => enrolled.has(`${c.student_id}:${c.slot_id}:${c.class_date.slice(0, 7)}`))
    .sort((a, b) => a.class_date.localeCompare(b.class_date) || a.id - b.id);

  const text = (s?: Slot) => (s ? `${hhmm(s.start_time)} a ${hhmm(s.end_time)}` : "?");
  const q = (sem: string) => `/admin?period=${period}&sem=${sem}`;

  return (
    <section
      aria-labelledby="cambios-semana"
      className="space-y-3 rounded-2xl border border-turquesa-claro bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,.08)]"
    >
      <h2 id="cambios-semana" className="text-xl font-bold text-tinta">Cambios de la semana</h2>
      <p className="text-sm text-gris">
        Del {fmtDate(monday)} al {fmtDate(sunday)}. Son avisos puntuales de los alumnos; el mapa de arriba sigue mostrando el mes normal.
      </p>
      <div className="flex gap-2">
        <Link href={q(addDays(monday, -7))} className={linkCls}>Semana anterior</Link>
        <Link href={q(addDays(monday, 7))} className={linkCls}>Semana siguiente</Link>
      </div>

      {changes.length === 0 ? (
        <p className="rounded-xl bg-turquesa-claro px-4 py-3 text-base text-tinta">
          No hay cambios avisados esta semana.
        </p>
      ) : (
        <ul className="space-y-2">
          {changes.map((c) => {
            const from = slotById.get(c.slot_id);
            const to = c.new_slot_id ? slotById.get(c.new_slot_id) : undefined;
            return (
              <li key={c.id} className="rounded-xl border border-turquesa-claro p-3 text-base text-tinta">
                <p className="font-bold">{name.get(c.student_id) ?? "Alumno"}</p>
                <p>
                  {from ? DAYS[from.weekday] : ""} {fmtDate(c.class_date)}: {text(from)}{" "}
                  {c.new_slot_id ? <>pasa a <strong>{text(to)}</strong></> : <strong>no viene</strong>}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
