/**
 * Deterministically generates a linear gradient based on a seed string.
 * Replicates the DJB2 hashing algorithm from the Identicon component.
 *
 * @param seed The string to hash
 * @returns CSS linear-gradient string
 */
export function getLordBannerGradient(seed: string): string {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash)
  }

  const hue = Math.abs(hash % 360)

  return `linear-gradient(135deg, hsl(${hue}, 70%, 50%), hsl(${(hue + 180) % 360}, 20%, 92%))`
}
