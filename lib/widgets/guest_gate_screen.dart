import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:awe/theme.dart';
import 'package:awe/widgets/cta_button.dart';
import 'package:awe/widgets/login_prompt_sheet.dart';

/// Shown in place of a tab's real content when the visitor hasn't signed in.
/// Primes them on what the tab is for, then signs them in inline via
/// [requireLogin]. BottomNavShell watches login state reactively, so once
/// that resolves this gate is swapped out for the real tab automatically —
/// nothing here needs to navigate or rebuild anything itself.
class GuestGateScreen extends StatelessWidget {
  const GuestGateScreen({
    super.key,
    required this.icon,
    required this.headline,
    required this.body,
    this.dark = false,
  });

  final IconData icon;
  final String headline;
  final String body;

  /// Matches the Atlas tab's dark backdrop so the gate doesn't flash light
  /// over the globe view behind it.
  final bool dark;

  @override
  Widget build(BuildContext context) {
    final ink = dark ? Colors.white : AweColors.textPrimary;
    final muted = dark ? Colors.white70 : AweColors.textSecondary;

    return Container(
      color: dark ? const Color(0xFF091B26) : AweColors.background,
      child: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 36),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(icon, size: 40, color: muted),
                const SizedBox(height: 22),
                Text(
                  headline,
                  textAlign: TextAlign.center,
                  style: GoogleFonts.newsreader(
                    fontSize: 24,
                    fontWeight: FontWeight.w600,
                    color: ink,
                  ),
                ),
                const SizedBox(height: 12),
                Text(
                  body,
                  textAlign: TextAlign.center,
                  style: GoogleFonts.sourceSans3(
                    fontSize: 15,
                    height: 1.5,
                    color: muted,
                  ),
                ),
                const SizedBox(height: 30),
                CtaButton(
                  label: 'Log in to continue',
                  onPressed: () =>
                      requireLogin(context, headline: headline, body: body),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
