import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

export default function AuthGate() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, session) => {
        setSession(session);
        setLoading(false);
      });

    return () => subscription.unsubscribe();
  }, []);

  async function signIn(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: String(form.get("email")),
        password: String(form.get("password")),
      });

      if (error) throw error;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setError("");

    try {
      const { error } = await supabase.auth.signOut({
        scope: "local",
      });
      if (error) throw error;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-out failed");
    } finally {
      setBusy(false);
    }
  }

  const button = "w-full bg-brand-orange text-white border-2 border-brand-dark py-3 font-bold disabled:opacity-50";
  const input = "w-full bg-brand-cream border-2 border-brand-dark p-3 mt-1";

  return (
    <main className="min-h-svh w-full flex items-center justify-center bg-brand-cream p-6">
      <section className="w-full max-w-md bg-brand-paper border-2 border-brand-dark shadow-[6px_6px_0_#1A1A1A] p-8">
        <p className="font-mono text-sm text-brand-green uppercase mb-2">
          Your climbing field journal
        </p>
        <h1 className="font-heading text-3xl uppercase mb-4">
          Bouldering Journal
        </h1>

        {loading ? (
          <p>Checking session...</p>
        ) : session ? (
          <div className="space-y-4">
            <p>Signed in as {session.user.email}</p>
            <p className="text-brand-green">
              Connected to Supabase.
            </p>
            <button className={button} onClick={signOut} disabled={busy}>
              Sign out
            </button>
          </div>
        ) : (
          <form onSubmit={signIn} className="space-y-4">
            <label className="block font-bold">
              Email
              <input className={input} name="email" type="email"
                required autoComplete="username" />
            </label>

            <label className="block font-bold">
              Password
              <input className={input} name="password" type="password"
                required autoComplete="current-password" />
            </label>

            <button className={button} disabled={busy} type="submit">
              {busy ? "Signing in..." : "Sign in"}
            </button>
          </form>
        )}

        {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      </section>
    </main>
  );
}