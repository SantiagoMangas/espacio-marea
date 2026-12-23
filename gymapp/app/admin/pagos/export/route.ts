import { isAdmin } from "@/lib/auth";
import { db, type Payment, type Student } from "@/lib/db";

const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export async function GET(req: Request) {
  if (!(await isAdmin())) return new Response("No autorizado", { status: 401 });
  const period = new URL(req.url).searchParams.get("period") ?? "";
  if (!/^\d{4}-\d{2}$/.test(period)) return new Response("Período inválido", { status: 400 });
  const [{ data: pays }, { data: studs }] = await Promise.all([
    db().from("payments").select("*").eq("period", period).order("paid_at"),
    db().from("students").select("id,full_name,dni"),
  ]);
  const byId = new Map(((studs ?? []) as Student[]).map((s) => [s.id, s]));
  const lines = ["fecha,alumno,dni,monto,metodo,nota"];
  for (const p of (pays ?? []) as Payment[]) {
    const s = byId.get(p.student_id);
    lines.push([p.paid_at, s?.full_name, s?.dni, p.amount, p.method, p.note].map(q).join(","));
  }
  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pagos-${period}.csv"`,
    },
  });
}
