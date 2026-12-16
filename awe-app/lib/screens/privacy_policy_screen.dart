import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:awe/theme.dart';

class PrivacyPolicyScreen extends StatelessWidget {
  const PrivacyPolicyScreen({super.key});

  static const _effectiveDate = 'December 16, 2026';
  static const _contactEmail = 'madebyfeelsgood@gmail.com';

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AweColors.background,
      appBar: AppBar(
        backgroundColor: AweColors.background,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new,
              size: 20, color: AweColors.textPrimary),
          onPressed: () => Navigator.of(context).maybePop(),
        ),
        actions: [
          IconButton(
            tooltip: 'Contact / Data request',
            icon: const Icon(Icons.email_outlined, color: AweColors.textPrimary),
            onPressed: () => _contact(context),
          ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(24, 6, 24, 32),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // The screen's only title — same treatment as Settings.
            Text(
              'PRIVACY POLICY',
              style: GoogleFonts.bigShoulders(
                fontSize: 46,
                fontWeight: FontWeight.w900,
                height: 0.88,
                color: AweColors.textPrimary,
              ),
            ),
            const SizedBox(height: 12),
            Text(
              'Effective date: $_effectiveDate',
              style: GoogleFonts.ibmPlexMono(
                  fontSize: 11,
                  letterSpacing: 0.4,
                  color: AweColors.deepCoral),
            ),
            const SizedBox(height: 20),
            _heading('Overview'),
            _body(
                'Awe ("we", "us", "our") is a daily wonder discovery app that surfaces one extraordinary phenomenon, tradition, or place from around the world each day, along with curated collections and an interactive atlas. This policy covers the Android app, the web app at app.getawe.in and our website getawe.in. It explains what data we collect, why we collect it, and how you can control your information.'),
            _heading('Data controller & contact'),
            _body(
                'Data controller: Ashish Panjwani, who operates Awe. For questions or data requests: $_contactEmail'),
            _heading('What we collect'),
            _bullet(
                'Account information: When you sign in with Google Sign-In (Firebase Auth) we receive your name, email address, and optional profile photo. We store a simple profile document in Firestore to personalise the app.'),
            _bullet(
                'Wonder interactions: likes (saved wonders), daily viewing streak, total wonders viewed, and countries discovered through wonders. These are stored under your user document in Firestore.'),
            _bullet(
                'Notifications: Daily reminders are scheduled locally on your device. We don’t collect or store a push token or any other device identifier for them.'),
            _bullet(
                'Daily public content: Daily Wonder entries are stored globally by UTC date and are not linked to your identity.'),
            _bullet(
                'Usage analytics: We use Google Analytics for Firebase on our website, the web app and the Android app to see how Awe is used: the pages and screens you visit, the stories you open and read to the end, the stories you keep (with the feeling you pick, but never the words of your note), shares, your reminder setting, and visits to Premium and subscriptions you start. When you’re signed in, these events are linked to your account ID and to whether you have Premium. Google also records your device or browser type, the app version, and an approximate location (country and city) worked out from your IP address. We don’t collect your device’s advertising ID.'),
            _bullet(
                'Crash reports: When the Android app crashes, Firebase Crashlytics sends us a report with the error, your device model, Android version, app version and account ID, so we can fix it.'),
            _heading('Cookies'),
            _body(
                'Our website and the web app use Google Analytics cookies (named _ga and _ga_ followed by an ID) to tell one visit from another. They are set on getawe.in, last up to two years, and are used only for analytics. We use no advertising cookies. The web app also keeps you signed in using your browser’s local storage. The Android app uses no cookies.'),
            _body(
                'You can block or delete cookies in your browser settings, or install Google’s opt-out add-on at tools.google.com/dlpage/gaoptout.'),
            _heading('How we use data'),
            _bullet('Authenticate you and keep you signed in across sessions.'),
            _bullet(
                'Display your wonder streak, liked wonders, and countries explored.'),
            _bullet(
                'Schedule your daily wonder reminder on your device at your chosen time.'),
            _bullet(
                'Understand which stories and features readers use, so we can make Awe better.'),
            _bullet(
                'Find and fix crashes and bugs.'),
            _bullet('Comply with legal obligations.'),
            _heading('Legal basis (EU/EEA users)'),
            _body(
                'Where applicable, our lawful bases for processing personal data include: performance of contract (account & sync), consent (optional features you turn on), and legitimate interests (understanding how Awe is used, fixing crashes, and security), balanced against your rights.'),
            _heading('Third-party services & processors'),
            _body(
                'We rely on third-party services to operate the app, including but not limited to:'),
            _bullet(
                'Firebase (Auth & Firestore) — authentication and cloud data storage.'),
            _bullet('Google Sign-In — authentication and basic profile.'),
            _bullet(
                'Google Analytics for Firebase — usage analytics for the website, the web app and the Android app.'),
            _bullet(
                'Firebase Crashlytics — crash reports from the Android app.'),
            _bullet(
                'Gemini AI (Google) — AI-powered wonder content generation. Text input used for generation is not used to train Google\'s models under our API agreement.'),
            _bullet('Unsplash — public image URLs for wonder entries.'),
            _bullet(
                'Google Play Billing — processes Premium payments. We receive your subscription status (plan, renewal date and a purchase reference), never your card or bank details.'),
            _body(
                'These processors have their own privacy practices and may store or process data in different countries. We don’t sell your data or use it for advertising.'),
            _heading('Data storage & transfers'),
            _body(
                'Your data is stored in Firebase (Firestore) and may be hosted in multiple countries. By using the app you consent to transfers to and processing in other jurisdictions. Data is encrypted in transit (TLS) and we rely on Firebase for encryption at rest.'),
            _heading('Retention'),
            _body(
                'We retain your account profile and user data while your account exists. When you delete your account, associated data will be removed from active databases. Awe keeps no backups of its own. Google, which hosts our database, may hold copies in its own disaster-recovery systems for a short time before erasing them. Google Analytics keeps events for up to 14 months and Crashlytics keeps crash reports for 90 days, after which Google deletes them. Deleting your account doesn’t remove these automatically; email us and we’ll delete your analytics data.'),
            _heading('Your choices & rights'),
            _body(
                'Depending on your jurisdiction, you may have rights to access, correct, delete, or port your data, restrict or object to certain processing, and lodge a complaint with a supervisory authority.'),
            _body(
                'To exercise these rights, use Profile → Send feedback in the app or contact $_contactEmail. To delete your account, use Settings → Delete Account in the app, or email us from the address you signed in with.'),
            _heading('Notifications'),
            _body(
                'Daily wonder reminders are optional. You can enable or disable them in Settings, or revoke the permission in your device settings. If you turn them off, the scheduled reminders are cancelled on your device. Nothing is sent to us either way.'),
            _heading('Children'),
            _body(
                'Awe is suitable for all ages, but signing in creates an account with personal data, so the app is not directed to children under 13. If you are under the age at which you can consent to data processing where you live (for example 16 in some EU countries, or 18 in India), please use Awe with a parent or guardian’s permission. If we learn we have collected personal data from a child without the required consent, we will delete it. Parents can contact us at $_contactEmail.'),
            _heading('Security'),
            _body(
                'We use administrative, technical, and physical safeguards to protect personal data. However, no system is completely secure — if you suspect a breach contact $_contactEmail immediately.'),
            _heading('Changes to this policy'),
            _body(
                'We may update this policy to reflect new features or legal requirements. We will post the updated policy in the app and on our website, and update the Effective date at the top.'),
            _heading('How to contact us'),
            Row(
              children: [
                Expanded(
                  child: Text(
                    'For questions, data access requests, or concerns: $_contactEmail',
                    style: GoogleFonts.sourceSans3(
                        fontSize: 15, height: 1.6, color: AweColors.textBody),
                  ),
                ),
                TextButton(
                  onPressed: () => _contact(context),
                  child: Text(
                    'Email us',
                    style: GoogleFonts.sourceSans3(
                        fontWeight: FontWeight.w600,
                        color: AweColors.deepCoral),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _heading(String text) {
    return Padding(
      padding: const EdgeInsets.only(top: 22, bottom: 8),
      child: Text(
        text,
        style:
            GoogleFonts.newsreader(fontSize: 18, color: AweColors.textPrimary),
      ),
    );
  }

  Widget _body(String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Text(
        text,
        style: GoogleFonts.sourceSans3(
            fontSize: 15, height: 1.6, color: AweColors.textBody),
      ),
    );
  }

  Widget _bullet(String text) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: 8, right: 10),
            child: Container(
              width: 5,
              height: 5,
              decoration: const BoxDecoration(
                color: Color(0xFFA08A64),
                shape: BoxShape.circle,
              ),
            ),
          ),
          Expanded(
            child: Text(
              text,
              style: GoogleFonts.sourceSans3(
                  fontSize: 15, height: 1.6, color: AweColors.textBody),
            ),
          ),
        ],
      ),
    );
  }

  static Future<void> _contact(BuildContext context) async {
    final uri = Uri(
      scheme: 'mailto',
      path: _contactEmail,
      queryParameters: {'subject': 'Awe: privacy / data request'},
    );
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not open mail app')),
      );
    }
  }
}
