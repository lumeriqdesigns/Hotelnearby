import { Container, Section } from "@/components/ui/container";
import { Heading, Text } from "@/components/ui/typography";
import { RegisterForm } from "@/features/auth/auth-forms";

export default function Page() {
  return <Section spacing="lg"><Container size="narrow">
    <p className="mb-3 text-sm font-bold uppercase tracking-[0.16em] text-accent-text">Hotelnearby for providers</p>
    <Heading as="h1" size="display">Create your provider account</Heading>
    <Text size="body-lg" tone="muted" className="mt-4">Register your accommodation business as the owner. You will be able to manage listings after signing in and completing provider setup.</Text>
    <div className="mt-8 rounded-2xl border border-border bg-surface p-6 sm:p-8"><RegisterForm defaultAccountType="provider_owner"/></div>
  </Container></Section>;
}
