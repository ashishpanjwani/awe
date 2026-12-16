import type { Metadata } from "next";
import { LegalPage, type Block } from "@/components/LegalPage";
import { FEEDBACK_EMAIL as EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy Policy" };

// Kept word for word with awe-app/lib/screens/privacy_policy_screen.dart.
const BLOCKS: Block[] = [
  { h: "Overview" },
  { p: 'Awe ("we", "us", "our") is a daily wonder discovery app that surfaces one extraordinary phenomenon, tradition, or place from around the world each day, along with curated collections and an interactive atlas. This policy explains what data we collect, why we collect it, and how you can control your information.' },
  { h: "Data controller & contact" },
  { p: `Data controller: Ashish Panjwani, who operates Awe. For questions or data requests: ${EMAIL}` },
  { h: "What we collect" },
  { li: "Account information: When you sign in with Google Sign-In (Firebase Auth) we receive your name, email address, and optional profile photo. We store a simple profile document in Firestore to personalise the app." },
  { li: "Wonder interactions: likes (saved wonders), daily viewing streak, total wonders viewed, and countries discovered through wonders. These are stored under your user document in Firestore." },
  { li: "Notifications: Daily reminders are scheduled locally on your device. We don’t collect or store a push token or any other device identifier for them." },
  { li: "Daily public content: Daily Wonder entries are stored globally by UTC date and are not linked to your identity." },
  { li: "Diagnostics and logs: basic error logs and anonymised diagnostics to improve reliability. We do not include third-party analytics SDKs." },
  { h: "How we use data" },
  { li: "Authenticate you and keep you signed in across sessions." },
  { li: "Display your wonder streak, liked wonders, and countries explored." },
  { li: "Schedule your daily wonder reminder on your device at your chosen time." },
  { li: "Diagnose and fix bugs; improve reliability with minimal, anonymised logs." },
  { li: "Comply with legal obligations." },
  { h: "Legal basis (EU/EEA users)" },
  { p: "Where applicable, our lawful bases for processing personal data include: performance of contract (account & sync), consent (optional features you turn on), and legitimate interests (service improvement and security), balanced against your rights." },
  { h: "Third-party services & processors" },
  { p: "We rely on third-party services to operate the app, including but not limited to:" },
  { li: "Firebase (Auth & Firestore) — authentication and cloud data storage." },
  { li: "Google Sign-In — authentication and basic profile." },
  { li: "Gemini AI (Google) — AI-powered wonder content generation. Text input used for generation is not used to train Google's models under our API agreement." },
  { li: "Unsplash — public image URLs for wonder entries." },
  { li: "Google Play Billing — processes Premium payments. We receive your subscription status (plan, renewal date and a purchase reference), never your card or bank details." },
  { p: "These processors have their own privacy practices and may store or process data in different countries." },
  { h: "Data storage & transfers" },
  { p: "Your data is stored in Firebase (Firestore) and may be hosted in multiple countries. By using the app you consent to transfers to and processing in other jurisdictions. Data is encrypted in transit (TLS) and we rely on Firebase for encryption at rest." },
  { h: "Retention" },
  { p: "We retain your account profile and user data while your account exists. When you delete your account, associated data will be removed from active databases. Some backups or logs may persist for up to 30 days." },
  { h: "Your choices & rights" },
  { p: "Depending on your jurisdiction, you may have rights to access, correct, delete, or port your data, restrict or object to certain processing, and lodge a complaint with a supervisory authority." },
  { p: `To exercise these rights, use Profile → Send feedback in the app or contact ${EMAIL}. To delete your account, use Settings → Delete Account in the app, or email us from the address you signed in with.` },
  { h: "Notifications" },
  { p: "Daily wonder reminders are optional. You can enable or disable them in Settings, or revoke the permission in your device settings. If you turn them off, the scheduled reminders are cancelled on your device. Nothing is sent to us either way." },
  { h: "Children" },
  { p: `Awe is suitable for all ages, but signing in creates an account with personal data, so the app is not directed to children under 13. If you are under the age at which you can consent to data processing where you live (for example 16 in some EU countries, or 18 in India), please use Awe with a parent or guardian’s permission. If we learn we have collected personal data from a child without the required consent, we will delete it. Parents can contact us at ${EMAIL}.` },
  { h: "Security" },
  { p: `We use administrative, technical, and physical safeguards to protect personal data. However, no system is completely secure — if you suspect a breach contact ${EMAIL} immediately.` },
  { h: "Changes to this policy" },
  { p: "We may update this policy to reflect new features or legal requirements. We will post the updated policy in the app and on our website, and update the Effective date at the top." },
  { h: "How to contact us" },
  { p: `For questions, data access requests, or concerns: ${EMAIL}` },
];

export default function PrivacyPage() {
  return <LegalPage title="Privacy Policy" effective="October 22, 2026" blocks={BLOCKS} subject="Awe: privacy / data request" />;
}
