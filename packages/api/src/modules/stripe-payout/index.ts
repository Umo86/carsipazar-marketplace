import { ModuleProvider } from "@medusajs/framework/utils"
import { MercurModules } from "@mercurjs/types"
import { CarsiPazarStripePayoutProviderService } from "./service"

export default ModuleProvider(MercurModules.PAYOUT, {
  services: [CarsiPazarStripePayoutProviderService],
})
