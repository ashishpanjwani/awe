/// Premium is sold through Google Play in the Android app and recorded on
/// users/{uid} by verifyPlaySubscription; the web reads that record but has
/// no checkout of its own. Prices are the ones published in the Terms.

export const PLANS = {
  monthly: { title: "Monthly", price: "₹59", period: "/month", sku: "awe_premium_monthly" },
  annual: { title: "Annual", price: "₹499", period: "/year", sku: "awe_premium_annual" },
} as const;

export const TRIAL_BADGE = "7 days free";

export function manageSubscriptionUrl(type: "monthly" | "annual" | null): string {
  const sku = PLANS[type ?? "monthly"].sku;
  return `https://play.google.com/store/account/subscriptions?sku=${sku}&package=com.feelsgood.awe`;
}
