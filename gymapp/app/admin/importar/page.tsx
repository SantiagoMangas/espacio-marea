import { importStudents } from "@/lib/actions";
import { btn, card } from "@/lib/ui";

export default function Importar() {
  return (
    <section className={`${card} space-y-3`}>
      <h2 className="font-bold">Importar alumnos desde Excel</h2>
      <p className="text-sm text-slate-600">
        Pegá filas copiadas desde Excel o CSV con columnas: <code>nombre, dni, teléfono, plan</code> (el plan es
        opcional y debe coincidir con uno creado en Config). Si el DNI ya existe, se actualiza.
      </p>
      <form action={importStudents} className="space-y-3">
        <textarea
          name="csv"
          rows={10}
          required
          className="w-full rounded-lg border border-slate-300 p-3 font-mono text-sm"
          placeholder={"Ana Pérez,30111222,2234567890,3 veces por semana"}
        />
        <button className={btn}>Importar</button>
      </form>
    </section>
  );
}
