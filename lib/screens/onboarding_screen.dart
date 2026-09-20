import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:awe/widgets/bottom_nav_shell.dart';
import 'package:awe/widgets/cta_button.dart';

const Color _ink = Color(0xFFF4F1EA);
const Color _buttonLabel = Color(0xFF0B1622);

class _Beat {
  const _Beat({
    required this.label,
    required this.body,
    required this.veil,
    this.prompt,
    this.imagePath,
  });

  final String label;
  final String body;
  final String? prompt;
  final Color veil;
  final String? imagePath;
}

const List<_Beat> _beats = [
  _Beat(
    label: 'WHEREVER YOU ARE',
    body:
        'Right now, you are holding a rectangle of glass. Somewhere else, four far stranger things are going on.',
    prompt: 'SHOW ME THE FIRST',
    veil: Color(0xFF080D12),
  ),
  _Beat(
    label: 'ICELAND, IN WINTER',
    body:
        'The northern lights give off a sound very like birdsong. No ear can hear it. You need a radio receiver and a loop of wire.',
    prompt: 'AND?',
    veil: Color(0xFF0A1F28),
    imagePath: 'assets/images/aurora.jpg',
  ),
  _Beat(
    label: 'BALI, FOR A THOUSAND YEARS',
    body:
        'Priests decide which farms get water, not the government. When scientists finally modelled the system, it turned out to be close to the best possible schedule.',
    prompt: 'GO ON',
    veil: Color(0xFF141F16),
    imagePath: 'assets/images/temple.jpg',
  ),
  _Beat(
    label: 'PERU, EVERY JUNE',
    body:
        'The last Inca rope bridge still hangs over the Apurímac. Four villages cut it down every June and reweave it from grass in three days, by hand, to honour the people who built the first one.',
    prompt: 'ONE MORE',
    veil: Color(0xFF241A10),
    imagePath: 'assets/images/qeswachaka.jpg',
  ),
  _Beat(
    label: 'THE PACIFIC, 4 KM DOWN',
    body:
        'A whale that died decades ago is still feeding a whole town of creatures on the sea floor. Not one of them has ever seen daylight.',
    prompt: 'SO WHAT?',
    veil: Color(0xFF050C16),
    imagePath: 'assets/images/whalefall.jpg',
  ),
  _Beat(
    label: 'THIS IS AWE',
    body:
        'Four things you had probably not heard anywhere. There are thousands more, and some are close enough to walk to.',
    veil: Color(0xFF080D12),
  ),
];

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key, this.onFinished});
  final VoidCallback? onFinished;

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  int _index = 0;

  void _advance() =>
      setState(() => _index = math.min(_index + 1, _beats.length - 1));

  void _reset() => setState(() => _index = 0);

  /// Persists completion, then replaces the current route with today's
  /// story so the momentum from the sequence isn't spent on a stop at '/'.
  Future<void> _finish() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('onboarding_completed', true);
    widget.onFinished?.call();
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(builder: (_) => const BottomNavShell()),
    );
  }

  @override
  Widget build(BuildContext context) {
    final beat = _beats[_index];
    final isLast = _index == _beats.length - 1;

    return Scaffold(
      backgroundColor: beat.veil,
      body: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: _advance,
        child: Stack(
          fit: StackFit.expand,
          children: [
            _Background(beat: beat),
            SafeArea(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(30, 64, 30, 48),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _ProgressTicks(index: _index, count: _beats.length),
                    const SizedBox(height: 34),
                    _RevealOnChange(
                      duration: const Duration(milliseconds: 400),
                      child: Text(
                        beat.label,
                        key: ValueKey(beat.label),
                        style: GoogleFonts.jetBrainsMono(
                          fontSize: 11,
                          fontWeight: FontWeight.w500,
                          letterSpacing: 11 * 0.24,
                          color: _ink,
                        ),
                      ),
                    ),
                    const SizedBox(height: 26),
                    Expanded(
                      child: _RevealOnChange(
                        duration: const Duration(milliseconds: 550),
                        child: Text(
                          beat.body,
                          key: ValueKey(beat.body),
                          style: GoogleFonts.newsreader(
                            fontSize: 30,
                            fontWeight: FontWeight.w400,
                            height: 1.34,
                            color: _ink,
                          ),
                        ),
                      ),
                    ),
                    if (isLast)
                      _CloseBlock(
                        onTakeMeToToday: _finish,
                        onRunItAgain: _reset,
                      )
                    else
                      _PromptRow(label: beat.prompt!),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Full-bleed photograph under a flat colour veil at 80%. Beats without a
/// photograph are the veil colour alone, so the tint reads the same either way.
class _Background extends StatelessWidget {
  const _Background({required this.beat});
  final _Beat beat;

  @override
  Widget build(BuildContext context) {
    final path = beat.imagePath;
    return AnimatedSwitcher(
      duration: const Duration(milliseconds: 500),
      child: path == null
          ? ColoredBox(key: ValueKey(beat.label), color: beat.veil)
          : Stack(
              key: ValueKey(beat.label),
              fit: StackFit.expand,
              children: [
                Image.asset(path, fit: BoxFit.cover),
                ColoredBox(color: beat.veil.withValues(alpha: 0.8)),
              ],
            ),
    );
  }
}

class _ProgressTicks extends StatelessWidget {
  const _ProgressTicks({required this.index, required this.count});
  final int index;
  final int count;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        for (var i = 0; i < count; i++) ...[
          if (i > 0) const SizedBox(width: 5),
          Expanded(
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 300),
              curve: Curves.ease,
              height: 2,
              decoration: BoxDecoration(
                color: _ink.withValues(alpha: i <= index ? 0.85 : 0.2),
                borderRadius: BorderRadius.circular(9),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

class _PromptRow extends StatelessWidget {
  const _PromptRow({required this.label});
  final String label;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 20),
      child: Row(
        children: [
          const _NudgingChevron(),
          const SizedBox(width: 12),
          Text(
            label,
            style: GoogleFonts.jetBrainsMono(
              fontSize: 10.5,
              fontWeight: FontWeight.w500,
              letterSpacing: 10.5 * 0.16,
              color: _ink.withValues(alpha: 0.75),
            ),
          ),
        ],
      ),
    );
  }
}

class _NudgingChevron extends StatefulWidget {
  const _NudgingChevron();

  @override
  State<_NudgingChevron> createState() => _NudgingChevronState();
}

class _NudgingChevronState extends State<_NudgingChevron>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 900),
  )..repeat(reverse: true);

  late final Animation<double> _offset = Tween<double>(begin: 0, end: 5)
      .animate(CurvedAnimation(parent: _controller, curve: Curves.easeInOut));

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final stroke = BorderSide(color: _ink.withValues(alpha: 0.6), width: 1.5);
    return AnimatedBuilder(
      animation: _offset,
      builder: (_, child) =>
          Transform.translate(offset: Offset(0, _offset.value), child: child),
      child: Transform.rotate(
        angle: -math.pi / 4,
        child: Container(
          width: 16,
          height: 16,
          decoration: BoxDecoration(
            border: Border(right: stroke, bottom: stroke),
          ),
        ),
      ),
    );
  }
}

class _CloseBlock extends StatelessWidget {
  const _CloseBlock({required this.onTakeMeToToday, required this.onRunItAgain});
  final VoidCallback? onTakeMeToToday;
  final VoidCallback onRunItAgain;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return _RevealUp(
      duration: const Duration(milliseconds: 600),
      delay: const Duration(milliseconds: 200),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(height: 1, color: _ink.withValues(alpha: 0.2)),
          const SizedBox(height: 22),
          Text(
            'Awe brings you one a day.',
            style: GoogleFonts.newsreader(
              fontSize: 19,
              fontWeight: FontWeight.w400,
              height: 1.5,
              color: _ink.withValues(alpha: 0.85),
            ),
          ),
          const SizedBox(height: 22),
          Theme(
            data: theme.copyWith(
              colorScheme: theme.colorScheme.copyWith(
                secondary: _ink,
                onSecondary: _buttonLabel,
              ),
            ),
            child: CtaButton(
              label: 'Start with today’s',
              onPressed: onTakeMeToToday,
              labelStyle: GoogleFonts.newsreader(
                fontSize: 17,
                fontWeight: FontWeight.w500,
                color: _buttonLabel,
              ),
            ),
          ),
          const SizedBox(height: 10),
          GestureDetector(
            onTap: onRunItAgain,
            behavior: HitTestBehavior.opaque,
            child: SizedBox(
              height: 40,
              child: Center(
                child: Text(
                  '‹ RUN IT AGAIN',
                  style: GoogleFonts.jetBrainsMono(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w500,
                    letterSpacing: 10.5 * 0.16,
                    color: _ink.withValues(alpha: 0.7),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Fades and lifts its child by 18px whenever the child's key changes.
class _RevealOnChange extends StatelessWidget {
  const _RevealOnChange({required this.duration, required this.child});
  final Duration duration;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return AnimatedSwitcher(
      duration: duration,
      switchInCurve: Curves.ease,
      switchOutCurve: Curves.ease,
      layoutBuilder: (current, previous) => Stack(
        alignment: Alignment.topLeft,
        children: [...previous, if (current != null) current],
      ),
      transitionBuilder: (child, animation) => FadeTransition(
        opacity: animation,
        child: AnimatedBuilder(
          animation: animation,
          builder: (_, inner) => Transform.translate(
            offset: Offset(0, 18 * (1 - animation.value)),
            child: inner,
          ),
          child: child,
        ),
      ),
      child: child,
    );
  }
}

/// One-shot fade and 18px lift on mount, after an optional delay.
class _RevealUp extends StatefulWidget {
  const _RevealUp({
    required this.duration,
    required this.child,
    this.delay = Duration.zero,
  });

  final Duration duration;
  final Duration delay;
  final Widget child;

  @override
  State<_RevealUp> createState() => _RevealUpState();
}

class _RevealUpState extends State<_RevealUp>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: widget.delay + widget.duration,
  )..forward();

  late final Animation<double> _reveal = CurvedAnimation(
    parent: _controller,
    curve: Interval(
      widget.delay.inMilliseconds / (widget.delay + widget.duration).inMilliseconds,
      1.0,
      curve: Curves.ease,
    ),
  );

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: _reveal,
      child: AnimatedBuilder(
        animation: _reveal,
        builder: (_, child) => Transform.translate(
          offset: Offset(0, 18 * (1 - _reveal.value)),
          child: child,
        ),
        child: widget.child,
      ),
    );
  }
}
