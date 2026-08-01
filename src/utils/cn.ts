import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

/**
 * Merge class names, de-duping conflicting Tailwind utilities (last wins). The
 * standard shadcn helper — every hand-authored primitive composes classes
 * through this so caller overrides win cleanly.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
