import { DAYS, db, getOpenPeriod, hhmm, must, selectAll, type Slot, type SlotChange, type Student } from "@/lib/db";
import { datesOfWeekday, fmtDate, isUpcoming, occupancyForDate, validDate } from "@/lib/changes";
import { requestChange, undoChange } from "@/lib/changes-actions";

// Estilos de DESIGN: tarjetas 16px, inputs/botones 12px, chips 999px, objetivos tactiles >= 44px.
const cardCls = "rounded-2xl border border-turquesa-claro bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,.08)] space-y-3";
const labelCls = "block text-sm font-semibold text-tinta";
const selectCls =
  "min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-tinta focus:border-turquesa focus:outline-none focus-visible:ring-2 focus-visible:ring-turquesa";
const primaryCls =
  "min-h-11 w-full rounded-xl bg-teal-700 px-4 text-base font-bold text-white transition-colors duration-150 hover:bg-teal-800 focus-visible:ring-2 focus-visible:ring-turquesa focus-visible:ring-offset-2 motion-reduce:transition-none";
const secondaryCls =
  "min-h-11 w-full rounded-xl border-2 border-turquesa bg-white px-4 text-base font-semibold text-tinta transition-colors duration-150 hover:bg-turquesa-claro focus-visible:ring-2 focus-visible:ring-turquesa focus-visible:ring-offset-2 motion-reduce:transition-none";
const chipCls =
  "flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-full border-2 border-turquesa bg-white px-4 py-2 text-base text-tinta transition-colors duration-150 peer-checked:bg-turquesa peer-checked:font-bold peer-focus-visible:ring-2 peer-focus-visible:ring-tinta peer-focus-visible:ring-offset-2 motion-reduce:transition-none";

const MESSAGES: Record<string, { ok: boolean; text: string }> = {
  ok: { ok: true, text: "¡Listo! Avisamos el cambio. Tus horarios del mes quedaron como estaban." },
  undone: { ok: true, text: "Listo, deshicimos el aviso. Vas a tu horario de siempre." },
  full: { ok: false, text: "Esa franja se llenó para ese día. Elegí otra o avisá que no vas." },
  past: { ok: false, text: "Esa clase ya empezó o pasó, así que no se puede cambiar." },
  same: { ok: false, text: "Ya vas a esa franja ese día. Elegí otra." },
  dup: { ok: false, text: "Ya avisaste un cambio para esa clase. Deshacelo abajo si querés cambiarlo." },
  notenrolled: { ok: false, text: "Esa clase no está en tu elección del mes." },
  invalid: { ok: false, text: "Algo no coincidió con esa clase. Probá de nuevo." },
  err: { ok: false, text: "No pudimos guardar el aviso. Probá de nuevo en un rato." },
};

const slotText = (s: Slot) => `${hhmm(s.start_time)} a ${hhmm(s.end_time)}`;

export async function CambiosPuntuales({
  student,
  occ,
  code,
}: {
  student: Student;
  occ?: string;
  code?: string;
}) {
  const period = await getOpenPeriod();
  const [slots, mine, changes] = await Promise.all([
    db().from("slots").select("*").order("weekday").order("start_time").then((r) => must<Slot[]>(r as never)),
    db().from("enrollments").select("slot_id").eq("student_id", student.id).eq("period", period)
      .then((r) => must<{ slot_id: number }[]>(r as never)),
    selectAll<SlotChange>(() =>
      db().from("slot_changes").select("*").eq("student_id", student.id)
        .gte("class_date", `${period}-01`).lte("class_date", `${period}-31`),
    ),
  ]);
  const slotById = new Map(slots.map((s) => [s.id, s]));
  const mineIds = new Set(mine.map((m) => m.slot_id));
  const changedKey = new Set(changes.map((c) => `${c.slot_id}|${c.class_date}`));

  // Clases del mes que todavía se pueden cambiar
  const occurrences = slots
    .filter((s) => mineIds.has(s.id))
    .flatMap((s) => datesOfWeekday(period, s.weekday).map((date) => ({ s, date })))
    .filter(({ s, date }) => isUpcoming(date, s.start_time) && !changedKey.has(`${s.id}|${date}`))
    .sort((a, b) => (a.date + a.s.start_time).localeCompare(b.date + b.s.start_time));

  // Paso 2: franjas disponibles ese día
  let picked: { s: Slot; date: string } | null = null;
  if (occ) {
    const [sid, date] = occ.split("|");
    if (validDate(date)) picked = occurrences.find((o) => o.s.id === Number(sid) && o.date === date) ?? null;
  }
  let options: { s: Slot; left: number | null; full: boolean }[] = [];
  if (picked) {
    const counts = await occupancyForDate(picked.date);
    options = slots
      .filter((s) => s.weekday === picked!.s.weekday && s.id !== picked!.s.id && !mineIds.has(s.id))
      .filter((s) => isUpcoming(picked!.date, s.start_time))
      .map((s) => {
        const left = s.capacity ? s.capacity - (counts.get(s.id) ?? 0) : null;
        return { s, left, full: left !== null && left <= 0 };
      });
  }

  const msg = code ? MESSAGES[code] : undefined;
  const sortedChanges = [...changes].sort((a, b) => a.class_date.localeCompare(b.class_date));

  return (
    <section aria-labelledby="cambios-titulo" className={cardCls}>
      <h2 id="cambios-titulo" className="text-xl font-bold text-tinta">Cambiar una clase puntual</h2>
      <p className="text-sm text-gris">
        ¿Un día no podés ir o te queda mejor otro horario? Avisanos acá. Tus horarios del mes no cambian.
      </p>

      {msg && (
        <p
          role="status"
          className={`rounded-xl border px-4 py-3 text-base text-tinta ${msg.ok ? "border-turquesa bg-turquesa-claro" : "border-coral bg-coral-claro"}`}
        >
          {msg.ok ? "" : "Ojo: "}
          {msg.text}
        </p>
      )}

      {mineIds.size === 0 ? (
        <p className="rounded-xl bg-turquesa-claro px-4 py-3 text-base text-tinta">
          Primero anotate en tus horarios del mes. Después vas a poder avisar cambios puntuales.
        </p>
      ) : occurrences.length === 0 ? (
        <p className="rounded-xl bg-turquesa-claro px-4 py-3 text-base text-tinta">
          No te quedan clases este mes para cambiar.
        </p>
      ) : (
        <form className="space-y-3">
          <input type="hidden" name="dni" value={student.dni} />
          <div>
            <label htmlFor="occ" className={labelCls}>¿Qué clase querés cambiar?</label>
            <select id="occ" name="occ" defaultValue={picked ? `${picked.s.id}|${picked.date}` : ""} required className={selectCls}>
              <option value="" disabled>Elegí una clase...</option>
              {occurrences.map(({ s, date }) => (
                <option key={`${s.id}|${date}`} value={`${s.id}|${date}`}>
                  {DAYS[s.weekday]} {fmtDate(date)} · {slotText(s)}
                </option>
              ))}
            </select>
          </div>
          <button className={secondaryCls}>Ver opciones</button>
        </form>
      )}

      {picked && (
        <form action={requestChange} className="space-y-3 rounded-xl bg-turquesa-claro p-3">
          <input type="hidden" name="dni" value={student.dni} />
          <input type="hidden" name="slot_id" value={picked.s.id} />
          <input type="hidden" name="date" value={picked.date} />
          <fieldset className="space-y-2">
            <legend className="mb-2 text-base font-semibold text-tinta">
              {DAYS[picked.s.weekday]} {fmtDate(picked.date)}: ¿qué hacés con tu clase de {slotText(picked.s)}?
            </legend>
            {options.map(({ s, left, full }) => (
              <label key={s.id} className="block">
                <input type="radio" name="target" value={s.id} required disabled={full} className="peer sr-only" />
                <span className={`${chipCls} ${full ? "cursor-not-allowed !border-slate-300 text-gris peer-checked:!bg-white" : ""}`}>
                  <span className={full ? "line-through" : ""}>Voy de {slotText(s)}</span>
                  {full ? (
                    <span className="rounded-full bg-coral-claro px-2 py-0.5 text-sm font-bold text-tinta">Completo</span>
                  ) : left !== null ? (
                    <span className="text-sm">{left === 1 ? "Queda 1 lugar" : `Quedan ${left} lugares`}</span>
                  ) : null}
                </span>
              </label>
            ))}
            <label className="block">
              <input type="radio" name="target" value="none" required className="peer sr-only" />
              <span className={chipCls}>No voy esa semana</span>
            </label>
          </fieldset>
          {options.length === 0 && (
            <p className="text-sm text-gris">No hay otras franjas ese día, pero podés avisar que no vas.</p>
          )}
          <button className={primaryCls}>Avisar el cambio</button>
        </form>
      )}

      <div>
        <h3 className="mb-2 text-lg font-bold text-tinta">Tus avisos de este mes</h3>
        {sortedChanges.length === 0 ? (
          <p className="text-base text-gris">Todavía no avisaste ningún cambio.</p>
        ) : (
          <ul className="space-y-2">
            {sortedChanges.map((c) => {
              const from = slotById.get(c.slot_id);
              const to = c.new_slot_id ? slotById.get(c.new_slot_id) : null;
              if (!from) return null;
              const upcoming = isUpcoming(c.class_date, from.start_time);
              return (
                <li key={c.id} className="space-y-2 rounded-xl border border-turquesa-claro p-3">
                  <p className="text-base text-tinta">
                    <strong>{DAYS[from.weekday]} {fmtDate(c.class_date)}</strong>: {slotText(from)}{" "}
                    {to ? <>pasa a <strong>{slotText(to)}</strong></> : <strong>no vas</strong>}
                  </p>
                  {upcoming ? (
                    <form action={undoChange}>
                      <input type="hidden" name="dni" value={student.dni} />
                      <input type="hidden" name="id" value={c.id} />
                      <button
                        className={secondaryCls}
                        aria-label={`Deshacer el aviso del ${DAYS[from.weekday]} ${fmtDate(c.class_date)}`}
                      >
                        Deshacer
                      </button>
                    </form>
                  ) : (
                    <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-sm text-gris">Ya pasó</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
