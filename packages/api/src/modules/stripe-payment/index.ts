import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import { CarsiPazarStripePaymentProviderService } from "./service"

export default ModuleProvider(Modules.PAYMENT, {
  services: [CarsiPazarStripePaymentProviderService],
})
