import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LoginForm } from "@/Components/auth/login-form";
import { BackToPortfolio } from "@/Components/dashboard/back-to-portfolio";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const { expired } = await searchParams;
  const sessionExpired = expired === "1";

  const supabase = await createClient();

  // Si ya hay sesión, no tiene sentido mostrar el formulario. Con ?expired=1
  // no se redirige: la sesión de Supabase sigue viva pero el panel la rechaza,
  // así que redirigir entraría en un bucle con /dashboard.
  if (supabase && !sessionExpired) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) redirect("/dashboard");
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-6 pb-24">
      <div className="w-full max-w-sm rounded-xl border border-gray-300 dark:border-gray-400 p-8">
        <h1 className="mb-1 text-xl font-bold">Private dashboard</h1>
        <p className="mb-6 text-sm text-gray-600 dark:text-gray-400">
          Sign in to view portfolio metrics.
        </p>

        {sessionExpired && (
          <p className="mb-4 rounded-md border border-amber-500/60 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">
            Your session expired after 30 minutes of inactivity. Sign in again.
          </p>
        )}

        {supabase ? (
          <LoginForm />
        ) : (
          <p className="text-sm text-red-400">
            Missing Supabase configuration. Set{" "}
            <code>NEXT_PUBLIC_SUPABASE_URL</code> and the publishable key in the
            environment.
          </p>
        )}
      </div>
      <BackToPortfolio />
    </main>
  );
}
