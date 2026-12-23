import Link from "next/link";
import { redirect } from "next/navigation";
import { clearAdminCookie, requireAdmin } from "@/lib/auth";

async function logout() {
  "use server";
  await clearAdminCookie();
  redirect("/login");
}

const links = [
  ["/admin", "Ocupación"],
  ["/admin/alumnos", "Alumnos"],
  ["/admin/pagos", "Pagos"],
  ["/admin/horarios", "Horarios"],
  ["/admin/config", "Config"],
  ["/admin/importar", "Importar"],
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div>
      <header className="wave-bar">
        <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-2 p-3 text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="Espacio Marea" className="mr-2 h-12 w-12 rounded-full" />
          <span className="mr-3 text-lg font-bold">Espacio Marea</span>
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="rounded-full px-3 py-1 text-sm hover:bg-white/20">
              {label}
            </Link>
          ))}
          <form action={logout} className="ml-auto">
            <button className="text-sm underline">Salir</button>
          </form>
        </nav>
      </header>
      <div className="mx-auto max-w-5xl p-4">{children}</div>
    </div>
  );
}
