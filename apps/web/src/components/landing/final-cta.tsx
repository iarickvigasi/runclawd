import Link from 'next/link';
import { Button } from '@/components/ui/button';

export function FinalCta() {
  return (
    <section className="py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <div className="relative rounded-2xl bg-gradient-to-b from-muted/50 via-muted/30 to-background border border-border py-20 px-6">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
            Stop configuring. Start your OpenClaw bot!
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Your personal AI assistant is 5 minutes away.
          </p>
          <div className="mt-8">
            <Link href="/sign-up?plan=pro">
              <Button size="lg">Launch My Server →</Button>
            </Link>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">Cancel anytime</p>
        </div>
      </div>
    </section>
  );
}
