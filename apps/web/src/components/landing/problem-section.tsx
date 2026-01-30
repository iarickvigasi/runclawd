import { Terminal, ShieldAlert, Wrench } from 'lucide-react';

const problems = [
  {
    icon: Terminal,
    title: 'Setup Complexity',
    description:
      'Installing OpenClaw requires Node.js, pnpm, Docker, systemd services, and hours of terminal work. One wrong step and you start over.',
  },
  {
    icon: ShieldAlert,
    title: 'Security Risks',
    description:
      "Most users expose their gateway to the internet without authentication. Hundreds of public instances have already been found. The community calls it 'a security nightmare.'",
  },
  {
    icon: Wrench,
    title: 'Maintenance Burden',
    description:
      "Updates break things. Configs drift. Logs fill up disks. You didn't sign up to be a sysadmin — you wanted a personal AI assistant.",
  },
];

export function ProblemSection() {
  return (
    <section id="problems" className="py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-center max-w-3xl mx-auto">
          Everyone&apos;s excited about OpenClaw. Setting it up securely? That&apos;s where it gets
          real.
        </h2>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {problems.map((problem) => (
            <div key={problem.title} className="rounded-lg border border-border p-6">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-orange-500/10">
                <problem.icon className="h-5 w-5 text-orange-400" />
              </div>
              <h3 className="text-xl font-semibold">{problem.title}</h3>
              <p className="mt-2 text-muted-foreground">{problem.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
