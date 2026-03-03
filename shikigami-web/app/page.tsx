import { SignInButton, SignedIn, SignedOut, UserButton } from "@clerk/nextjs";
import { InstancesDashboard } from "@/components/instances-dashboard";
import { SetupConsole } from "@/components/setup-console";

export default function HomePage() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <main className="page">
        <section className="card">
          <h1>Shikigami Setup</h1>
          <p className="muted">
            Set <code>NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> and <code>CLERK_SECRET_KEY</code> to enable login.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="page">
      <header className="topbar">
        <h1>Shikigami Setup</h1>
        <SignedIn>
          <UserButton />
        </SignedIn>
      </header>

      <SignedOut>
        <section className="card">
          <h2>Sign in to continue</h2>
          <p>Use Clerk authentication before provisioning and opening any gateway.</p>
          <SignInButton mode="modal">
            <button className="btn primary">Sign In</button>
          </SignInButton>
        </section>
      </SignedOut>

      <SignedIn>
        <InstancesDashboard />
        <SetupConsole />
      </SignedIn>
    </main>
  );
}
