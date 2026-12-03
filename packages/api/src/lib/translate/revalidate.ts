/** Asks the storefront to refresh its cache for the given tags (same call as subscribers/storefront-cache-revalidate.ts). */
export async function revalidateTags(tags: string[]): Promise<void> {
  const url = process.env.STOREFRONT_REVALIDATE_URL
  const secret = process.env.STOREFRONT_REVALIDATE_SECRET
  if (!url || !secret || !tags.length) return
  try {
    await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", "x-revalidate-secret": secret }, body: JSON.stringify({ tags }) })
  } catch (error: any) {
    console.error("[translate] storefront cache refresh failed:", error?.message || error)
  }
}
