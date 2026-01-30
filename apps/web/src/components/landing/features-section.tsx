import { Shield, Zap, RefreshCw, Lock } from 'lucide-react';

const features = [
  {
    icon: Shield,
    title: 'Isolated & Secured',
    subtitle: 'Docker sandbox + UFW + fail2ban on every VM.',
    description:
      'Every server runs Docker-sandboxed with UFW firewall (all inbound blocked except SSH on port 22), fail2ban brute-force protection, and SSH key-only auth. Each instance gets a unique ed25519 key pair, with the private key AES-256 encrypted at rest. Your terminal connects over HTTPS, bridged to SSH on the server.',
  },
  {
    icon: Zap,
    title: 'Live in 5 Minutes',
    subtitle: 'Sign up. Pick a plan. Start chatting.',
    description:
      'No Docker compose files. No manual SSH key generation. We provision a dedicated Hetzner VM, install OpenClaw, configure security, and set up your instance — all automatically.',
  },
  {
    icon: RefreshCw,
    title: 'Auto-Updates, Zero Downtime',
    subtitle: 'Always on the latest version. Without the breakage.',
    description:
      'New OpenClaw releases are tested and deployed to your instance automatically. If anything goes wrong, we roll back. You never touch a terminal.',
  },
  {
    icon: Lock,
    title: 'Your Data. Your Server. Your Keys.',
    subtitle: 'Your VM. You control access.',
    description:
      'Your API keys, data, and configurations live on your dedicated VM. We hold an encrypted copy of the SSH key to provide web terminal access — you can replace it at any time and connect directly via SSH. The bot runs with root access on your VM, so it can install packages and open ports as needed. Bring your own Anthropic/OpenAI key.',
  },
];

export function FeaturesSection() {
  return (
    <section id="features" className="py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-center">
          We handle the hard parts. You get the secure machine with OpenClaw.
        </h2>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {features.map((feature) => (
            <div key={feature.title} className="rounded-lg border border-border p-8">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10">
                <feature.icon className="h-5 w-5 text-emerald-400" />
              </div>
              <h3 className="text-xl font-semibold">{feature.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{feature.subtitle}</p>
              <p className="mt-3 text-muted-foreground">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
