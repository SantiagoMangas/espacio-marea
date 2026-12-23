"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { rateLimited } from "@/lib/auth";
import { db, getOpenPeriod, must, type Slot, type SlotChange, type Student } from "@/lib/db";
import { isoWeekday, isUpcoming, occupancyForDate, validDate } from "@/lib/changes";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

async function ip() {
  return (await headers()).get("x-forwarded-for") ?? "local";
}

function back(dni: string, code: string): never {
  redirect(`/?dni=${dni}&c=${code}`);
}

async function studentByDni(dni: string) {
  const { data } = await db().from("students").select("*").eq("dni", dni).eq("active", true).maybeSingle();
  return data as Student | null;
}

export async function requestChange(f: FormData) {
  const dni = str(f, "dni").replace(/\D/g, "");
  if (rateLimited(`chg:${await ip()}`, 15)) redirect("/?error=limit");
  const student = await studentByDni(dni);
  if (!student) redirect("/?error=dni");

  const period = await getOpenPeriod();
  const slotId = Number(str(f, "slot_id"));
  const date = str(f, "date");
  const target = str(f, "target"); // "none" o id de franja

  if (!validDate(date) || date.slice(0, 7) !== period) back(dni, "invalid");
  const slots = must<Slot[]>((await db().from("slots").select("*")) as never);
  const orig = slots.find((s) => s.id === slotId);
  if (!orig || isoWeekday(date) !== orig.weekday) back(dni, "invalid");
  if (!isUpcoming(date, orig.start_time)) back(dni, "past");

  const enrolled = await db()
    .from("enrollments").select("id")
    .eq("student_id", student.id).eq("slot_id", slotId).eq("period", period).maybeSingle();
  if (!enrolled.data) back(dni, "notenrolled");

  const existing = await db()
    .from("slot_changes").select("id,new_slot_id")
    .eq("student_id", student.id).eq("class_date", date);
  if (existing.error) back(dni, "err");
  const sameDay = (existing.data ?? []) as Pick<SlotChange, "id" | "new_slot_id">[];

  let newId: number | null = null;
  if (target !== "none") {
    newId = Number(target);
    const ns = slots.find((s) => s.id === newId);
    if (!ns || ns.id === orig.id || ns.weekday !== orig.weekday) back(dni, "invalid");
    if (!isUpcoming(date, ns.start_time)) back(dni, "past");

    // No tiene sentido pasarse a una franja a la que ya va ese día.
    const already = await db()
      .from("enrollments").select("id")
      .eq("student_id", student.id).eq("slot_id", newId).eq("period", period).maybeSingle();
    if (already.data || sameDay.some((c) => c.new_slot_id === newId)) back(dni, "same");

    const occ = await occupancyForDate(date);
    if (ns.capacity && (occ.get(newId) ?? 0) >= ns.capacity) back(dni, "full");
  }

  const dup = await db()
    .from("slot_changes").select("id")
    .eq("student_id", student.id).eq("slot_id", slotId).eq("class_date", date).maybeSingle();
  if (dup.data) back(dni, "dup");

  const { error } = await db()
    .from("slot_changes")
    .insert({ student_id: student.id, slot_id: slotId, new_slot_id: newId, class_date: date });
  if (error) back(dni, "err");
  back(dni, "ok");
}

export async function undoChange(f: FormData) {
  const dni = str(f, "dni").replace(/\D/g, "");
  if (rateLimited(`chg:${await ip()}`, 15)) redirect("/?error=limit");
  const student = await studentByDni(dni);
  if (!student) redirect("/?error=dni");

  const id = Number(str(f, "id"));
  const { data } = await db()
    .from("slot_changes").select("*").eq("id", id).eq("student_id", student.id).maybeSingle();
  const change = data as SlotChange | null;
  if (!change) back(dni, "invalid");

  const { data: slot } = await db().from("slots").select("*").eq("id", change.slot_id).maybeSingle();
  if (!slot || !isUpcoming(change.class_date, (slot as Slot).start_time)) back(dni, "past");

  const { error } = await db().from("slot_changes").delete().eq("id", id).eq("student_id", student.id);
  if (error) back(dni, "err");
  back(dni, "undone");
}
