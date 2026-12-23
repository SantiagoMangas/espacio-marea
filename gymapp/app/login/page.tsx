import { redirect } from "next/navigation";
import { checkPassword, rateLimited, setAdminCookie } from "@/lib/auth";
import { headers } from "next/headers";
import { btn, card, input } from "@/lib/ui";

async function login(formData: FormData) {
  "use server";
  const ip = (await headers()).get("x-forwarded-for") ?? "local";
  if (rateLimited(`login:${ip}`, 5, 5 * 60_000)) redirect("/login?error=2");
  if (!checkPassword(String(formData.get("password") ?? ""))) redirect("/login?error=1");
  await setAdminCookie();
  redirect("/admin");
}

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-sm items-center p-4">
      <form action={login} className={`${card} w-full space-y-3`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Espacio Marea" className="mx-auto h-24 w-24 rounded-full" />
        <h1 className="text-center text-xl font-bold text-teal-700">Acceso administración</h1>
        <input name="password" type="password" placeholder="Contraseña" className={input} required />
        {error && (
          <p className="text-sm text-red-600">
            {error === "2" ? "Demasiados intentos, esperá unos minutos." : "Contraseña incorrecta."}
          </p>
        )}
        <button className={`${btn} w-full`}>Entrar</button>
      </form>
    </main>
  );
}
