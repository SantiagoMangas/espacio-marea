import { db, must, type Plan, type Student } from "@/lib/db";
import { addStudent, deleteStudent, toggleStudent } from "@/lib/actions";
import { btn, btnGhost, card, input, td, th } from "@/lib/ui";

export const dynamic = "force-dynamic";

export default async function Alumnos() {
  const [students, plans] = await Promise.all([
    db().from("students").select("*").order("full_name").then((r) => must<Student[]>(r as never)),
    db().from("plans").select("*").order("name").then((r) => must<Plan[]>(r as never)),
  ]);
  const planName = new Map(plans.map((p) => [p.id, p.name]));
  return (
    <div className="space-y-6">
      <section className={card}>
        <h2 className="mb-2 font-bold">Nuevo alumno</h2>
        <form action={addStudent} className="grid grid-cols-2 gap-2 md:grid-cols-5">
          <input name="full_name" placeholder="Nombre y apellido" className={input} required />
          <input name="dni" placeholder="DNI" inputMode="numeric" className={input} required />
          <input name="phone" placeholder="Teléfono" className={input} />
          <select name="plan_id" className={input}>
            <option value="">Sin plan</option>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <button className={btn}>Agregar</button>
        </form>
      </section>
      <section className={`${card} overflow-x-auto`}>
        <table className="w-full">
          <thead>
            <tr><th className={th}>Nombre</th><th className={th}>DNI</th><th className={th}>Plan</th><th className={th}>Estado</th><th /></tr>
          </thead>
          <tbody className="divide-y">
            {students.map((s) => (
              <tr key={s.id}>
                <td className={td}>{s.full_name}</td>
                <td className={td}>{s.dni}</td>
                <td className={td}>{planName.get(s.plan_id ?? -1) ?? "-"}</td>
                <td className={td}>{s.active ? "Activo" : "Baja"}</td>
                <td className={`${td} flex gap-2`}>
                  <form action={toggleStudent}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="active" value={String(s.active)} />
                    <button className={btnGhost}>{s.active ? "Dar de baja" : "Reactivar"}</button>
                  </form>
                  <form action={deleteStudent}>
                    <input type="hidden" name="id" value={s.id} />
                    <button className={btnGhost}>Borrar</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
