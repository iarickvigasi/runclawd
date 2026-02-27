import Link from 'next/link';

export default function DeployLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      {/* Minimal header with just the wordmark */}
      <header className="fixed top-0 left-0 right-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center">
          <Link href="/" className="flex items-center gap-2 text-xl font-bold">
            OpenClaw
            <span className="rounded-full bg-orange-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-orange-400">
              Beta
            </span>
          </Link>
        </div>
      </header>

      {/* Main content with top padding for fixed header */}
      <main className="pt-16">{children}</main>
    </div>
  );
}
