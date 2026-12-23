import Link from "next/link";
import { currentPeriod, db, must, type Payment, type Plan, type Student } from "@/lib/db";
import { addPayment, deletePayment } from "@/lib/actions";
import { btn, btnGhost, card, input, td, th } from "@/lib/ui";

export const dynamic = "force-dynamic";

const money = (n: number) => `$${Math.round(n).toLocaleString("es-AR")}`;

export default async function Pagos({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  const { period: p } = await searchParams;
  const period = p && /^\d{4}-\d{2}$/.test(p) ? p : currentPeriod();
  const [students, plans, payments] = await Promise.all([
    db().from("students").select("*").eq("active", true).order("full_name").then((r) => must<Student[]>(r as never)),
    db().from("plans").select("*").then((r) => must<Plan[]>(r as never)),
    db().from("payments").select("*").eq("period", period).order("paid_at", { ascending: false }).then((r) => must<Payment[]>(r as never)),
  ]);
  const plan = new Map(plans.map((x) => [x.id, x]));
  const name = new Map(students.map((s) => [s.id, s.full_name]));
  const paidBy = new Map<number, number>();
  for (const x of payments) paidBy.set(x.student_id, (paidBy.get(x.student_id) ?? 0) + Number(x.amount));

  const today = new Date();
  const isPast = period < currentPeriod() || (period === currentPeriod() && today.getDate() > 10);
  const total = payments.reduce((a, x) => a + Number(x.amount), 0);
  const byMethod = (m: string) => payments.filter((x) => x.method === m).reduce((a, x) => a + Number(x.amount), 0);

  const rows = students.map((s) => {
    const due = Number(plan.get(s.plan_id ?? -1)?.monthly_price ?? 0);
    const paid = paidBy.get(s.id) ?? 0;
    const status = paid > 0 && paid >= due ? "Pagó" : paid > 0 ? "Parcial" : isPast ? "Vencido" : "Debe";
    return { s, due, paid, status };
  });
  const color: Record<string, string> = {
    Pagó: "text-green-700",
    Parcial: "text-amber-600",
    Debe: "text-slate-600",
    Vencido: "text-red-600",
  };

  return (
    <div className="space-y-6">
      <form className="flex items-end gap-2">
        <div>
          <label className="block text-sm">Mes</label>
          <input name="period" defaultValue={period} pattern="\d{4}-\d{2}" className={input} />
        </div>
        <button className={btnGhost}>Ver</button>
        <Link href={`/admin/pagos/export?period=${period}`} className={`${btnGhost} ml-auto`}>Exportar CSV</Link>
      </form>

      <div className="grid grid-cols-3 gap-3">
        <div className={card}><div className="text-xs text-slate-500">Ingresos {period}</div><div className="text-xl font-bold">{money(total)}</div></div>
        <div className={card}><div className="text-xs text-slate-500">Transferencia</div><div className="text-xl font-bold">{money(byMethod("transferencia"))}</div></div>
        <div className={card}><div className="text-xs text-slate-500">Efectivo</div><div className="text-xl font-bold">{money(byMethod("efectivo"))}</div></div>
      </div>

      <section className={card}>
        <h2 className="mb-2 font-bold">Registrar pago</h2>
        <form action={addPayment} className="grid grid-cols-2 gap-2 md:grid-cols-6">
          <select name="student_id" className={`${input} col-span-2`} required>
            <option value="">Alumno...</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.full_name}</option>
            ))}
          </select>
          <input type="hidden" name="period" value={period} />
          <input name="amount" type="number" step="any" placeholder="Monto" className={input} required />
          <select name="method" className={input}>
            <option value="transferencia">Transferencia</option>
            <option value="efectivo">Efectivo</option>
          </select>
          <input name="paid_at" type="date" defaultValue={today.toISOString().slice(0, 10)} className={input} />
          <input name="note" placeholder="Nota" className={input} />
          <button className={`${btn} col-span-2 md:col-span-6`}>Guardar pago</button>
        </form>
      </section>

      <section className={`${card} overflow-x-auto`}>
        <h2 className="mb-2 font-bold">Estado de {period}</h2>
        <table className="w-full">
          <thead><tr><th className={th}>Alumno</th><th className={th}>Corresponde</th><th className={th}>Pagado</th><th className={th}>Estado</th></tr></thead>
          <tbody className="divide-y">
            {rows.map(({ s, due, paid, status }) => (
              <tr key={s.id}>
                <td className={td}>{s.full_name}</td>
                <td className={td}>{money(due)}</td>
                <td className={td}>{money(paid)}</td>
                <td className={`${td} font-medium ${color[status]}`}>{status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className={card}>
        <h2 className="mb-2 font-bold">Pagos del mes</h2>
        <ul className="divide-y">
          {payments.map((x) => (
            <li key={x.id} className="flex items-center justify-between py-2 text-sm">
              <span>{x.paid_at} | {name.get(x.student_id) ?? "Alumno dado de baja"} | {money(Number(x.amount))} | {x.method}{x.note ? ` | ${x.note}` : ""}</span>
              <form action={deletePayment}>
                <input type="hidden" name="id" value={x.id} />
                <button className={btnGhost}>Borrar</button>
              </form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
