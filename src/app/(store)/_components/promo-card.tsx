import Image from "next/image"
import Link from "next/link"
import { hasRemoteMatch } from "next/dist/shared/lib/match-remote-pattern"
import { IMAGE_REMOTE_PATTERNS } from "@/config"
import { IconArrowRight } from "@tabler/icons-react"
import { Button } from "@components/ui/button"
import { z } from "@schemas/supazod"
import { cn } from "@utils/cn"

/**
 * The promo payload, as stored in `collections.promo`.
 *
 * A DECLARED EXCEPTION to generated schemas, and registered as one. The column
 * is jsonb, so codegen types it `Json` — unvalidated. A mistyped key would
 * render a blank card with no error anywhere, which is precisely the silence
 * this schema exists to break. The database also enforces the required keys with
 * a CHECK, so a bad payload fails at write time; this is the second net.
 */
// INTENTIONAL: a DECLARED EXCEPTION under openwiki/architecture/type-boundary.md,
// and the second of exactly two. `collections.promo` is jsonb, so codegen types
// it `Json` — there is no generated shape to derive from, and `.pick`/`.extend`
// have nothing to operate on. The rule's own remedy, "fix the generation
// pipeline", does not apply here: the column is deliberately schemaless so that
// a campaign is a row rather than a migration. Declared once and reused below,
// so this file carries two suppressions rather than one per field.
// oxlint-disable-next-line pedie/no-ad-hoc-zod
const promoText = z.string()

// INTENTIONAL: same exception. The shape is still enforced twice — a CHECK
// constraint rejects a malformed payload at write time, and this parse catches
// one that predates the constraint at read time.
// oxlint-disable-next-line pedie/no-ad-hoc-zod
export const promoPayloadSchema = z.object({
  title: promoText,
  cta_label: promoText.refine(label => label.trim().length > 0),
  cta_href: promoText.refine(href => {
    if (href.startsWith("/")) {
      return !href.startsWith("//") && !/[\\\t\r\n]/.test(href)
    }
    const url = URL.parse(href)
    return (
      url !== null &&
      (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username &&
      !url.password
    )
  }, "Expected a root-relative path or http(s) URL"),
  eyebrow: promoText.optional(),
  image_url: promoText
    .refine(src => {
      if (src.startsWith("/")) {
        return !src.startsWith("//") && !/[\\\t\r\n]/.test(src)
      }

      const url = URL.parse(src)
      return (
        /^https?:\/\/[^/\\]/i.test(src) &&
        url !== null &&
        !url.username &&
        !url.password &&
        hasRemoteMatch([], IMAGE_REMOTE_PATTERNS, url)
      )
    }, "Expected a root-relative path or a configured remote image URL")
    .optional(),
  // Empty means decorative. Absent means nobody decided, which is not the same
  // thing — so it stays optional rather than defaulting to "".
  image_alt: promoText.optional(),
})

export type PromoPayload = z.infer<typeof promoPayloadSchema>

export type PromoCardProps = {
  promo: PromoPayload
  /** Which promo shell to render. Closed enum; the words come from the payload. */
  kind?: string | null
}

/**
 * ONE SHELL, N PROMOS.
 *
 * Like the rail, this is a shape rather than a message: the copy, the image and
 * the destination all come from the database, so a campaign is a row. The client
 * chooses the treatment from `kind` — a closed enum — and never reads the words
 * to decide anything.
 *
 * Content is rendered as TEXT. Nothing here interprets HTML from the database,
 * and an ad slot deliberately does not share this component: third-party script
 * carries its own consent and CSP story, and giving a trust card that surface to
 * save a component would be a poor trade.
 */
export function PromoCard({ promo, kind }: PromoCardProps) {
  const tone =
    kind === "deal"
      ? "bg-destructive/5 border-destructive/20"
      : kind === "promise"
        ? "bg-muted border-border"
        : "bg-primary/5 border-primary/20"

  return (
    <article
      className={cn(
        "relative flex h-full w-full flex-col overflow-hidden rounded-2xl border",
        tone,
      )}
    >
      <div className='flex flex-1 flex-col gap-2 p-4'>
        {promo.eyebrow !== undefined && (
          <p className='text-[11px] font-medium uppercase tracking-wide text-muted-foreground'>
            {promo.eyebrow}
          </p>
        )}
        <h3 className='text-base font-semibold leading-snug text-foreground'>
          {promo.title}
        </h3>
        <Button
          render={<Link href={promo.cta_href} />}
          size='sm'
          className='group mt-auto w-fit gap-1'
        >
          {promo.cta_label}
          <IconArrowRight
            className='size-4 transition-transform group-hover:translate-x-0.5'
            aria-hidden='true'
          />
        </Button>
      </div>

      {promo.image_url !== undefined && (
        <div className='relative h-28 w-full'>
          <Image
            src={promo.image_url}
            // Empty alt marks it decorative; that is only honest when the words
            // above already carry the message, which is why the author supplies
            // it rather than this component assuming.
            alt={promo.image_alt ?? promo.title}
            fill
            sizes='280px'
            className='object-cover'
          />
        </div>
      )}
    </article>
  )
}
