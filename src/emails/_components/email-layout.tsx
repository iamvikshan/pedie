import * as React from "react"
import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Hr,
  Html,
  Link,
  Preview,
  Row,
  Section,
  Tailwind,
  Text,
} from "react-email"
import { SUPPORT_EMAIL } from "@/config"
import { emailFontHref, emailTailwindConfig } from "./theme"

type EmailLayoutProps = {
  preview: string
  children: React.ReactNode
}

/**
 * The one branded shell every Pedie email renders inside: light Pedie surface,
 * green wordmark, card body, and a shared footer. Templates supply only the
 * preview line and their content — never their own chrome — so the whole
 * lifecycle reads as one shop (DESIGN.md tokens via emailTailwindConfig).
 */
export function EmailLayout({ preview, children }: EmailLayoutProps) {
  return (
    <Html lang='en'>
      <Tailwind config={emailTailwindConfig}>
        <Head>
          <link rel='stylesheet' href={emailFontHref} />
        </Head>
        <Preview>{preview}</Preview>
        <Body className='m-0 bg-bg py-8 font-sans text-ink'>
          <Container className='mx-auto w-full max-w-[560px] px-4'>
            <Section className='pb-5'>
              <Text className='m-0 font-heading text-2xl font-extrabold tracking-tight text-primary'>
                Pedie
              </Text>
            </Section>

            <Section className='rounded-card border border-solid border-border bg-surface p-8'>
              {children}
            </Section>

            <Section className='px-2 pt-6 text-center'>
              <Text className='m-0 text-xs leading-5 text-ink-muted'>
                Pedie — quality refurbished electronics for Kenya, backed by
                warranty and real photos of every unit.
              </Text>
              <Text className='m-0 mt-2 text-xs leading-5 text-ink-muted'>
                Questions? Reach us at{" "}
                <Link
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className='font-medium text-primary underline'
                >
                  {SUPPORT_EMAIL}
                </Link>
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  )
}

export function EmailHeading({ children }: { children: React.ReactNode }) {
  return (
    <Text className='m-0 mb-3 font-heading text-[22px] font-extrabold leading-7 tracking-tight text-ink'>
      {children}
    </Text>
  )
}

export function EmailText({
  children,
  muted = true,
}: {
  children: React.ReactNode
  muted?: boolean
}) {
  return (
    <Text
      className={`m-0 mb-4 text-[15px] leading-6 ${muted ? "text-ink-muted" : "text-ink"}`}
    >
      {children}
    </Text>
  )
}

export function Cta({
  href,
  children,
}: {
  href: string
  children: React.ReactNode
}) {
  return (
    <Button
      href={href}
      className='box-border rounded-pill bg-primary px-6 py-3 text-sm font-bold text-on-primary no-underline'
    >
      {children}
    </Button>
  )
}

/** Recessed panel for financial/detail summaries inside the card. */
export function InfoCard({ children }: { children: React.ReactNode }) {
  return (
    <Section className='my-4 rounded-box border border-solid border-border bg-sunken p-4'>
      {children}
    </Section>
  )
}

/** One label/value line. Amounts and refs render in mono per DESIGN.md. */
export function InfoRow({
  label,
  value,
  emphasis = "default",
  divider = false,
}: {
  label: string
  value: string
  emphasis?: "default" | "strong" | "primary" | "muted"
  divider?: boolean
}) {
  const valueTone =
    emphasis === "primary"
      ? "text-primary font-bold"
      : emphasis === "strong"
        ? "text-ink font-bold"
        : emphasis === "muted"
          ? "text-ink-muted font-medium"
          : "text-ink font-medium"
  return (
    <>
      {divider && <Hr className='my-3 border-border' />}
      <Row>
        <Column className='py-1 text-[13px] leading-5 text-ink-muted'>
          {label}
        </Column>
        <Column
          className={`py-1 text-right font-mono text-[13px] leading-5 ${valueTone}`}
        >
          {value}
        </Column>
      </Row>
    </>
  )
}

export function Signoff() {
  return (
    <Text className='m-0 mt-6 text-[13px] leading-5 text-ink-muted'>
      Asante,
      <br />
      The Pedie team
    </Text>
  )
}
