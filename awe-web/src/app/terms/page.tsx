import type { Metadata } from "next";
import { LegalPage, type Block } from "@/components/LegalPage";
import { FEEDBACK_EMAIL as EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Terms & Conditions" };

// Kept word for word with awe-app/lib/screens/terms_and_conditions_screen.dart.
const BLOCKS: Block[] = [
  { h: "1. Overview" },
  { p: 'Welcome to Awe (the "App" or the "Service"), operated by Ashish Panjwani ("we", "us"). Awe is a daily wonder discovery app — each day it surfaces one extraordinary place, tradition, or natural phenomenon from around the world, alongside curated wonder collections, an atlas map, and a personal wonder history. By using the App you agree to be bound by these Terms. If you do not agree, do not use the App.' },
  { h: "2. Definitions" },
  { p: '"User" or "you" means any person using the App. "Content" means AI-generated wonder descriptions, images, and other material displayed within the App. "User Data" means your account profile, liked wonders, streak, and preferences stored under your account.' },
  { h: "3. Use of the Service" },
  { p: "The App lets you discover daily wonders, explore curated wonder collections (including premium collections), save and revisit liked wonders, view wonder locations on an atlas map, and maintain a discovery streak. You agree not to misuse the App, interfere with its operation, scrape its content, or use it for unlawful activities." },
  { h: "4. Accounts" },
  { p: "You may sign in using Google Sign-In / Firebase Auth. You are responsible for maintaining the confidentiality of your account credentials and for all activity under your account. If you are under the age at which you can consent to data processing where you live, you need a parent or guardian’s permission to create an account." },
  { h: "5. Notifications" },
  { p: "The App may show a daily notification on your device to remind you of your daily wonder. You control this permission; you can enable or disable notifications at any time in Settings or your device settings." },
  { h: "6. Third-party services & links" },
  { p: "The App integrates third-party services (Firebase, Google Sign-In, Gemini AI, Unsplash, etc.). Their terms and privacy policies apply independently. Awe is not responsible for the content or practices of third-party providers." },
  { h: "7. Subscriptions, cancellation & refunds" },
  { p: "Awe Premium costs ₹59 per month (Monthly plan) or ₹499 per year (Annual plan) in India. Elsewhere, it costs the local-currency equivalent of US$2.99 per month or US$19.99 per year. The price Google Play shows before you subscribe, including any local taxes, is the price you pay. Reading today’s wonder is always free." },
  { p: "Premium is billed through Google Play. New subscribers get the first 7 days free (one free trial per Google account), and you won’t be charged if you cancel before the trial ends." },
  { p: "Premium renews automatically at the end of each billing period (every month, or every year on the Annual plan) until you cancel. You can cancel anytime in Google Play (Payments & subscriptions → Subscriptions), and Premium stays active until the end of the period you have paid for. Switching between plans is handled by Google Play, which shows when the new plan starts before you confirm." },
  { p: "Subscription fees already paid are non-refundable, except where required by law or under Google Play’s refund policies. If you were charged in error or charged twice, email us within 7 days and we will refund the extra charge through Google Play." },
  { p: "We may change the Premium price. Google Play tells you in advance, and a new price applies only from your next billing period." },
  { h: "8. Termination" },
  { p: "We may suspend or terminate access for users who violate these Terms or misuse the Service. You may delete your account via the in-app flow; backups or logs may persist for a limited period as described in the Privacy Policy." },
  { h: "9. Disclaimers" },
  { p: 'THE APP IS PROVIDED "AS IS" WITHOUT WARRANTIES OF ANY KIND. WONDER CONTENT IS FOR EDUCATIONAL AND INSPIRATIONAL PURPOSES. TRAVEL CONDITIONS, SITE ACCESSIBILITY, AND LOCAL REGULATIONS MAY CHANGE — VERIFY CURRENT CONDITIONS BEFORE TRAVELING.' },
  { h: "10. Limitation of liability" },
  { p: "TO THE MAXIMUM EXTENT PERMITTED BY LAW, AWE WILL NOT BE LIABLE FOR INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES. OUR AGGREGATE LIABILITY IS LIMITED TO THE AMOUNTS YOU PAID US IN THE LAST 12 MONTHS, IF ANY." },
  { h: "11. Indemnification" },
  { p: "You agree to indemnify and hold Awe harmless from claims, losses, liabilities, damages, and expenses arising from your breach of these Terms or your misuse of the App." },
  { h: "12. Governing law" },
  { p: "These Terms are governed by the laws of India, without regard to conflict of law principles. Courts located in India shall have jurisdiction, subject to applicable consumer protection laws." },
  { h: "13. Changes to the Terms" },
  { p: "We may update these Terms from time to time. The Effective date at the top reflects when the current version became effective. Continued use after an update constitutes acceptance. Material changes will be communicated via in-app notice or email." },
  { h: "14. Severability & entire agreement" },
  { p: "If any provision of these Terms is found invalid or unenforceable, the remainder stays in effect. These Terms constitute the entire agreement between you and Awe regarding the App." },
  { h: "15. Contact" },
  { p: `Questions about these Terms? Contact: ${EMAIL}` },
];

export default function TermsPage() {
  return <LegalPage title="Terms & Conditions" effective="October 22, 2026" blocks={BLOCKS} subject="Awe: terms / question" />;
}
