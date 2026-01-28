import { LandingNav } from '@/components/landing/landing-nav';
import { LandingHero } from '@/components/landing/landing-hero';
import { SocialProof } from '@/components/landing/social-proof';
import { ProblemSection } from '@/components/landing/problem-section';
import { FeaturesSection } from '@/components/landing/features-section';
import { HowItWorks } from '@/components/landing/how-it-works';
import { PricingSection } from '@/components/landing/pricing-section';
import { FaqSection } from '@/components/landing/faq-section';
import { FinalCta } from '@/components/landing/final-cta';
import { LandingFooter } from '@/components/landing/landing-footer';

export default function HomePage() {
  return (
    <div className="dark bg-background text-foreground min-h-screen">
      <LandingNav />
      <LandingHero />
      <SocialProof />
      <FeaturesSection />
      <HowItWorks />
      <PricingSection />
      <ProblemSection />
      <FaqSection />
      <FinalCta />
      <LandingFooter />
    </div>
  );
}
