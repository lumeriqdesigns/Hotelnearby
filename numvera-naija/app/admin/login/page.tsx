"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabase, supabaseConfigured } from "@/lib/supabase/client";

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const { error } = await createBrowserSupabase().auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) {
      setError("Email or password is wrong. Check both and try again.");
      return;
    }
    router.replace("/admin");
    router.refresh();
  }

  return (
    <main className="section">
      <div className="container max-w-md">
        <div className="card p-7">
          <h1 className="text-2xl font-extrabold">Admin sign in</h1>
          <p className="mt-2 text-sm muted">Manage blog posts, categories and images.</p>
          {!supabaseConfigured ? (
            <p className="mt-5 rounded-xl bg-gold-50 p-4 text-sm font-bold text-gold-600">
              Supabase is not connected yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your
              environment, then restart.
            </p>
          ) : (
            <form onSubmit={onSubmit} className="mt-6 space-y-4">
              <div>
                <label className="label" htmlFor="email">Email</label>
                <input id="email" type="email" required autoComplete="username" className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="password">Password</label>
                <input id="password" type="password" required autoComplete="current-password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              {error && <p role="alert" className="text-sm font-bold text-red-600">{error}</p>}
              <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
