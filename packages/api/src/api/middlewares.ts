import crypto from "crypto"
import { defineMiddlewares } from "@medusajs/medusa"
import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * Checkout switch (server side).
 *
 * CHECKOUT_DISABLED=true  -> placing an order (POST /store/carts/:id/complete) and starting a payment
 *                            (POST /store/payment-collections/:id/payment-sessions) are refused with 403.
 * CHECKOUT_PASS=<secret>  -> a request that carries the header `x-checkout-pass: <secret>` is let through,
 *                            so the owner can test payments on the real site while it is closed to everyone else.
 *                            Empty CHECKOUT_PASS = no bypass is possible.
 *
 * The settings are read on every request. The pass is compared in constant time and is never logged.
 */
const MESSAGE = "Checkout is switched off: these are sample shops and products."

const setting = (name: string) => (process.env[name] || "").trim()

const sha = (v: string) => crypto.createHash("sha256").update(v, "utf8").digest()

export const passMatches = (given: unknown, wanted: string): boolean => {
  if (!wanted) return false
  const g = Array.isArray(given) ? given[0] : given
  if (typeof g !== "string" || !g) return false
  // Hash both sides first so the comparison always runs over 32 bytes, whatever was sent.
  return crypto.timingSafeEqual(sha(g), sha(wanted))
}

export function checkoutSwitch(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  if (setting("CHECKOUT_DISABLED").toLowerCase() !== "true") return next()
  if (passMatches(req.headers["x-checkout-pass"], setting("CHECKOUT_PASS"))) return next()
  return res.status(403).json({ type: "not_allowed", message: MESSAGE })
}

export default defineMiddlewares({
  routes: [
    { matcher: "/store/carts/:id/complete", method: ["POST"], middlewares: [checkoutSwitch] },
    { matcher: "/store/payment-collections/:id/payment-sessions", method: ["POST"], middlewares: [checkoutSwitch] },
  ],
})
