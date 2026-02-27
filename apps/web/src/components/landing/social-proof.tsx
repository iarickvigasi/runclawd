import { Container, ShieldCheck, Zap, KeyRound, Server, Flag } from 'lucide-react';

const items = [
  { icon: Container, text: 'Docker Sandboxed' },
  { icon: ShieldCheck, text: 'UFW + Fail2ban Secured' },
  { icon: Zap, text: '5-Min Deploy' },
  { icon: KeyRound, text: 'Your Keys, Your Machine' },
  { icon: Server, text: 'Dedicated VM — Fully Yours' },
  { icon: Flag, text: 'EU Hosted (Hetzner DE)' },
];

export function SocialProof() {
  return (
    <section className="border-y border-border py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-8">
          {items.map((item) => (
            <div key={item.text} className="flex flex-col items-center gap-2 text-center">
              <item.icon className="h-5 w-5 text-muted-foreground" />
              <span className="text-sm text-muted-foreground font-medium">{item.text}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
