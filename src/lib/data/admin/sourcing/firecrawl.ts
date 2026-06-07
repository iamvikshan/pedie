export interface ExtractionTelemetry {
  targetUrl: string
  httpStatus: number | null
  schemaPrompt: string
  rawResponse: string | null
  extractedCount: number
}

export const FIRE_CRAWL_SCHEMA = {
  type: 'object',
  properties: {
    listings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          raw_condition: { type: 'string' },
          price_usd: {
            type: 'number',
            description:
              'Numeric price in USD. Extract exactly for international sites (Swappa, BackMarket, Reebelo, MPB). For Kenyan sites (Jiji), explicitly set to 0. NO currency math.',
          },
          price_kes: {
            type: 'number',
            description:
              'Numeric price in KES. Extract exactly for Kenyan marketplaces (Jiji). For international sites, explicitly set to 0. NO currency math.',
          },
          source_url: { type: 'string' },
          attributes: {
            type: 'object',
            properties: {
              storage: {
                type: 'string',
                description:
                  'The storage capacity of the device (e.g., 128GB, 256GB).',
              },
              color: {
                type: 'string',
                description:
                  'The color name of the device (e.g., Space Gray, Titanium, Silver).',
              },
              carrier: {
                type: 'string',
                description:
                  'The network carrier status (e.g., Unlocked, AT&T).',
              },
              battery_health: {
                type: 'integer',
                description: 'The battery health percentage if available.',
              },
            },
            description:
              'Optional category-specific key-value attribute details. Extract available specifications. For phones: battery_health, storage, carrier, color. For cameras: shutter_count, lens_mount, color. For laptops: ram, processor, color.',
            additionalProperties: { type: 'string' },
          },
        },
        required: [
          'title',
          'raw_condition',
          'price_usd',
          'price_kes',
          'source_url',
        ],
      },
    },
  },
  required: ['listings'],
}

export async function firecrawlExtractor(target: {
  url: string
  schemaPrompt: string
}): Promise<{
  success: boolean
  data?: { listings: unknown[] }
  error?: string
  telemetry: ExtractionTelemetry
}> {
  const prompt = `Extract individual raw product listings found within the layout container elements. Prices must be raw numbers. Under the attributes object, explicitly capture color, storage, carrier, and battery health if available. Battery health must be an integer (0 if hidden/unknown). ${target.schemaPrompt}`

  const telemetry: ExtractionTelemetry = {
    targetUrl: target.url,
    httpStatus: null,
    schemaPrompt: prompt,
    rawResponse: null,
    extractedCount: 0,
  }

  const apiKey = process.env.FIRECRAWL_API_KEY
  if (!apiKey) {
    return {
      success: false,
      error:
        'Missing FIRECRAWL_API_KEY environment variable. Sourcing pipeline cannot run.',
      telemetry,
    }
  }

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 10000)

  try {
    const firecrawlResponse = await fetch(
      'https://api.firecrawl.dev/v2/scrape',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        signal: controller.signal,
        body: JSON.stringify({
          url: target.url,
          onlyMainContent: true,
          formats: [
            {
              type: 'json',
              schema: FIRE_CRAWL_SCHEMA,
              prompt,
            },
          ],
        }),
      }
    )

    clearTimeout(timeoutId)
    telemetry.httpStatus = firecrawlResponse.status

    if (!firecrawlResponse.ok) {
      const errText = await firecrawlResponse.text()
      telemetry.rawResponse = errText
      return {
        success: false,
        error: `Firecrawl API Error: ${firecrawlResponse.statusText}`,
        telemetry,
      }
    }

    const scrapeResult = await firecrawlResponse.json()
    telemetry.rawResponse = JSON.stringify(scrapeResult)

    if (!scrapeResult.success || !scrapeResult.data?.json?.listings) {
      return {
        success: false,
        error: 'Extraction failed or returned an empty set of listings',
        telemetry,
      }
    }

    const listings = scrapeResult.data.json.listings
    telemetry.extractedCount = Array.isArray(listings) ? listings.length : 0

    return {
      success: true,
      data: scrapeResult.data.json,
      telemetry,
    }
  } catch (error) {
    clearTimeout(timeoutId)
    const isTimeout =
      error instanceof DOMException && error.name === 'AbortError'
    const errorMessage = isTimeout
      ? 'Firecrawl API request timed out after 10 seconds'
      : error instanceof Error
        ? error.message
        : 'Unknown network failure'
    return {
      success: false,
      error: errorMessage,
      telemetry,
    }
  }
}
