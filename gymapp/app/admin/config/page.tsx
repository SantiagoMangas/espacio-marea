import { db, getOpenPeriod, must, type Plan, type Staff } from "@/lib/db";
import { addPlan, addStaff, deletePlan, deleteStaff, setOpenPeriod } from "@/lib/actions";
import { btn, btnGhost, card, input } from "@/lib/ui";

export const dynamic = "force-dynamic";

export default async function Config() {
  const [staff, plans, period] = await Promise.all([
    db().from("staff").select("*").order("name").then((r) => must<Staff[]>(r as never)),
    db().from("plans").select("*").order("name").then((r) => must<Plan[]>(r as never)),
    getOpenPeriod(),
  ]);
  return (
    <div className="space-y-6">
      <section className={card}>
        <h2 className="mb-2 font-bold">Período abierto para anotarse</h2>
        <p className="mb-2 text-sm text-slate-600">Mes (AAAA-MM) en el que los alumnos eligen sus turnos.</p>
        <form action={setOpenPeriod} className="flex gap-2">
          <input name="period" defaultValue={period} pattern="\d{4}-\d{2}" className={input} />
          <button className={btn}>Guardar</button>
        </form>
      </section>

      <section className={card}>
        <h2 className="mb-2 font-bold">Profes</h2>
        <ul className="mb-3 divide-y">
          {staff.map((s) => (
            <li key={s.id} className="flex items-center justify-between py-2 text-sm">
              <span>{s.name} - ${s.hourly_cost}/hora</span>
              <form action={deleteStaff}>
                <input type="hidden" name="id" value={s.id} />
                <button className={btnGhost}>Borrar</button>
              </form>
            </li>
          ))}
        </ul>
        <form action={addStaff} className="flex flex-wrap gap-2">
          <input name="name" placeholder="Nombre" className={`${input} flex-1`} required />
          <input name="hourly_cost" type="number" step="any" placeholder="Costo por hora" className={`${input} w-40`} required />
          <button className={btn}>Agregar</button>
        </form>
      </section>

      <section className={card}>
        <h2 className="mb-2 font-bold">Planes</h2>
        <ul className="mb-3 divide-y">
          {plans.map((p) => (
            <li key={p.id} className="flex items-center justify-between py-2 text-sm">
              <span>{p.name} - ${p.monthly_price}/mes</span>
              <form action={deletePlan}>
                <input type="hidden" name="id" value={p.id} />
                <button className={btnGhost}>Borrar</button>
              </form>
            </li>
          ))}
        </ul>
        <form action={addPlan} className="flex flex-wrap gap-2">
          <input name="name" placeholder="Ej: 3 veces por semana" className={`${input} flex-1`} required />
          <input name="monthly_price" type="number" step="any" placeholder="Precio mensual" className={`${input} w-40`} required />
          <button className={btn}>Agregar</button>
        </form>
      </section>
    </div>
  );
}
