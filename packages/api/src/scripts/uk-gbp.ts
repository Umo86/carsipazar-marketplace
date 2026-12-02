import { ExecArgs } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

export default async function ukGbp({ container }: ExecArgs) {
  const regions = container.resolve(Modules.REGION)
  const stores = container.resolve(Modules.STORE)
  const [region] = await regions.listRegions({})
  await regions.updateRegions(region.id, { name: "United Kingdom", currency_code: "gbp", countries: ["gb"] })
  const [store] = await stores.listStores()
  await stores.updateStores(store.id, { supported_currencies: [{ currency_code: "gbp", is_default: true }] })
  const after = await regions.listRegions({}, { relations: ["countries"] })
  console.log("UKGBP", JSON.stringify(after.map((r: any) => [r.name, r.currency_code, (r.countries || []).map((c: any) => c.iso_2)])))
}
