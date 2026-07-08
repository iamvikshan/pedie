import type { Metadata } from "next"
import { SITE_NAME, SITE_DESCRIPTION, SITE_URL } from "@/config"

export function constructMetadata({
  title,
  description,
  url = "",
  image = "/og-image.png",
}: {
  title?: string
  description?: string
  url?: string
  image?: string
} = {}): Metadata {
  const finalTitle = title ? `${title} | ${SITE_NAME}` : SITE_NAME
  const finalDescription = description ?? SITE_DESCRIPTION

  return {
    title: finalTitle,
    description: finalDescription,
    metadataBase: new URL(SITE_URL),
    alternates: {
      canonical: url || "/",
    },
    openGraph: {
      title: finalTitle,
      description: finalDescription,
      url: url || "/",
      siteName: SITE_NAME,
      images: [
        {
          url: image,
        },
      ],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: finalTitle,
      description: finalDescription,
      images: [image],
      creator: "@thepedie",
    },
  }
}
