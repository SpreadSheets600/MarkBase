import { Loader2 } from "lucide-react";
import { startGoogleSignIn } from "@/lib/auth";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const Google = () => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <path
      fill="currentColor"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.56c2.08-1.92 3.28-4.74 3.28-8.1z"
    />
    <path
      fill="currentColor"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.77c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
    />
    <path fill="currentColor" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84z" />
    <path
      fill="currentColor"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.6 10.6 0 0 0 12 1 11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
    />
  </svg>
);

export function Login({ busy, error }: { busy: boolean; error: string }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-10">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <div className="mb-6 flex items-center gap-2 text-sm font-medium">
            <Logo size={20} />
            MarkBase
          </div>
          <CardTitle className="text-2xl leading-tight">
            Your bookmarks, notes and reading history on every device
          </CardTitle>
          <CardDescription>
            Sync between browsers that don't sync with each other, and save
            from your phone's share sheet.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <Button size="lg" disabled={busy} onClick={() => startGoogleSignIn()}>
            {busy ? <Loader2 className="animate-spin" /> : <Google />}
            {busy ? "Signing in" : "Continue with Google"}
          </Button>
          {error && (
            <p
              role="alert"
              className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
