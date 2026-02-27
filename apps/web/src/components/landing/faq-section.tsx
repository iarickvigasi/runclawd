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
      'A VPS gives you a blank Linux box. You still have to install Node.js, pnpm, Docker, configure SSH keys, set up UFW, install fail2ban, and maintain everything yourself. We handle all of that automatically — you get a fully configured OpenClaw instance with Docker sandbox, firewall, and SSH key auth ready to use in minutes.',
  },
  {
    question: 'Is my data private?',
    answer:
      'Yes. Your API keys, conversations, and all data live exclusively on your dedicated VM. We never access, store, or log your conversations. We manage infrastructure (uptime, updates) — not your data.',
  },
  {
    question: 'Can I bring my own API key?',
    answer:
      'Absolutely. You provide your own Anthropic, OpenAI, or other LLM API key. It is stored only on your VM and never touches our systems. You have full control over which models you use and how much you spend.',
  },
  {
    question: 'What security measures are in place?',
    answer:
      'Every instance runs Docker-sandboxed with UFW firewall (all inbound denied except SSH on port 22), fail2ban (bans IPs after 5 failed login attempts), and SSH key-only authentication with unique per-instance ed25519 keys encrypted at rest with AES-256. The web terminal connects over HTTPS and bridges to SSH on your server. Note: port 22 is open for SSH access, and the bot can open additional ports as needed.',
  },
  {
    question: 'What happens if OpenClaw releases an update?',
    answer:
      'We test new releases in a staging environment first. Once verified, updates are deployed to your instance automatically with zero downtime. If an update causes issues, we roll back immediately. You never have to SSH in or run update commands.',
  },
  {
    question: 'Can I access the server terminal?',
    answer:
      "Yes. Every plan includes web terminal access through your dashboard. The terminal works by establishing an HTTPS WebSocket connection to our backend, which then bridges to SSH on your VM using your instance's encrypted key (decrypted in memory only during the session). You can also replace the SSH key and connect directly via any SSH client.",
  },
  {
    question: 'What can the bot do on my server?',
    answer:
      "The bot runs with root access on your dedicated VM. This means it can install packages, modify system files, open network ports, and run any command. This is by design — it needs root to be fully useful. You are responsible for what you instruct the bot to do. The Docker sandbox contains the bot's execution environment, but the bot itself operates at the system level.",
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
