"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const n = (f: FormData, k: string) => Number(s(f, k).replace(",", ".")) || 0;
const id = (f: FormData) => Number(s(f, "id"));

async function check(res: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await res;
  if (error) throw new Error(error.message);
}

// ---- Staff / planes / config
export async function addStaff(f: FormData) {
  await requireAdmin();
  await check(db().from("staff").insert({ name: s(f, "name"), hourly_cost: n(f, "hourly_cost") }));
  revalidatePath("/admin", "layout");
}
export async function deleteStaff(f: FormData) {
  await requireAdmin();
  await check(db().from("staff").delete().eq("id", id(f)));
  revalidatePath("/admin", "layout");
}
export async function addPlan(f: FormData) {
  await requireAdmin();
  await check(db().from("plans").insert({ name: s(f, "name"), monthly_price: n(f, "monthly_price") }));
  revalidatePath("/admin", "layout");
}
export async function deletePlan(f: FormData) {
  await requireAdmin();
  await check(db().from("plans").delete().eq("id", id(f)));
  revalidatePath("/admin", "layout");
}
export async function setOpenPeriod(f: FormData) {
  await requireAdmin();
  const period = s(f, "period");
  if (!/^\d{4}-\d{2}$/.test(period)) throw new Error("Período inválido");
  await check(db().from("settings").upsert({ key: "open_period", value: period }));
  revalidatePath("/", "layout");
}

// ---- Horarios
export async function addSlot(f: FormData) {
  await requireAdmin();
  const cap = s(f, "capacity");
  await check(
    db().from("slots").insert({
      weekday: n(f, "weekday"),
      start_time: s(f, "start_time"),
      end_time: s(f, "end_time"),
      staff_id: s(f, "staff_id") ? n(f, "staff_id") : null,
      capacity: cap ? Number(cap) : null,
    }),
  );
  revalidatePath("/admin", "layout");
}
export async function deleteSlot(f: FormData) {
  await requireAdmin();
  await check(db().from("slots").delete().eq("id", id(f)));
  revalidatePath("/admin", "layout");
}

// ---- Alumnos
export async function addStudent(f: FormData) {
  await requireAdmin();
  await check(
    db().from("students").insert({
      full_name: s(f, "full_name"),
      dni: s(f, "dni").replace(/\D/g, ""),
      phone: s(f, "phone") || null,
      plan_id: s(f, "plan_id") ? n(f, "plan_id") : null,
    }),
  );
  revalidatePath("/admin", "layout");
}
export async function toggleStudent(f: FormData) {
  await requireAdmin();
  await check(db().from("students").update({ active: s(f, "active") !== "true" }).eq("id", id(f)));
  revalidatePath("/admin", "layout");
}
export async function deleteStudent(f: FormData) {
  await requireAdmin();
  await check(db().from("students").delete().eq("id", id(f)));
  revalidatePath("/admin", "layout");
}

// ---- Pagos
export async function addPayment(f: FormData) {
  await requireAdmin();
  const method = s(f, "method") === "efectivo" ? "efectivo" : "transferencia";
  await check(
    db().from("payments").insert({
      student_id: n(f, "student_id"),
      period: s(f, "period"),
      amount: n(f, "amount"),
      method,
      note: s(f, "note") || null,
      paid_at: s(f, "paid_at") || new Date().toISOString().slice(0, 10),
    }),
  );
  revalidatePath("/admin/pagos");
}
export async function deletePayment(f: FormData) {
  await requireAdmin();
  await check(db().from("payments").delete().eq("id", id(f)));
  revalidatePath("/admin/pagos");
}

// ---- Importar CSV: full_name,dni,phone,plan
export async function importStudents(f: FormData) {
  await requireAdmin();
  const text = s(f, "csv");
  const { data: plans } = await db().from("plans").select("id,name");
  const planMap = new Map(((plans ?? []) as { id: number; name: string }[]).map((p) => [p.name.toLowerCase(), p.id]));
  const parsed = text
    .split(/\r?\n/)
    .map((l) => l.split(/[;,\t]/).map((c) => c.trim()))
    .filter((c) => c.length >= 2 && c[0] && c[1] && !/^(nombre|full_name)$/i.test(c[0]))
    .map((c) => ({
      full_name: c[0],
      dni: c[1].replace(/\D/g, ""),
      phone: c[2] || null,
      plan_id: c[3] ? (planMap.get(c[3].toLowerCase()) ?? null) : null,
    }))
    .filter((r) => r.dni);
  // Postgres rechaza un upsert con el mismo DNI dos veces en un lote: se queda la última fila.
  const rows = [...new Map(parsed.map((r) => [r.dni, r])).values()];
  if (rows.length) await check(db().from("students").upsert(rows, { onConflict: "dni" }));
  revalidatePath("/admin", "layout");
}
