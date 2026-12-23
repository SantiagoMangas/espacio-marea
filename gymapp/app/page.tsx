import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { rateLimited } from "@/lib/auth";
import { DAYS, db, getOpenPeriod, hhmm, must, selectAll, type Slot, type Student } from "@/lib/db";
import { btn, card, input } from "@/lib/ui";
import { CambiosPuntuales } from "@/app/cambios";

export const dynamic = "force-dynamic";

async function clientKey(prefix: string) {
  const ip = (await headers()).get("x-forwarded-for") ?? "local";
  return `${prefix}:${ip}`;
}

async function findStudent(dni: string) {
  const { data } = await db().from("students").select("*").eq("dni", dni).eq("active", true).maybeSingle();
  return data as Student | null;
}

async function save(formData: FormData) {
  "use server";
  const dni = String(formData.get("dni") ?? "").replace(/\D/g, "");
  if (rateLimited(await clientKey("save"), 15)) redirect("/?error=limit");
  const student = await findStudent(dni);
  if (!student) redirect("/?error=dni");
  const period = await getOpenPeriod();
  const chosen = formData.getAll("slot").map(Number).filter(Boolean);

  const slots = must<Slot[]>((await db().from("slots").select("*")) as never);
  const valid = new Set(slots.map((s) => s.id));
  const ids = chosen.filter((c) => valid.has(c));

  // Cupos: contar ocupación de otros alumnos (paginado: Supabase corta en 1000 filas)
  const others = await selectAll<{ slot_id: number }>(() =>
    db().from("enrollments").select("id,slot_id").eq("period", period).neq("student_id", student.id),
  );
  const count = new Map<number, number>();
  for (const e of others) count.set(e.slot_id, (count.get(e.slot_id) ?? 0) + 1);
  for (const sid of ids) {
    const slot = slots.find((s) => s.id === sid)!;
    if (slot.capacity && (count.get(sid) ?? 0) >= slot.capacity) redirect(`/?dni=${dni}&error=full`);
  }

  // Sin borrar-y-reinsertar: primero se guardan las elegidas (upsert idempotente),
  // después se borran solo las que quitó. Si algo falla, no pierde su elección anterior.
  const mine = must<{ slot_id: number }[]>(
    (await db().from("enrollments").select("slot_id").eq("student_id", student.id).eq("period", period)) as never,
  );
  const removed = mine.map((m) => m.slot_id).filter((sid) => !ids.includes(sid));
  if (ids.length) {
    const { error } = await db()
      .from("enrollments")
      .upsert(ids.map((slot_id) => ({ student_id: student.id, slot_id, period })), {
        onConflict: "student_id,slot_id,period",
        ignoreDuplicates: true,
      });
    if (error) redirect(`/?dni=${dni}&error=save`);
  }
  if (removed.length) {
    const { error } = await db()
      .from("enrollments")
      .delete()
      .eq("student_id", student.id)
      .eq("period", period)
      .in("slot_id", removed);
    if (error) redirect(`/?dni=${dni}&error=save`);
  }
  redirect(`/?dni=${dni}&ok=1`);
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ dni?: string; error?: string; ok?: string; occ?: string; c?: string }>;
}) {
  const { dni: rawDni, error, ok, occ, c } = await searchParams;
  const dni = (rawDni ?? "").replace(/\D/g, "");
  let student: Student | null = null;
  let limited = error === "limit";
  if (dni) {
    if (rateLimited(await clientKey("lookup"), 20)) limited = true;
    else student = await findStudent(dni);
  }

  return (
    <main className="mx-auto max-w-md space-y-4 p-4">
      <div className="flex flex-col items-center gap-2 pt-4 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Espacio Marea" className="h-28 w-28 rounded-full" />
        <h1 className="text-2xl font-bold text-teal-700">Espacio Marea</h1>
        <p className="text-slate-600">Anotá los días y horarios en los que vas a venir.</p>
      </div>

      {limited && <p className="text-red-600">Demasiados intentos. Probá en un minuto.</p>}
      {(error === "dni" || (dni && !student && !limited)) && (
        <p className="text-red-600">No encontramos ese DNI. Consultá con tu profe.</p>
      )}
      {error === "full" && <p className="text-red-600">Alguna franja se llenó. Elegí otra.</p>}
      {error === "save" && <p className="text-red-600">No pudimos guardar. Probá de nuevo en un rato.</p>}

      {!student && (
        <form className={`${card} space-y-3`}>
          <label className="block text-sm font-medium">Tu DNI</label>
          <input name="dni" inputMode="numeric" className={input} placeholder="Sin puntos" required />
          <button className={`${btn} w-full`}>Continuar</button>
        </form>
      )}

      {student && (
        <>
          <Picker student={student} ok={ok === "1"} />
          <CambiosPuntuales student={student} occ={occ} code={c} />
        </>
      )}
    </main>
  );
}

async function Picker({ student, ok }: { student: Student; ok: boolean }) {
  const period = await getOpenPeriod();
  const [slots, enrolls] = await Promise.all([
    db().from("slots").select("*").order("weekday").order("start_time").then((r) => must<Slot[]>(r as never)),
    selectAll<{ slot_id: number; student_id: number }>(() =>
      db().from("enrollments").select("id,slot_id,student_id").eq("period", period),
    ),
  ]);
  const count = new Map<number, number>();
  const mine = new Set<number>();
  for (const e of enrolls) {
    count.set(e.slot_id, (count.get(e.slot_id) ?? 0) + 1);
    if (e.student_id === student.id) mine.add(e.slot_id);
  }
  const first = student.full_name.split(" ")[0];
  return (
    <form action={save} className={`${card} space-y-3`}>
      <input type="hidden" name="dni" value={student.dni} />
      <p className="font-medium">Hola {first}! Período: {period}</p>
      {ok && <p className="rounded-full bg-teal-50 px-4 py-2 text-teal-800">Guardado. Gracias!</p>}
      {DAYS.slice(1, 7).map((day, i) => {
        const daySlots = slots.filter((s) => s.weekday === i + 1);
        if (!daySlots.length) return null;
        return (
          <fieldset key={day}>
            <legend className="mt-2 font-semibold">{day}</legend>
            {daySlots.map((s) => {
              const full = !!s.capacity && (count.get(s.id) ?? 0) >= s.capacity && !mine.has(s.id);
              return (
                <label key={s.id} className={`flex items-center gap-3 py-2 ${full ? "opacity-40" : ""}`}>
                  <input type="checkbox" name="slot" value={s.id} defaultChecked={mine.has(s.id)} disabled={full} className="h-5 w-5" />
                  {hhmm(s.start_time)} a {hhmm(s.end_time)} {full && "(completo)"}
                </label>
              );
            })}
          </fieldset>
        );
      })}
      {!slots.length && <p className="text-slate-500">Todavía no hay horarios cargados.</p>}
      <button className={`${btn} w-full`}>Guardar</button>
    </form>
  );
}
