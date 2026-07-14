import type { FullConfig } from "@playwright/test"

async function globalSetup(_config: FullConfig) {
  const baseURL = "http://localhost:3000"

  try {
    const response = await fetch(baseURL)
    if (!response.ok) {
      console.warn("Dev server returned", response.status, "Tests may fail.")
    }
  } catch {
    console.warn("Dev server not reachable. webServer config will start it.")
  }
}

export default globalSetup
