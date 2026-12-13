import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:awe/services/auth_service.dart';
import 'package:awe/theme.dart';
import 'package:awe/utils/browser_info.dart';

/// The sign-in screen: the deer, the wordmark, one Google button. Awe has
/// no guest mode, so this is the only way in for a signed-out user.
class WelcomeScreen extends StatefulWidget {
  const WelcomeScreen({super.key});

  @override
  State<WelcomeScreen> createState() => _WelcomeScreenState();
}

class _WelcomeScreenState extends State<WelcomeScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _fadeController = AnimationController(
    duration: const Duration(milliseconds: 900),
    vsync: this,
  );
  late final Animation<double> _fade =
      CurvedAnimation(parent: _fadeController, curve: Curves.easeOut);
  late final TapGestureRecognizer _termsTap = TapGestureRecognizer()
    ..onTap = () => Navigator.of(context).pushNamed('/terms');
  late final TapGestureRecognizer _privacyTap = TapGestureRecognizer()
    ..onTap = () => Navigator.of(context).pushNamed('/privacy');
  bool _isLoading = false;

  @override
  void initState() {
    super.initState();

    try {
      if (isInAppBrowser()) {
        try {
          debugPrint(
              '[Welcome] In-app browser detected. UA: ${userAgentString()}');
        } catch (_) {}
      }
    } catch (_) {}

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      if (MediaQuery.disableAnimationsOf(context)) {
        _fadeController.value = 1;
      } else {
        _fadeController.forward();
      }
      if (AuthService().isLoggedIn) {
        Navigator.of(context).pushNamedAndRemoveUntil('/', (route) => false);
      }
    });
  }

  Future<void> _handleGoogleSignIn() async {
    setState(() => _isLoading = true);

    try {
      final user = await AuthService().signInWithGoogle();
      if (user != null && mounted) {
        Navigator.of(context).pushNamedAndRemoveUntil('/', (route) => false);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Sign in failed. Please try again.')),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  @override
  void dispose() {
    _fadeController.dispose();
    _termsTap.dispose();
    _privacyTap.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final legal = GoogleFonts.sourceSans3(
      fontSize: 12,
      height: 1.4,
      color: AweColors.muted,
    );
    final link = legal.copyWith(
      decoration: TextDecoration.underline,
      decorationColor: AweColors.muted,
    );

    return Scaffold(
      backgroundColor: AweColors.background,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(24, 48, 24, 6),
          child: FadeTransition(
            opacity: _fade,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Align(
                  alignment: Alignment.centerLeft,
                  child: Image.asset('assets/icons/awe_mascot.png', width: 104),
                ),
                const SizedBox(height: 22),
                Text(
                  'AWE',
                  style: GoogleFonts.bigShoulders(
                    fontSize: 100,
                    fontWeight: FontWeight.w900,
                    height: .86,
                    color: AweColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 18),
                Text(
                  'Let the world surprise you.',
                  style: GoogleFonts.newsreader(
                    fontSize: 23,
                    fontWeight: FontWeight.w600,
                    height: 1.25,
                    color: AweColors.textPrimary,
                  ),
                ),
                const Spacer(),
                SizedBox(
                  height: 56,
                  child: FilledButton(
                    onPressed: _isLoading ? null : _handleGoogleSignIn,
                    style: FilledButton.styleFrom(
                      backgroundColor: AweColors.textPrimary,
                      foregroundColor: AweColors.background,
                      disabledBackgroundColor:
                          AweColors.textPrimary.withValues(alpha: .85),
                      disabledForegroundColor: AweColors.background,
                      shape: const StadiumBorder(),
                      elevation: 0,
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (_isLoading)
                          const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: AweColors.background,
                            ),
                          )
                        else
                          Image.asset('assets/icons/google_g.png',
                              width: 20, height: 20),
                        const SizedBox(width: 12),
                        Text(
                          _isLoading ? 'Signing in…' : 'Continue with Google',
                          style: GoogleFonts.sourceSans3(
                            fontSize: 17,
                            fontWeight: FontWeight.w600,
                            color: AweColors.background,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Text.rich(
                  TextSpan(
                    style: legal,
                    children: [
                      const TextSpan(
                          text: 'By continuing, you agree to Awe’s '),
                      TextSpan(
                          text: 'Terms', style: link, recognizer: _termsTap),
                      const TextSpan(text: ' and '),
                      TextSpan(
                          text: 'Privacy Policy',
                          style: link,
                          recognizer: _privacyTap),
                      const TextSpan(text: '.'),
                    ],
                  ),
                  textAlign: TextAlign.center,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
