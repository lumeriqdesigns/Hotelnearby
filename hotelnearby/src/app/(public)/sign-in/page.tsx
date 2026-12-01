import { Container, Section } from "@/components/ui/container";
import { Heading, Text } from "@/components/ui/typography";
import { SignInForm } from "@/features/auth/auth-forms";
import Link from "next/link";

export default function Page() {
  return <Section spacing="lg"><Container size="narrow">
    <p className="mb-3 text-sm font-bold uppercase tracking-[0.16em] text-accent-text">Hotelnearby account</p>
    <Heading as="h1" size="display">Welcome back</Heading>
    <Text size="body-lg" tone="muted" className="mt-4">Sign in securely to manage your profile, enquiries or property listings.</Text>
    <div className="mt-8 rounded-2xl border border-border bg-surface p-6 sm:p-8"><SignInForm/></div>
    <p className="mt-6 text-center text-sm text-muted-foreground">New to Hotelnearby? <Link href="/register" className="font-semibold text-accent-text hover:underline">Create a visitor or provider account</Link>.</p>
  </Container></Section>;
}
