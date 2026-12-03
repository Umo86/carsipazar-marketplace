// Stripe payment provider ids. The Mercur Stripe connector registers as "pp_stripe-connector_stripe";
// Medusa's stock Stripe provider as "pp_stripe_stripe".
export const STRIPE_CONNECTOR_ID = 'pp_stripe-connector_stripe';

export const isStripeConnector = (providerId?: string | null) => !!providerId && providerId.startsWith('pp_stripe-connector_');

/** Any Stripe card provider this storefront can take a card payment with. */
export const isStripeCard = (providerId?: string | null) => !!providerId && (providerId.startsWith('pp_stripe_') || isStripeConnector(providerId));

// Visible texts for the card step live in the dictionaries (stripe.* keys).
