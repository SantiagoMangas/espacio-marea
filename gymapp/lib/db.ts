import "server-only";
import { createClient } from "@supabase/supabase-js";
import { demoClient } from "@/lib/demo-db";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = ReturnType<typeof createClient<any>>;
let client: Client | null = null;

export function db(): Client {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (process.env.DEMO_MODE === "true") {
      // Modo demo explicito: datos de ejemplo en memoria, no se guarda nada.
      client = demoClient;
    } else if (!url || !key) {
      throw new Error(
        "Faltan SUPABASE_URL y/o SUPABASE_SERVICE_ROLE_KEY. Completalas en .env.local (o usa DEMO_MODE=true solo para demos).",
      );
    } else {
      client = createClient(url, key, { auth: { persistSession: false } });
    }
  }
  return client as Client;
}

// Supabase devuelve como maximo 1000 filas por consulta. Esto pagina hasta traer todo.
// `build` debe devolver una consulta NUEVA en cada llamada.
export async function selectAll<T>(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  build: () => any,
): Promise<T[]> {
  const PAGE = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build().order("id").range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

export type Staff = { id: number; name: string; hourly_cost: number };
export type Plan = { id: number; name: string; monthly_price: number };
export type Student = {
  id: number;
  full_name: string;
  dni: string;
  phone: string | null;
  plan_id: number | null;
  active: boolean;
};
export type Slot = {
  id: number;
  weekday: number;
  start_time: string;
  end_time: string;
  staff_id: number | null;
  capacity: number | null;
};
export type Enrollment = { id: number; student_id: number; slot_id: number; period: string };
export type SlotChange = {
  id: number;
  student_id: number;
  slot_id: number;
  new_slot_id: number | null;
  class_date: string; // YYYY-MM-DD
  created_at?: string;
};
export type Payment = {
  id: number;
  student_id: number;
  period: string;
  amount: number;
  method: "transferencia" | "efectivo";
  note: string | null;
  paid_at: string;
};

export const DAYS = ["", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export const hhmm = (t: string) => t.slice(0, 5);

export function currentPeriod(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export async function getOpenPeriod(): Promise<string> {
  const { data } = await db().from("settings").select("value").eq("key", "open_period").maybeSingle();
  return (data as { value: string } | null)?.value ?? currentPeriod();
}

export function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return (res.data ?? ([] as unknown)) as T;
}
