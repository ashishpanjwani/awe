import type { Metadata } from "next";
import { LegalPage, type Block } from "@/components/LegalPage";
import { FEEDBACK_EMAIL as EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy Policy" };

// Kept word for word with awe-app/lib/screens/privacy_policy_screen.dart.
const BLOCKS: Block[] = [
  { h: "Overview" },
  { p: 'Awe ("we", "us", "our") is a daily wonder discovery app that surfaces one extraordinary phenomenon, tradition, or place from around the world each day, along with curated collections and an interactive atlas. This policy covers the Android app, the web app at app.getawe.in and our website getawe.in. It explains what data we collect, why we collect it, and how you can control your information.' },
  { h: "Data controller & contact" },
  { p: `Data controller: Ashish Panjwani, who operates Awe. For questions or data requests: ${EMAIL}` },
  { h: "What we collect" },
  { li: "Account information: When you sign in with Google Sign-In (Firebase Auth) we receive your name, email address, and optional profile photo. We store a simple profile document in Firestore to personalise the app." },
  { li: "Wonder interactions: likes (saved wonders), daily viewing streak, total wonders viewed, and countries discovered through wonders. These are stored under your user document in Firestore." },
  { li: "Notifications: Daily reminders are scheduled locally on your device. We don’t collect or store a push token or any other device identifier for them." },
  { li: "Daily public content: Daily Wonder entries are stored globally by UTC date and are not linked to your identity." },
  { li: "Usage analytics: We use Google Analytics for Firebase on our website, the web app and the Android app to see how Awe is used: the pages and screens you visit, the stories you open and read to the end, the stories you keep (with the feeling you pick, but never the words of your note), shares, your reminder setting, and visits to Premium and subscriptions you start. When you’re signed in, these events are linked to your account ID and to whether you have Premium. Google also records your device or browser type, the app version, and an approximate location (country and city) worked out from your IP address. We don’t collect your device’s advertising ID." },
  { li: "Crash reports: When the Android app crashes, Firebase Crashlytics sends us a report with the error, your device model, Android version, app version and account ID, so we can fix it." },
  { h: "Cookies" },
  { p: "Our website and the web app use Google Analytics cookies (named _ga and _ga_ followed by an ID) to tell one visit from another. They are set on getawe.in, last up to two years, and are used only for analytics. We use no advertising cookies. The web app also keeps you signed in using your browser’s local storage. The Android app uses no cookies." },
  { p: "You can block or delete cookies in your browser settings, or install Google’s opt-out add-on at tools.google.com/dlpage/gaoptout." },
  { h: "How we use data" },
  { li: "Authenticate you and keep you signed in across sessions." },
  { li: "Display your wonder streak, liked wonders, and countries explored." },
  { li: "Schedule your daily wonder reminder on your device at your chosen time." },
  { li: "Understand which stories and features readers use, so we can make Awe better." },
  { li: "Find and fix crashes and bugs." },
  { li: "Comply with legal obligations." },
  { h: "Legal basis (EU/EEA users)" },
  { p: "Where applicable, our lawful bases for processing personal data include: performance of contract (account & sync), consent (optional features you turn on), and legitimate interests (understanding how Awe is used, fixing crashes, and security), balanced against your rights." },
  { h: "Third-party services & processors" },
  { p: "We rely on third-party services to operate the app, including but not limited to:" },
  { li: "Firebase (Auth & Firestore) — authentication and cloud data storage." },
  { li: "Google Sign-In — authentication and basic profile." },
  { li: "Google Analytics for Firebase — usage analytics for the website, the web app and the Android app." },
  { li: "Firebase Crashlytics — crash reports from the Android app." },
  { li: "Gemini AI (Google) — AI-powered wonder content generation. Text input used for generation is not used to train Google's models under our API agreement." },
  { li: "Unsplash — public image URLs for wonder entries." },
  { li: "Google Play Billing — processes Premium payments. We receive your subscription status (plan, renewal date and a purchase reference), never your card or bank details." },
  { p: "These processors have their own privacy practices and may store or process data in different countries. We don’t sell your data or use it for advertising." },
  { h: "Data storage & transfers" },
  { p: "Your data is stored in Firebase (Firestore) and may be hosted in multiple countries. By using the app you consent to transfers to and processing in other jurisdictions. Data is encrypted in transit (TLS) and we rely on Firebase for encryption at rest." },
  { h: "Retention" },
  { p: "We retain your account profile and user data while your account exists. When you delete your account, associated data will be removed from active databases. Awe keeps no backups of its own. Google, which hosts our database, may hold copies in its own disaster-recovery systems for a short time before erasing them. Google Analytics keeps events for up to 14 months and Crashlytics keeps crash reports for 90 days, after which Google deletes them. Deleting your account doesn’t remove these automatically; email us and we’ll delete your analytics data." },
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
  return <LegalPage title="Privacy Policy" effective="December 16, 2026" blocks={BLOCKS} subject="Awe: privacy / data request" />;
}
