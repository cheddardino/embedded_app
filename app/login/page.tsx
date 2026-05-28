"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogIn } from "lucide-react";
import toast from "react-hot-toast";
import { AuthGuard } from "@/components/AuthGuard";
import { getSupabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    const { error } = await getSupabase().auth.signInWithPassword({ email, password });
    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }
    toast.success("Welcome back");
    router.replace("/dashboard");
  }

  return (
    <AuthGuard>
      <main className="grid min-h-screen place-items-center bg-wash px-4">
        <form onSubmit={submit} className="tap-card w-full max-w-md p-6">
          <div className="mb-6">
            <div className="grid h-12 w-12 place-items-center rounded-lg bg-brand text-xl font-black text-white">T</div>
            <h1 className="mt-4 text-2xl font-black text-ink">Sign in to TapIn</h1>
            <p className="mt-1 text-sm text-muted">Faculty access for attendance monitoring and seat assignment.</p>
          </div>
          <div className="space-y-4">
            <label className="block space-y-2">
              <span className="tap-label">Email</span>
              <input className="tap-input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </label>
            <label className="block space-y-2">
              <span className="tap-label">Password</span>
              <input className="tap-input" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            </label>
            <button className="tap-button-primary w-full" disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              Sign in
            </button>
          </div>
        </form>
      </main>
    </AuthGuard>
  );
}
