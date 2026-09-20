import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:awe/bloc/auth_cubit.dart';
import 'package:awe/services/auth_service.dart';
import 'package:awe/theme.dart';
import 'package:awe/widgets/cta_button.dart';

/// Gates a guest action (liking a wonder, planning a trip, opening a tab
/// that's tied to an account) behind an inline sign-in.
///
/// If the visitor is already logged in this resolves to `true` immediately
/// with no UI. Otherwise it primes them with [headline]/[body] and signs in
/// right there in a bottom sheet — no navigating away — so the caller can
/// complete the original action the moment this returns `true`. Resolves to
/// `false` if they dismiss the sheet or cancel the Google picker.
Future<bool> requireLogin(
  BuildContext context, {
  required String headline,
  required String body,
}) async {
  if (AuthService().isLoggedIn) return true;
  final result = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    backgroundColor: AweColors.background,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
    ),
    builder: (_) => _LoginPromptSheet(headline: headline, body: body),
  );
  return result ?? false;
}

class _LoginPromptSheet extends StatefulWidget {
  const _LoginPromptSheet({required this.headline, required this.body});
  final String headline;
  final String body;

  @override
  State<_LoginPromptSheet> createState() => _LoginPromptSheetState();
}

class _LoginPromptSheetState extends State<_LoginPromptSheet> {
  bool _loading = false;
  String? _error;

  Future<void> _signIn() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      await context.read<AuthCubit>().signInWithGoogle();
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = "Couldn't sign in. Try again.";
      });
      return;
    }
    if (!mounted) return;
    // A cancelled Google picker resolves with no error and no user — leave
    // the sheet open rather than popping on a login that didn't happen. A
    // real success is popped by the BlocListener below, not here: that's
    // the same auth-state flip BottomNavShell reacts to, so the sheet only
    // ever closes once the rest of the app has actually caught up (it was
    // sticking around after a successful sign-in when this raced a raw
    // AuthService.isLoggedIn check instead).
    if (!AuthService().isLoggedIn) {
      setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocListener<AuthCubit, AuthState>(
      listenWhen: (previous, current) =>
          previous.user == null && current.user != null,
      listener: (context, state) => Navigator.of(context).pop(true),
      child: Padding(
        padding: EdgeInsets.fromLTRB(
            28, 28, 28, 28 + MediaQuery.of(context).padding.bottom),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Container(
                width: 36,
                height: 4,
                decoration: BoxDecoration(
                  color: AweColors.divider,
                  borderRadius: BorderRadius.circular(9),
                ),
              ),
            ),
            const SizedBox(height: 22),
            Text(
              widget.headline,
              style: GoogleFonts.newsreader(
                fontSize: 22,
                fontWeight: FontWeight.w600,
                color: AweColors.textPrimary,
              ),
            ),
            const SizedBox(height: 10),
            Text(
              widget.body,
              style: GoogleFonts.sourceSans3(
                fontSize: 15,
                height: 1.5,
                color: AweColors.textSecondary,
              ),
            ),
            const SizedBox(height: 22),
            CtaButton(
              label: _loading ? 'Signing in...' : 'Continue with Google',
              onPressed: _loading ? null : _signIn,
              loading: _loading,
            ),
            if (_error != null) ...[
              const SizedBox(height: 10),
              Text(
                _error!,
                textAlign: TextAlign.center,
                style: GoogleFonts.sourceSans3(
                  fontSize: 13,
                  color: AweColors.error,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
