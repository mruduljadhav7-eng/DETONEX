import { useState, type FormEvent } from "react";
import { useAuth } from "./AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Shield, AlertTriangle } from "lucide-react";

export function LoginScreen() {
  const { login, error, loading } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await login(username.trim(), password);
    } catch {
      // error displayed via auth context
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[hsl(220,13%,9%)] flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="flex items-center justify-center gap-2 mb-3">
            <Shield className="w-8 h-8 text-[hsl(213,57%,68%)]" />
            <span className="text-2xl font-bold tracking-tight text-white">
              DETONEX
            </span>
          </div>
          <p className="text-xs text-[hsl(213,57%,68%)] font-medium tracking-widest uppercase">
            Valyris Systems · Ballistics Analysis Suite
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/5 backdrop-blur p-6 shadow-2xl">
          <h2 className="text-sm font-semibold text-white/80 mb-5">
            Sign in to continue
          </h2>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="username" className="text-xs text-white/60">
                Username
              </Label>
              <Input
                id="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="bg-white/5 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-[hsl(213,57%,68%)]"
                placeholder="username"
                disabled={submitting || loading}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs text-white/60">
                Password
              </Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-white/5 border-white/10 text-white placeholder:text-white/30 focus-visible:ring-[hsl(213,57%,68%)]"
                placeholder="••••••••"
                disabled={submitting || loading}
                required
              />
            </div>

            {error && (
              <Alert variant="destructive" className="border-red-800/50 bg-red-950/30">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="text-xs">{error}</AlertDescription>
              </Alert>
            )}

            <Button
              type="submit"
              className="w-full bg-[hsl(213,57%,45%)] hover:bg-[hsl(213,57%,52%)] text-white font-medium"
              disabled={submitting || loading}
            >
              {(submitting || loading) ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Signing in…
                </>
              ) : (
                "Sign in"
              )}
            </Button>
          </form>
        </div>

        <p className="mt-6 text-center text-[10px] text-white/20">
          UNCLASSIFIED SYSTEM · AUTHORISED USERS ONLY
        </p>
        <p className="text-center text-[10px] text-white/20">
          Valyris Systems Ltd — All rights reserved
        </p>
      </div>
    </div>
  );
}
