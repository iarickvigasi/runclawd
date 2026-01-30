import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

const faqs = [
  {
    question: 'How is this different from just renting a VPS?',
    answer:
      'A VPS gives you a blank Linux box. You still have to install Node.js, pnpm, Docker, configure systemd, set up SSL, harden SSH, configure firewalls, and maintain everything yourself. We handle all of that automatically — you get a fully configured, security-hardened OpenClaw instance ready to use in minutes.',
  },
  {
    question: 'Is my data private?',
    answer:
      'Yes. Your API keys, conversations, and all data live exclusively on your dedicated VM. We never access, store, or log your conversations. We manage infrastructure (uptime, updates, backups) — not your data.',
  },
  {
    question: 'Can I bring my own API key?',
    answer:
      'Absolutely. You provide your own Anthropic, OpenAI, or other LLM API key. It is stored only on your VM and never touches our systems. You have full control over which models you use and how much you spend.',
  },
  {
    question: 'What security measures are in place?',
    answer:
      'Every instance runs Docker-sandboxed with UFW firewall, fail2ban for brute-force protection, SSH key-only authentication (root login disabled), zero publicly exposed ports, and encrypted networking via Tailscale. This is the setup the community has been asking for.',
  },
  {
    question: 'What happens if OpenClaw releases an update?',
    answer:
      'We test new releases in a staging environment first. Once verified, updates are deployed to your instance automatically with zero downtime. If an update causes issues, we roll back immediately. You never have to SSH in or run update commands.',
  },
  {
    question: 'Can I access the server terminal?',
    answer:
      'Yes. Every plan includes web terminal access through your dashboard. You can run commands, check logs, and manage your instance directly from your browser — no SSH client needed.',
  },
  {
    question: 'What if I want to cancel?',
    answer:
      'You can cancel anytime from your dashboard. Your instance will remain active for a 7-day grace period so you can export any data. After the grace period, the VM and all associated data are securely destroyed. No long-term contracts, no cancellation fees.',
  },
];

export function FaqSection() {
  return (
    <section id="faq" className="py-24">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-center">
          Frequently asked questions
        </h2>
        <Accordion type="single" collapsible className="mt-12">
          {faqs.map((faq, i) => (
            <AccordionItem key={i} value={`item-${i}`}>
              <AccordionTrigger className="text-left">{faq.question}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{faq.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
