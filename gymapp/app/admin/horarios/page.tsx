import { DAYS, db, hhmm, must, type Slot, type Staff } from "@/lib/db";
import { addSlot, deleteSlot } from "@/lib/actions";
import { btn, btnGhost, card, input } from "@/lib/ui";

export const dynamic = "force-dynamic";

export default async function Horarios() {
  const [slots, staff] = await Promise.all([
    db().from("slots").select("*").order("weekday").order("start_time").then((r) => must<Slot[]>(r as never)),
    db().from("staff").select("*").order("name").then((r) => must<Staff[]>(r as never)),
  ]);
  const staffName = new Map(staff.map((s) => [s.id, s.name]));
  return (
    <div className="space-y-6">
      <section className={card}>
        <h2 className="mb-2 font-bold">Nueva franja</h2>
        <form action={addSlot} className="grid grid-cols-2 gap-2 md:grid-cols-6">
          <select name="weekday" className={input} required>
            {DAYS.slice(1, 7).map((d, i) => (
              <option key={d} value={i + 1}>{d}</option>
            ))}
          </select>
          <input name="start_time" type="time" className={input} required />
          <input name="end_time" type="time" className={input} required />
          <select name="staff_id" className={input}>
            <option value="">Sin profe</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <input name="capacity" type="number" min="1" placeholder="Cupo (opc.)" className={input} />
          <button className={btn}>Agregar</button>
        </form>
      </section>
      <section className={card}>
        <h2 className="mb-2 font-bold">Franjas</h2>
        <ul className="divide-y">
          {slots.map((s) => (
            <li key={s.id} className="flex items-center justify-between py-2 text-sm">
              <span>
                {DAYS[s.weekday]} {hhmm(s.start_time)}-{hhmm(s.end_time)} | {staffName.get(s.staff_id ?? -1) ?? "Sin profe"}
                {s.capacity ? ` | cupo ${s.capacity}` : ""}
              </span>
              <form action={deleteSlot}>
                <input type="hidden" name="id" value={s.id} />
                <button className={btnGhost}>Borrar</button>
              </form>
            </li>
          ))}
          {!slots.length && <li className="py-2 text-sm text-slate-500">Todavía no hay franjas.</li>}
        </ul>
      </section>
    </div>
  );
}
