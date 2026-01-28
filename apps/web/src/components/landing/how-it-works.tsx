import { CreditCard, MessageSquare, Rocket } from 'lucide-react';

const steps = [
  {
    icon: CreditCard,
    num: '1',
    title: 'Choose Your Plan',
    description: 'Pick the resources you need (2–8 vCPUs, 4–16 GB RAM)',
  },
  {
    icon: MessageSquare,
    num: '2',
    title: 'Connect Your Channels',
    description: 'Link Telegram, WhatsApp, Discord, Slack, or any supported platform',
  },
  {
    icon: Rocket,
    num: '3',
    title: 'Start Chatting',
    description: 'Your secured Moltbot instance is live. Chat, automate, build.',
  },
];

export function HowItWorks() {
  return (
    <section className="py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">
          Three steps to your personal AI
        </h2>

        <div className="mt-16 grid gap-8 md:grid-cols-3 relative">
          {/* Connecting line (desktop only) */}
          <div className="hidden md:block absolute top-8 left-[calc(16.67%+24px)] right-[calc(16.67%+24px)] border-t-2 border-dashed border-border" />

          {steps.map((step) => (
            <div key={step.num} className="relative flex flex-col items-center gap-4">
              {/* Numbered circle with icon */}
              <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full border-2 border-border bg-background">
                <step.icon className="h-6 w-6 text-foreground" />
              </div>
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Step {step.num}
              </span>
              <h3 className="text-xl font-semibold">{step.title}</h3>
              <p className="text-muted-foreground max-w-xs">{step.description}</p>
            </div>
          ))}
        </div>

        <p className="mt-12 text-sm text-muted-foreground">
          Average deployment time: under 5 minutes
        </p>
      </div>
    </section>
  );
}
