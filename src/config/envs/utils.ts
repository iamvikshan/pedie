export function envOr(value: string | undefined, fallback: string): string {
  return value != null && value.length > 0 ? value : fallback
}
