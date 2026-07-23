"use client"

import { useEffect } from "react"
import { useBagContentsStore } from "@/store/bagContentsStore"

/**
 * Syncs the client in-bag offer→item map to the latest server-rendered bags.
 * Reruns whenever the serialized map changes (i.e. after an add/remove
 * revalidation), which is what flips the PDP CTA between "Add to Bag" and
 * "Remove". Serialized to a string so the effect dep is stable by value.
 */
export function BagContentsSync({ contents }: { contents: string }) {
  const setContents = useBagContentsStore(s => s.setContents)
  useEffect(() => {
    setContents(JSON.parse(contents) as Record<string, string>)
  }, [contents, setContents])
  return null
}
