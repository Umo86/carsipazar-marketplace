/**
 * CarsiPazar catalogue script.
 *
 *   cd packages/api && CATALOGUE_SELLER_PASSWORD=... bunx medusa exec ./src/scripts/catalogue.ts
 *
 * Starting state: "seed.ts then uk-gbp.ts". The script
 *   1. removes the footwear demo data (products, offers, inventory, categories,
 *      the 3 demo sellers with their stock locations, shipping options, members
 *      and auth identities) - refusing if any order references them;
 *   2. sets the store basics (name, GBP only, UK region, gb tax region);
 *   3. creates the 11 / 54 / 347 category tree from data/category-tree.json;
 *   4. creates the Colour, Size and Material attributes (reusing the seed's);
 *   5. creates 8 fictional sample shops;
 *   6. creates the sample products and their offers (GBP prices on offers);
 *   6b. stores the Turkish text (data/products.tr.ts, data/shops.tr.ts) on the products' and shops'
 *      metadata (title_tr, description_tr), on every run, so existing rows are updated too;
 *   7. creates sale price lists for the products flagged `sale`;
 *   8. revalidates the storefront cache tags.
 *
 * It is idempotent: everything is looked up by handle / email / SKU / title
 * before it is created, so a second run changes nothing. It never touches
 * users, API keys, the region id, the sales channel or the store beyond what
 * is listed above.
 */
import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules, toHandle } from "@medusajs/framework/utils"
import { AttributeType, ProductStatus } from "@mercurjs/types"
import {
  approveSellerWorkflow,
  createOffersWorkflow,
  createProductAttributesWorkflow,
  createProductsWorkflow,
  createSellerAccountWorkflow,
  createSellerPriceListsWorkflow,
  createSellerShippingOptionsWorkflow,
  createSellerStockLocationsWorkflow,
  deleteOffersWorkflow,
  deleteProductAttributesWorkflow,
  deleteProductAttributeValuesWorkflow,
  deleteSellersWorkflow,
  suspendSellerWorkflow,
  updateSellersWorkflow,
  updateProductAttributeValuesWorkflow,
  updateProductAttributesWorkflow,
  upsertProductAttributeValuesWorkflow,
} from "@mercurjs/core/workflows"
import {
  createLocationFulfillmentSetWorkflow,
  createProductCategoriesWorkflow,
  createServiceZonesWorkflow,
  createShippingProfilesWorkflow,
  createTaxRegionsWorkflow,
  deleteFulfillmentSetsWorkflow,
  deleteInventoryItemWorkflow,
  deleteProductCategoriesWorkflow,
  deleteProductsWorkflow,
  deleteServiceZonesWorkflow,
  deleteShippingOptionsWorkflow,
  deleteStockLocationsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateProductCategoriesWorkflow,
  updateProductsWorkflow,
  updateRegionsWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows"
import { randomBytes } from "crypto"
import categoryTree from "./data/category-tree.json"
import { SHOPS, ShopSpec } from "./data/shops"
import { PRODUCTS_TR } from "./data/products.tr"
import { SHOPS_TR } from "./data/shops.tr"
import {
  COLOURS,
  DEPARTMENT_BANNERS,
  GROUP_IMAGES,
  DEPARTMENT_CODES,
  MATERIALS,
  PRODUCTS,
  ProductSpec,
  SIZE_SETS,
  SIZE_VALUES,
  px,
} from "./data/products"

/* ------------------------------------------------------------------ demo data */

const DEMO_SELLER_EMAILS = ["seller@mercur.dev", "kickz@mercur.dev", "trailhead@mercur.dev"]
const DEMO_SELLER_NAMES = ["Sole Society", "Kickz Corner", "Trailhead Outfitters"]
const DEMO_PRODUCT_HANDLES = [
  "meridian-twin-strap-buckle-sandal",
  "meridian-twin-strap-sandal",
  "meridian-clog-slide",
  "cloudpeak-golden-slide",
  "meridian-wire-buckle-clog",
  "cloudpeak-golden-sandal",
  "apex-pool-slides",
  "strive-mule-slides",
  "nimbus-classic-clog",
  "cloudpeak-starlet-sandal",
  "cityline-canvas-high-top",
  "vantage-204-runner",
]
const DEMO_CATEGORY_HANDLES = [
  "sandals", "slides", "flip-flops", "clogs",
  "sneakers", "low-top", "high-top", "retro",
  "boots", "chelsea-boots", "winter-boots", "work-boots",
  "sport", "football", "running", "basketball",
  "accessories", "bags", "headwear", "wallets",
]

const SHARED_PROFILE_NAME = "Marketplace Shipping"
const STOCK_PER_VARIANT = 25
const SELLER_PASSWORD_ENV = "CATALOGUE_SELLER_PASSWORD"

type TreeNode = { name: string; handle: string; children: TreeNode[] }

const chunk = <T,>(arr: T[], n: number): T[][] => {
  const out: T[][] = []
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n))
  return out
}
const slug = (s: string) =>
  s.toLowerCase().replace(/&/g, " and ").replace(/'/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")
// Key-order-insensitive compare (jsonb returns keys in its own order).
const canon = (v: any): any =>
  Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v
const sameJson = (a: unknown, b: unknown) => JSON.stringify(canon(a ?? null)) === JSON.stringify(canon(b ?? null))

export default async function catalogue({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const knex = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const regionModule = container.resolve(Modules.REGION)
  const storeModule = container.resolve(Modules.STORE)
  const authModule = container.resolve(Modules.AUTH)
  const stockLocationModule = container.resolve(Modules.STOCK_LOCATION)
  const sellerModule: any = container.resolve("seller")

  const summary: Record<string, any> = {}
  const log = (m: string) => logger.info(`[catalogue] ${m}`)

  /* ============================================================ 1. removal */
  log("Step 1: removing demo data")

  const { data: demoSellers } = await query.graph({
    entity: "seller",
    fields: ["id", "name", "email"],
    filters: { email: DEMO_SELLER_EMAILS },
  })
  const { data: demoProducts } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
    filters: { handle: DEMO_PRODUCT_HANDLES },
  })
  const demoSellerIds = demoSellers.map((s: any) => s.id)
  const demoProductIds = demoProducts.map((p: any) => p.id)

  if (demoSellerIds.length || demoProductIds.length) {
    // Guard: refuse if any order references the demo sellers or products.
    const bySeller = demoSellerIds.length
      ? (await knex.raw(`select count(*)::int as c from order_order_seller_seller where seller_id = ANY(?)`, [demoSellerIds])).rows[0].c
      : 0
    const byProduct = demoProductIds.length
      ? (await knex.raw(
          `select count(distinct oi.order_id)::int as c from order_item oi join order_line_item li on li.id = oi.item_id where li.product_id = ANY(?)`,
          [demoProductIds]
        )).rows[0].c
      : 0
    if (bySeller > 0 || byProduct > 0) {
      throw new Error(
        `Refusing to remove demo data: ${bySeller} order(s) reference the demo sellers and ${byProduct} order(s) contain demo products. Nothing was changed.`
      )
    }

    // Offers and their inventory items.
    const { data: demoOffers } = await query.graph({
      entity: "offer",
      fields: ["id", "inventory_item_link.inventory_item_id"],
      filters: { seller_id: demoSellerIds },
    })
    const offerIds = demoOffers.map((o: any) => o.id)
    const inventoryIds = [
      ...new Set(
        demoOffers.flatMap((o: any) =>
          [].concat(o.inventory_item_link ?? []).map((l: any) => l.inventory_item_id).filter(Boolean)
        )
      ),
    ] as string[]
    for (const ids of chunk(offerIds, 100)) {
      await deleteOffersWorkflow(container).run({ input: { ids } })
    }
    for (const ids of chunk(inventoryIds, 100)) {
      await deleteInventoryItemWorkflow(container).run({ input: ids })
    }
    summary.removed_offers = offerIds.length
    summary.removed_inventory_items = inventoryIds.length

    for (const ids of chunk(demoProductIds, 50)) {
      await deleteProductsWorkflow(container).run({ input: { ids } })
    }
    summary.removed_products = demoProductIds.length
  }

  // Soft-deleting a product leaves its option / attribute pivot rows behind, and
  // those block renaming or deleting the shared option values (Size 40-45,
  // Multicolor) in step 4. Remove the pivot rows of the soft-deleted DEMO
  // products only (matched by their seed handles).
  {
    const gone = (await knex.raw(`select id from product where handle = ANY(?) and deleted_at is not null`, [DEMO_PRODUCT_HANDLES])).rows.map((r: any) => r.id)
    if (gone.length) {
      const q = async (sql: string) => (await knex.raw(sql, [gone])).rowCount
      const n1 = await q(`delete from product_variant_option where variant_id in (select id from product_variant where product_id = ANY(?))`)
      const n2 = await q(`delete from product_product_option_value where product_product_option_id in (select id from product_product_option where product_id = ANY(?))`)
      const n3 = await q(`delete from product_product_option where product_id = ANY(?)`)
      const n4 = await q(`delete from product_attribute_value_link where product_id = ANY(?)`)
      summary.purged_demo_pivot_rows = n1 + n2 + n3 + n4
    }
  }

  // Demo categories.
  const { data: demoCats } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle", "parent_category_id"],
    filters: { handle: DEMO_CATEGORY_HANDLES },
  })
  // A category with children cannot be deleted: children first, then roots.
  for (const ids of [
    demoCats.filter((c: any) => c.parent_category_id).map((c: any) => c.id),
    demoCats.filter((c: any) => !c.parent_category_id).map((c: any) => c.id),
  ]) {
    if (ids.length) await deleteProductCategoriesWorkflow(container).run({ input: ids })
  }
  summary.removed_categories = demoCats.length

  // Demo sellers and everything hanging off them.
  const removedSellers: string[] = []
  const suspendedSellers: string[] = []
  for (const seller of demoSellers as any[]) {
    try {
      const { data: locs } = await query.graph({
        entity: "stock_location",
        fields: ["id", "fulfillment_sets.id", "fulfillment_sets.service_zones.id"],
        filters: { name: `${seller.name} Warehouse` },
      })
      const locationIds = locs.map((l: any) => l.id)
      const setIds = locs.flatMap((l: any) => (l.fulfillment_sets ?? []).map((s: any) => s.id))
      const zoneIds = locs.flatMap((l: any) =>
        (l.fulfillment_sets ?? []).flatMap((s: any) => (s.service_zones ?? []).map((z: any) => z.id))
      )
      if (zoneIds.length) {
        const { data: options } = await query.graph({
          entity: "shipping_option",
          fields: ["id"],
          filters: { service_zone_id: zoneIds },
        })
        if (options.length) {
          await deleteShippingOptionsWorkflow(container).run({ input: { ids: options.map((o: any) => o.id) } })
        }
        await deleteServiceZonesWorkflow(container).run({ input: { ids: zoneIds } })
      }
      if (setIds.length) await deleteFulfillmentSetsWorkflow(container).run({ input: { ids: setIds } })

      // The store default location may point at a demo location.
      const [store] = await storeModule.listStores()
      if (store?.default_location_id && locationIds.includes(store.default_location_id)) {
        await updateStoresWorkflow(container).run({
          input: { selector: { id: store.id }, update: { default_location_id: null as any } },
        })
      }
      if (locationIds.length) await deleteStockLocationsWorkflow(container).run({ input: { ids: locationIds } })

      const members = await sellerModule.listMembers({ email: seller.email })
      await deleteSellersWorkflow(container).run({ input: { ids: [seller.id] } })
      if (members.length) await sellerModule.deleteMembers(members.map((m: any) => m.id))
      const idents = await authModule.listProviderIdentities({ entity_id: seller.email, provider: "emailpass" })
      const authIds = idents.map((i: any) => i.auth_identity_id).filter(Boolean)
      if (authIds.length) await authModule.deleteAuthIdentities(authIds)
      removedSellers.push(seller.name)
    } catch (e: any) {
      logger.warn(`[catalogue] could not fully delete seller ${seller.name} (${e.message}); suspending it instead`)
      try {
        await suspendSellerWorkflow(container).run({ input: { seller_id: seller.id, reason: "Demo seller removed" } })
        suspendedSellers.push(seller.name)
      } catch (e2: any) {
        logger.error(`[catalogue] could not suspend ${seller.name}: ${e2.message}`)
      }
    }
  }
  summary.removed_sellers = removedSellers
  summary.suspended_instead_of_deleted = suspendedSellers

  /* ======================================================= 2. store basics */
  log("Step 2: store basics")
  const [store] = await storeModule.listStores()
  const wantCurrencies = [{ currency_code: "gbp", is_default: true }]
  const storeFull: any = (await storeModule.listStores({}, { relations: ["supported_currencies"] }))[0]
  const currenciesOk =
    storeFull.supported_currencies?.length === 1 &&
    storeFull.supported_currencies[0].currency_code === "gbp" &&
    storeFull.supported_currencies[0].is_default
  if (storeFull.name !== "CarsiPazar" || !currenciesOk) {
    await updateStoresWorkflow(container).run({
      input: { selector: { id: store.id }, update: { name: "CarsiPazar", supported_currencies: wantCurrencies } },
    })
    summary.store_updated = true
  }

  const regions = await regionModule.listRegions({}, { relations: ["countries", "payment_providers"] })
  const region: any = regions.find((r: any) => r.currency_code === "gbp") ?? regions[0]
  if (!region) throw new Error("No region found; run seed.ts and uk-gbp.ts first")
  const hasGb = (region.countries ?? []).some((c: any) => c.iso_2 === "gb")
  const hasProvider = (region.payment_providers ?? []).length > 0
  if (region.currency_code !== "gbp" || !hasGb || !hasProvider) {
    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: region.id },
        update: {
          name: "United Kingdom",
          currency_code: "gbp",
          countries: ["gb"],
          payment_providers: hasProvider ? undefined : ["pp_system_default"],
        } as any,
      },
    })
  }
  const taxModule = container.resolve(Modules.TAX)
  const gbTax = await taxModule.listTaxRegions({ country_code: "gb" })
  if (!gbTax.length) {
    await createTaxRegionsWorkflow(container).run({
      input: [{ country_code: "gb", provider_id: "tp_system" }],
    })
    summary.tax_region_gb_created = true
  }

  /* ======================================================== 3. categories */
  log("Step 3: category tree")
  const departmentByLeaf = new Map<string, string>() // leaf handle -> department handle
  const groupByLeaf = new Map<string, string>() // leaf handle -> group handle
  const levels: { node: TreeNode; level: "department" | "group" | "category"; parent?: string; rank: number }[][] = [[], [], []]
  ;(categoryTree as TreeNode[]).forEach((dept, di) => {
    levels[0].push({ node: dept, level: "department", rank: di })
    dept.children.forEach((group, gi) => {
      levels[1].push({ node: group, level: "group", parent: dept.handle, rank: gi })
      group.children.forEach((cat, ci) => {
        levels[2].push({ node: cat, level: "category", parent: group.handle, rank: ci })
        departmentByLeaf.set(cat.handle, dept.handle)
        groupByLeaf.set(cat.handle, group.handle)
      })
    })
  })

  // Group image = first product photo found for that group (by data order).
  const specs = Object.values(PRODUCTS).sort(
    (a, b) => Object.keys(DEPARTMENT_CODES).indexOf(a.department) - Object.keys(DEPARTMENT_CODES).indexOf(b.department) || a.n - b.n
  )
  const groupImage = new Map<string, string>()
  for (const p of specs) {
    const g = groupByLeaf.get(p.category)
    if (!g) throw new Error(`Product ${p.pexels_id} references unknown category ${p.category}`)
    if (departmentByLeaf.get(p.category) !== p.department) throw new Error(`Category ${p.category} is not in department ${p.department}`)
    if (!groupImage.has(g)) groupImage.set(g, px(p.pexels_id))
  }

  const metaFor = (level: string, handle: string) => {
    if (level === "department") {
      const [img, ban] = DEPARTMENT_BANNERS[handle as keyof typeof DEPARTMENT_BANNERS]
      return { level, image: px(img), banner: px(ban) }
    }
    if (level === "group") {
      const image = groupImage.get(handle) ?? (GROUP_IMAGES[handle] ? px(GROUP_IMAGES[handle]) : undefined)
      if (image) return { level, image }
    }
    return { level }
  }

  const catIdByHandle = new Map<string, string>()
  let catCreated = 0
  let catUpdated = 0
  for (let li = 0; li < 3; li++) {
    const { data: existing } = await query.graph({
      entity: "product_category",
      fields: ["id", "handle", "name", "rank", "is_active", "is_internal", "parent_category_id", "metadata"],
      filters: { handle: levels[li].map((l) => l.node.handle) },
    })
    const byHandle = new Map(existing.map((c: any) => [c.handle, c]))
    const toCreate: any[] = []
    for (const l of levels[li]) {
      const want = {
        name: l.node.name,
        handle: l.node.handle,
        is_active: true,
        is_internal: false,
        rank: l.rank,
        parent_category_id: l.parent ? catIdByHandle.get(l.parent) ?? null : null,
        metadata: metaFor(l.level, l.node.handle),
      }
      const cur: any = byHandle.get(l.node.handle)
      if (!cur) {
        toCreate.push(want)
      } else {
        catIdByHandle.set(l.node.handle, cur.id)
        if (
          cur.name !== want.name || cur.rank !== want.rank || !cur.is_active || cur.is_internal ||
          (cur.parent_category_id ?? null) !== want.parent_category_id || !sameJson(cur.metadata, want.metadata)
        ) {
          await updateProductCategoriesWorkflow(container).run({
            input: { selector: { id: cur.id }, update: want as any },
          })
          catUpdated++
        }
      }
    }
    for (const part of chunk(toCreate, 100)) {
      const { result } = await createProductCategoriesWorkflow(container).run({ input: { product_categories: part } })
      result.forEach((c: any) => catIdByHandle.set(c.handle, c.id))
      catCreated += part.length
    }
  }
  summary.categories_created = catCreated
  summary.categories_updated = catUpdated

  /* ======================================================== 4. attributes */
  log("Step 4: attributes")
  type AttrDef = { name: string; handle: string; values: string[]; rank: number }
  const ATTRS: AttrDef[] = [
    { name: "Colour", handle: "color", values: COLOURS, rank: 0 }, // handle kept as "color": the storefront filters key off it
    { name: "Size", handle: "size", values: SIZE_VALUES, rank: 1 },
    { name: "Material", handle: "material", values: MATERIALS, rank: 2 },
  ]
  const loadAttrs = async () => {
    const { data } = await query.graph({
      entity: "product_attribute",
      fields: ["id", "name", "handle", "values.id", "values.name"],
      filters: { handle: [...ATTRS.map((a) => a.handle), "condition"], product_id: null },
    })
    return new Map<string, any>(data.map((a: any) => [a.handle, a]))
  }
  let attrs = await loadAttrs()
  let attrChanges = 0

  // Condition: remove if nothing uses it (demo products are gone).
  if (attrs.has("condition")) {
    try {
      await deleteProductAttributesWorkflow(container).run({ input: { ids: [attrs.get("condition").id] } })
      attrChanges++
    } catch (e: any) {
      logger.warn(`[catalogue] could not delete Condition attribute: ${e.message}`)
    }
  }
  const missing = ATTRS.filter((a) => !attrs.has(a.handle))
  if (missing.length) {
    await createProductAttributesWorkflow(container).run({
      input: {
        attributes: missing.map((a) => ({
          name: a.name,
          handle: a.handle,
          type: AttributeType.MULTI_SELECT,
          is_variant_axis: true,
          is_filterable: true,
          rank: a.rank,
          values: a.values.map((name, rank) => ({ name, rank })),
        })),
      },
    })
    attrChanges += missing.length
    attrs = await loadAttrs()
  }
  for (const def of ATTRS) {
    const cur = attrs.get(def.handle)
    if (cur.name !== def.name) {
      await updateProductAttributesWorkflow(container).run({
        input: { selector: { id: cur.id }, update: { name: def.name, rank: def.rank } },
      })
      attrChanges++
    }
    const byName = new Map<string, any>((cur.values ?? []).map((v: any) => [v.name, v]))
    // (The seed's "Multicolor" is not in the wanted list, so it is deleted below and
    // "Multicolour" is added: renaming a value in place left a dangling option-value id.)
    const stale = [...byName.values()].filter((v) => !def.values.includes(v.name))
    if (stale.length) {
      try {
        await deleteProductAttributeValuesWorkflow(container).run({ input: { ids: stale.map((v: any) => v.id) } })
        attrChanges += stale.length
      } catch (e: any) {
        logger.warn(`[catalogue] could not delete stale ${def.name} values: ${e.message}`)
      }
    }
    const toAdd = def.values.map((name, rank) => ({ name, rank })).filter((v) => !byName.has(v.name))
    if (toAdd.length) {
      await upsertProductAttributeValuesWorkflow(container).run({ input: { attribute_id: cur.id, values: toAdd } })
      attrChanges += toAdd.length
    }
  }
  attrs = await loadAttrs()
  summary.attribute_changes = attrChanges
  const valueId = (handle: string, name: string) => {
    const v = attrs.get(handle).values.find((x: any) => x.name === name)
    if (!v) throw new Error(`Attribute ${handle} has no value "${name}"`)
    return v.id as string
  }

  /* =========================================================== 5. sellers */
  log("Step 5: sample shops")
  const { data: salesChannels } = await query.graph({ entity: "sales_channel", fields: ["id"] })
  const salesChannelId = salesChannels[0].id

  let sharedProfileId: string
  {
    const { data: profiles } = await query.graph({
      entity: "shipping_profile",
      fields: ["id"],
      filters: { name: SHARED_PROFILE_NAME },
    })
    if (profiles[0]) sharedProfileId = profiles[0].id
    else {
      const { result } = await createShippingProfilesWorkflow(container).run({
        input: { data: [{ name: SHARED_PROFILE_NAME, type: "default" }] },
      })
      sharedProfileId = result[0].id
    }
  }

  type ShopRuntime = { spec: ShopSpec; sellerId: string; memberId: string; locationId: string }
  const shops = new Map<string, ShopRuntime>()
  let sellersCreated = 0
  let passwordNote = ""
  const envPassword = process.env[SELLER_PASSWORD_ENV]

  for (const spec of SHOPS) {
    let { data: found } = await query.graph({ entity: "seller", fields: ["id", "status"], filters: { email: spec.email } })
    let sellerId: string
    if (found[0]) {
      sellerId = found[0].id
    } else {
      const password = envPassword || randomBytes(12).toString("hex")
      passwordNote = envPassword ? `password taken from ${SELLER_PASSWORD_ENV}` : "random password set per shop (not printed)"
      const reg = await authModule.register("emailpass", { body: { email: spec.email, password } } as any)
      let authIdentityId: string
      if (reg.success && reg.authIdentity) authIdentityId = reg.authIdentity.id
      else {
        const [pi] = await authModule.listProviderIdentities({ entity_id: spec.email, provider: "emailpass" })
        if (!pi) throw new Error(`Could not create auth identity for ${spec.email}`)
        authIdentityId = pi.auth_identity_id!
      }
      const { result: seller } = await createSellerAccountWorkflow(container).run({
        input: {
          auth_identity_id: authIdentityId,
          member_email: spec.email,
          first_name: spec.first_name,
          last_name: spec.last_name,
          seller: {
            name: spec.name,
            email: spec.email,
            currency_code: "gbp",
            description: spec.description,
            banner: px(DEPARTMENT_BANNERS[spec.banner_department as keyof typeof DEPARTMENT_BANNERS][1]),
          },
          address: {
            address_1: spec.address.address_1,
            city: spec.address.city,
            postal_code: spec.address.postal_code,
            country_code: spec.address.country_code,
            company: spec.name,
          },
        } as any,
      })
      sellerId = seller.id
      await approveSellerWorkflow(container).run({ input: { seller_id: sellerId } })
      sellersCreated++
    }

    const { data: members } = await query.graph({ entity: "member", fields: ["id"], filters: { email: spec.email } })

    // Stock location, fulfilment set, service zone, shipping options.
    let [loc] = await stockLocationModule.listStockLocations({ name: `${spec.name} Warehouse` })
    if (!loc) {
      const { result: locations } = await createSellerStockLocationsWorkflow(container).run({
        input: {
          seller_id: sellerId,
          locations: [
            {
              name: `${spec.name} Warehouse`,
              address: { city: spec.address.city, country_code: "GB", address_1: spec.address.address_1, postal_code: spec.address.postal_code },
            },
          ],
        },
      })
      loc = locations[0]
      await link.create({
        [Modules.STOCK_LOCATION]: { stock_location_id: loc.id },
        [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
      })
      await linkSalesChannelsToStockLocationWorkflow(container).run({ input: { id: loc.id, add: [salesChannelId] } })
      await createLocationFulfillmentSetWorkflow(container).run({
        input: { location_id: loc.id, fulfillment_set_data: { name: `${spec.name} delivery`, type: "shipping" } },
      })
      const { data: [withSet] } = await query.graph({
        entity: "stock_location",
        fields: ["id", "fulfillment_sets.id"],
        filters: { id: loc.id },
      })
      const setId = withSet?.fulfillment_sets?.[0]?.id
      if (!setId) throw new Error(`No fulfilment set for ${spec.name}`)
      const { result: zones } = await createServiceZonesWorkflow(container).run({
        input: { data: [{ fulfillment_set_id: setId, name: `${spec.name} United Kingdom`, geo_zones: [{ country_code: "gb", type: "country" as const }] }] },
      })
      await createSellerShippingOptionsWorkflow(container).run({
        input: {
          seller_id: sellerId,
          shipping_options: spec.shipping.map((o) => ({
            name: o.name,
            price_type: "flat",
            provider_id: "manual_manual",
            service_zone_id: zones[0].id,
            shipping_profile_id: sharedProfileId,
            type: { label: o.label, description: o.description, code: o.code },
            prices: [
              { currency_code: "gbp", amount: o.amount },
              { region_id: region.id, amount: o.amount },
            ],
            rules: [
              { attribute: "enabled_in_store", value: "true", operator: "eq" },
              { attribute: "is_return", value: "false", operator: "eq" },
            ],
          })),
        } as any,
      })
    }
    shops.set(spec.key, { spec, sellerId, memberId: members[0].id, locationId: loc.id })
  }
  summary.sellers_created = sellersCreated
  if (passwordNote) summary.seller_passwords = passwordNote

  // Store default location: if unset (cleared in step 1), use the first shop.
  {
    const [s] = await storeModule.listStores()
    if (!s.default_location_id) {
      await updateStoresWorkflow(container).run({
        input: { selector: { id: s.id }, update: { default_location_id: shops.get("women")!.locationId } },
      })
    }
  }

  /* =========================================================== 6. products */
  log("Step 6: products")
  const usedHandles = new Set<string>()
  type Planned = { spec: ProductSpec; handle: string }
  const planned: Planned[] = specs.map((spec) => {
    const base = spec.handle ?? slug(spec.title)
    let handle = base
    let i = 2
    while (usedHandles.has(handle)) handle = `${base}-${i++}`
    usedHandles.add(handle)
    return { spec, handle }
  })
  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
    filters: { handle: planned.map((p) => p.handle) },
  })
  const haveProduct = new Set(existingProducts.map((p: any) => p.handle))
  const skuFor = (spec: ProductSpec, size: string) =>
    `CP-${DEPARTMENT_CODES[spec.department]}-${String(spec.n).padStart(3, "0")}-${size.replace(/\s+/g, "").replace(/years/, "Y").replace(/months/, "M").replace(/One ?size/i, "OS").toUpperCase()}`

  const toCreate = planned.filter((p) => !haveProduct.has(p.handle))
  for (const part of chunk(toCreate, 10)) {
    const products = part.map(({ spec, handle }) => {
      const sizes = SIZE_SETS[spec.sizes]
      const image = px(spec.pexels_id)
      return {
        title: spec.title,
        handle,
        description: spec.description,
        status: ProductStatus.PUBLISHED,
        thumbnail: image,
        images: [{ url: image }],
        weight: spec.weight,
        category_ids: [catIdByHandle.get(spec.category)!],
        attributes: [
          { id: attrs.get("size").id, value_ids: sizes.map((s) => valueId("size", s)) },
          { id: attrs.get("color").id, value_ids: [valueId("color", spec.colour)] },
          { id: attrs.get("material").id, value_ids: [valueId("material", spec.material)] },
        ],
        variants: sizes.map((size) => ({
          title: size,
          sku: skuFor(spec, size),
          weight: spec.weight,
          options: { Size: size, Colour: spec.colour, Material: spec.material },
        })),
      }
    })
    await createProductsWorkflow(container).run({
      input: { created_by: shops.get(part[0].spec.shop)!.memberId, products } as any,
    })
  }
  summary.products_created = toCreate.length

  /* ================================================ 6b. Turkish text (metadata) */
  // Stored next to the English fields, which stay untouched: product metadata.title_tr /
  // description_tr and seller metadata.description_tr. Other metadata keys are kept. A product or
  // shop with no entry in the translation files has the keys removed, so the shop shows the English text.
  log("Step 6b: Turkish text on metadata")
  {
    const withTr = (cur: any, tr: Record<string, string | undefined>) => {
      const next: Record<string, unknown> = { ...(cur ?? {}) }
      for (const [k, v] of Object.entries(tr)) {
        if (typeof v === "string" && v.trim()) next[k] = v
        else delete next[k]
      }
      return next
    }
    let productsTr = 0
    const { data: trProducts } = await query.graph({
      entity: "product",
      fields: ["id", "handle", "metadata"],
      filters: { handle: planned.map((p) => p.handle) },
      pagination: { take: 10000 },
    })
    for (const p of trProducts as any[]) {
      const tr = PRODUCTS_TR[p.handle]
      const next = withTr(p.metadata, { title_tr: tr?.title, description_tr: tr?.description })
      if (sameJson(p.metadata ?? {}, next)) continue
      await updateProductsWorkflow(container).run({ input: { selector: { id: p.id }, update: { metadata: next } } as any })
      productsTr++
    }
    let shopsTr = 0
    for (const shop of shops.values()) {
      const { data: [cur] } = await query.graph({ entity: "seller", fields: ["id", "metadata"], filters: { id: shop.sellerId } })
      const next = withTr((cur as any)?.metadata, { description_tr: SHOPS_TR[shop.spec.key]?.description })
      if (sameJson((cur as any)?.metadata ?? {}, next)) continue
      await updateSellersWorkflow(container).run({ input: { selector: { id: shop.sellerId }, update: { metadata: next } } })
      shopsTr++
    }
    summary.turkish_text = {
      products_updated: productsTr,
      shops_updated: shopsTr,
      products_with_translation: planned.filter((p) => PRODUCTS_TR[p.handle]).length,
      shops_with_translation: SHOPS.filter((s) => SHOPS_TR[s.key]).length,
      unknown_handles_in_products_tr: Object.keys(PRODUCTS_TR).filter((h) => !usedHandles.has(h)),
    }
  }

  /* ============================================================= 7. offers */
  log("Step 7: offers")
  const { data: prods } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "variants.id", "variants.sku"],
    filters: { handle: planned.map((p) => p.handle) },
  })
  const prodByHandle = new Map<string, any>(prods.map((p: any) => [p.handle, p]))
  const sellerIds = [...shops.values()].map((s) => s.sellerId)
  const { data: existingOffers } = await query.graph({
    entity: "offer",
    fields: ["id", "sku", "seller_id", "variant_id"],
    filters: { seller_id: sellerIds },
    pagination: { take: 10000 },
  })
  const haveOffer = new Set(existingOffers.map((o: any) => `${o.seller_id}|${o.sku}`))

  const wanted: any[] = []
  for (const { spec, handle } of planned) {
    const prod = prodByHandle.get(handle)
    if (!prod) throw new Error(`Product ${handle} missing after creation`)
    const offers: { shop: ShopRuntime; price: number; suffix: string }[] = [
      { shop: shops.get(spec.shop)!, price: spec.price, suffix: "" },
    ]
    if (spec.second) offers.push({ shop: shops.get(spec.second.shop)!, price: spec.second.price, suffix: `-${spec.second.shop.toUpperCase().slice(0, 3)}` })
    for (const o of offers) {
      for (const v of prod.variants) {
        const sku = `${v.sku}${o.suffix}`
        if (haveOffer.has(`${o.shop.sellerId}|${sku}`)) continue
        wanted.push({
          seller_id: o.shop.sellerId,
          created_by: o.shop.memberId,
          variant_id: v.id,
          shipping_profile_id: sharedProfileId,
          sku,
          prices: [{ amount: o.price, currency_code: "gbp" }],
          inventory_items: [{ sku, stock_levels: [{ location_id: o.shop.locationId, stocked_quantity: STOCK_PER_VARIANT }] }],
        })
      }
    }
  }
  for (const part of chunk(wanted, 50)) {
    await createOffersWorkflow(container).run({ input: { offers: part } })
  }
  summary.offers_created = wanted.length

  /* ============================================================== 8. sales */
  log("Step 8: sale price lists")
  const { data: allOffers } = await query.graph({
    entity: "offer",
    fields: ["id", "sku", "seller_id", "variant_id"],
    filters: { seller_id: sellerIds },
    pagination: { take: 10000 },
  })
  const offerBySku = new Map<string, any>(allOffers.map((o: any) => [`${o.seller_id}|${o.sku}`, o]))
  let saleProducts = 0
  let salePricesCreated = 0
  let priceListsCreated = 0
  const byShop = new Map<string, { price: any; spec: ProductSpec }[]>()
  for (const { spec, handle } of planned) {
    if (!spec.sale) continue
    const shop = shops.get(spec.shop)!
    const prod = prodByHandle.get(handle)
    const list = byShop.get(spec.shop) ?? []
    for (const v of prod.variants) {
      const offer = offerBySku.get(`${shop.sellerId}|${v.sku}`)
      if (!offer) throw new Error(`Offer for ${v.sku} missing`)
      const amount = Math.round(spec.price * (1 - spec.sale / 100) * 100) / 100
      list.push({ spec, price: { variant_id: v.id, currency_code: "gbp", amount, rules: { offer_id: offer.id } } })
    }
    byShop.set(spec.shop, list)
    saleProducts++
  }
  for (const [key, entries] of byShop) {
    const shop = shops.get(key)!
    const title = `Sample sale - ${shop.spec.name}`
    const { data: found } = await query.graph({ entity: "price_list", fields: ["id"], filters: { title } })
    if (found.length) continue
    await createSellerPriceListsWorkflow(container).run({
      input: {
        seller_id: shop.sellerId,
        price_lists_data: [
          {
            title,
            description: "Sample sale prices for demonstration.",
            type: "sale",
            status: "active",
            prices: entries.map((e) => e.price),
          },
        ],
      } as any,
    })
    priceListsCreated++
    salePricesCreated += entries.length
  }
  summary.sale_products = saleProducts
  summary.sale_price_lists_created = priceListsCreated
  summary.sale_prices_created = salePricesCreated

  /* ===================================================== 8b. index engine */
  // The store lists offers through the Index module. `medusa exec` runs in its own
  // process, so a running API does not see this run's changes and keeps serving the
  // old index (on a database that held the demo data: 244 demo offers with no GBP
  // price, and none of the new ones). POST /admin/index/sync does not rebuild it on
  // a single-process server (it only looks for configuration changes), so the index
  // tables are emptied here; the API rebuilds them from the database when it starts.
  try {
    await knex.raw("truncate table index_data, index_relation, index_metadata, index_sync cascade")
    summary.index = "Index tables emptied. RESTART THE API NOW: it rebuilds the index on start (a few seconds). Until then the store lists no offers."
  } catch (e: any) {
    summary.index = `Could not empty the index tables (${e.message}). If /store/offers is empty or stale, empty index_data, index_relation, index_metadata and index_sync by hand and restart the API.`
  }

  /* ======================================================== 9. revalidation */
  log("Step 9: storefront revalidation")
  const tags = new Set<string>(["products", "offers", "categories", "sellers", "collections"])
  for (const h of catIdByHandle.keys()) tags.add(`category-${h}`)
  for (const h of DEMO_CATEGORY_HANDLES) tags.add(`category-${h}`)
  for (const { handle } of planned) tags.add(`product-${handle}`)
  for (const h of DEMO_PRODUCT_HANDLES) tags.add(`product-${h}`)
  for (const s of SHOPS) tags.add(`seller-${toHandle(s.name)}`)
  for (const n of DEMO_SELLER_NAMES) tags.add(`seller-${toHandle(n)}`)
  const url = process.env.STOREFRONT_REVALIDATE_URL
  const secret = process.env.STOREFRONT_REVALIDATE_SECRET
  if (url && secret) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-revalidate-secret": secret },
        body: JSON.stringify({ tags: [...tags] }),
      })
      summary.revalidate = `POST ${url} -> ${res.status}`
    } catch (e: any) {
      summary.revalidate = `FAILED (${e.message}); run the curl below`
    }
  } else {
    summary.revalidate = "STOREFRONT_REVALIDATE_URL / STOREFRONT_REVALIDATE_SECRET not set; run the curl below"
  }
  summary.revalidate_curl =
    `curl -X POST "$STOREFRONT_REVALIDATE_URL" -H "Content-Type: application/json" -H "x-revalidate-secret: $STOREFRONT_REVALIDATE_SECRET" -d '{"tags":["products","offers","categories","sellers","collections"]}'`

  /* ============================================================== summary */
  const count = async (entity: string, filters: any = {}) =>
    (await query.graph({ entity, fields: ["id"], filters, pagination: { take: 20000 } })).data.length
  summary.totals = {
    categories: await count("product_category", { handle: [...catIdByHandle.keys()] }),
    products: await count("product", { handle: planned.map((p) => p.handle) }),
    offers: await count("offer", { seller_id: sellerIds }),
    sample_sellers: sellerIds.length,
  }
  console.log("\n===== CATALOGUE SUMMARY =====")
  console.log(JSON.stringify(summary, null, 2))
  console.log("=============================\n")
}
