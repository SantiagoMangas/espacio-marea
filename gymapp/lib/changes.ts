import "server-only";
import { db, hhmm, selectAll, type SlotChange } from "@/lib/db";

const TZ = "America/Argentina/Buenos_Aires";

// Fecha y hora actuales en Argentina (el servidor puede estar en UTC).
export function nowAR() {
  const d = new Date();
  return {
    date: d.toLocaleDateString("en-CA", { timeZone: TZ }), // YYYY-MM-DD
    time: d.toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }), // HH:MM
  };
}

// La clase todavía no empezó: se puede avisar o deshacer.
export function isUpcoming(date: string, startTime: string) {
  const n = nowAR();
  return date > n.date || (date === n.date && hhmm(startTime) > n.time);
}

export function validDate(s: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
}

// 1 = lunes ... 7 = domingo
export function isoWeekday(date: string) {
  const d = new Date(`${date}T00:00:00Z`).getUTCDay();
  return d === 0 ? 7 : d;
}

export const fmtDate = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;

export function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const mondayOf = (date: string) => addDays(date, -(isoWeekday(date) - 1));

// Todas las fechas de un mes (YYYY-MM) que caen en ese día de la semana.
export function datesOfWeekday(period: string, weekday: number) {
  const out: string[] = [];
  for (let day = 1; day <= 31; day++) {
    const s = `${period}-${String(day).padStart(2, "0")}`;
    if (validDate(s) && isoWeekday(s) === weekday) out.push(s);
  }
  return out;
}

// Alumnos por franja en una fecha concreta:
// anotados del mes, menos los que avisaron que ese día no van o se pasan a otra franja,
// más los que se pasan a esta. Un aviso de alguien que ya no está anotado en la franja original se ignora.
export async function occupancyForDate(date: string) {
  const period = date.slice(0, 7);
  const [enrolls, changes] = await Promise.all([
    selectAll<{ student_id: number; slot_id: number }>(() =>
      db().from("enrollments").select("id,student_id,slot_id").eq("period", period),
    ),
    selectAll<SlotChange>(() => db().from("slot_changes").select("*").eq("class_date", date)),
  ]);
  const enrolled = new Set(enrolls.map((e) => `${e.student_id}:${e.slot_id}`));
  const count = new Map<number, number>();
  for (const e of enrolls) count.set(e.slot_id, (count.get(e.slot_id) ?? 0) + 1);
  for (const c of changes) {
    if (!enrolled.has(`${c.student_id}:${c.slot_id}`)) continue;
    count.set(c.slot_id, (count.get(c.slot_id) ?? 0) - 1);
    if (c.new_slot_id) count.set(c.new_slot_id, (count.get(c.new_slot_id) ?? 0) + 1);
  }
  return count;
}
