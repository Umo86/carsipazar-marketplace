import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import { CarsiPazarEmailProviderService } from "./service"

export default ModuleProvider(Modules.NOTIFICATION, {
  services: [CarsiPazarEmailProviderService],
})
