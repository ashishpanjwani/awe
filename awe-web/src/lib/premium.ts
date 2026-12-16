/// Premium is sold through Google Play in the Android app and recorded on
/// users/{uid} by verifyPlaySubscription; the web reads that record but has
/// no checkout of its own. Prices are the ones published in the Terms.

export const PLANS = {
  monthly: { title: "Monthly", period: "/month", sku: "awe_premium_monthly" },
  annual: { title: "Annual", period: "/year", sku: "awe_premium_annual" },
} as const;

/// Rupees in India (set by hand on Google Play), US dollars everywhere else,
/// as on the landing page. Google Play charges other countries the local
/// equivalent of the dollar price; the web only shows the reference figure.
const PRICES = {
  inr: { monthly: "₹59", annual: "₹499" },
  usd: { monthly: "$2.99", annual: "$19.99" },
} as const;

/// The reader's currency, judged from their time zone like the landing page.
export function localCurrency(): keyof typeof PRICES {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    return /^Asia\/(Kolkata|Calcutta)$/.test(tz) ? "inr" : "usd";
  } catch {
    return "usd";
  }
}

export function planPrice(plan: keyof typeof PLANS): string {
  return PRICES[localCurrency()][plan];
}

export const TRIAL_BADGE = "7 days free";

export function manageSubscriptionUrl(type: "monthly" | "annual" | null): string {
  const sku = PLANS[type ?? "monthly"].sku;
  return `https://play.google.com/store/account/subscriptions?sku=${sku}&package=com.feelsgood.awe`;
}
