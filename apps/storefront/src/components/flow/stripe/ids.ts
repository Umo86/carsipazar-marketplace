// Stripe payment provider ids. The Mercur Stripe connector registers as "pp_stripe-connector_stripe";
// Medusa's stock Stripe provider as "pp_stripe_stripe".
export const STRIPE_CONNECTOR_ID = 'pp_stripe-connector_stripe';

export const isStripeConnector = (providerId?: string | null) => !!providerId && providerId.startsWith('pp_stripe-connector_');

/** Any Stripe card provider this storefront can take a card payment with. */
export const isStripeCard = (providerId?: string | null) => !!providerId && (providerId.startsWith('pp_stripe_') || isStripeConnector(providerId));

export const CARD_TITLE = 'Card payment';
export const CARD_UNAVAILABLE = 'Card payment is not available right now. Please try again later.';
