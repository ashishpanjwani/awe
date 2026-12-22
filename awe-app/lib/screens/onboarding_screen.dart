import 'dart:math' as math;
import 'dart:ui' show ImageFilter;

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:awe/services/auth_service.dart';
import 'package:awe/theme.dart';

/// Guess First: a four-question quiz that is the onboarding. Spec and
/// reference screenshots live in new-onboarding/guess-first/.

const String _deer = 'assets/icons/awe_deer.png';
const Color _stage = Color(0xFF0F1114);
const Cubic _overshoot = Cubic(.2, 1.4, .4, 1);

class _Fact {
  const _Fact({
    required this.place,
    required this.short,
    required this.question,
    required this.options,
    required this.right,
    required this.truth,
    required this.image,
    required this.veil,
  });

  final String place;
  final String short;
  final String question;
  final List<String> options;
  final int right;
  final String truth;
  final String image;
  final Color veil;
}

const List<_Fact> _facts = [
  _Fact(
    place: 'ICELAND, IN WINTER',
    short: 'Iceland',
    question: 'The northern lights make a sound. What does it sound like?',
    options: ['Nothing at all', 'Birdsong', 'Distant thunder'],
    right: 1,
    truth:
        'Very like birdsong. No ear can hear it. You need a radio receiver and a loop of wire.',
    image: 'assets/images/aurora.jpg',
    veil: Color(0xFF0A1F28),
  ),
  _Fact(
    place: 'BALI, FOR A THOUSAND YEARS',
    short: 'Bali',
    question: 'Who decides which rice farms in Bali get water?',
    options: ['The government', 'Temple priests', 'Whoever pays most'],
    right: 1,
    truth:
        'Priests, for about a thousand years. When scientists modelled their schedule, it came out close to the best possible one.',
    image: 'assets/images/temple.jpg',
    veil: Color(0xFF141F16),
  ),
  _Fact(
    place: 'PERU, EVERY JUNE',
    short: 'Peru',
    question: 'How often is the last Inca rope bridge rebuilt?',
    options: ['Never, it’s the original', 'Every fifty years', 'Every June'],
    right: 2,
    truth:
        'Every June. Four villages cut it down and reweave it from grass in three days, by hand.',
    image: 'assets/images/qeswachaka.jpg',
    veil: Color(0xFF241A10),
  ),
  _Fact(
    place: 'THE PACIFIC, 4 KM DOWN',
    short: 'The Pacific',
    question: 'How long can one dead whale feed life on the deep sea floor?',
    options: ['A few weeks', 'About a year', 'Decades'],
    right: 2,
    truth:
        'Decades. A whole town of creatures lives off it, and not one of them has ever seen daylight.',
    image: 'assets/images/whalefall.jpg',
    veil: Color(0xFF050C16),
  ),
];

/// Indexed by how many of the four were new to the user.
const List<(String, String)> _outcomes = [
  (
    'YOU KNEW ALL FOUR',
    'That’s rare. Awe still has hundreds of stories, and we’d bet most of them are new to you.'
  ),
  (
    'ONE WAS NEW TO YOU',
    'You know your world well. Awe still has hundreds of stories you haven’t met.'
  ),
  ('TWO WERE NEW TO YOU', 'You knew half. The other half is why Awe exists.'),
  (
    'THREE WERE NEW TO YOU',
    'You knew one. There are hundreds more like these, and most will be new to you too.'
  ),
  (
    'ALL FOUR WERE NEW TO YOU',
    'That’s the feeling Awe is built for: the world turning out stranger than your best guess.'
  ),
];

TextStyle _mono(double size, double tracking, Color color) =>
    GoogleFonts.ibmPlexMono(
      fontSize: size,
      fontWeight: FontWeight.w500,
      letterSpacing: size * tracking,
      color: color,
    );

TextStyle _display(double size, double height, Color color) =>
    GoogleFonts.bigShoulders(
      fontSize: size,
      fontWeight: FontWeight.w900,
      height: height,
      color: color,
    );

Duration _motion(BuildContext context, int ms) =>
    MediaQuery.disableAnimationsOf(context)
        ? Duration.zero
        : Duration(milliseconds: ms);

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key, this.onFinished});
  final VoidCallback? onFinished;

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  int _q = -1; // -1 intro, 0..3 question, 4 end
  int? _picked;
  List<bool> _results = [];
  bool _signingIn = false;
  final FocusNode _nextFocus = FocusNode();

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    for (final f in _facts) {
      precacheImage(AssetImage(f.image), context);
    }
  }

  @override
  void dispose() {
    _nextFocus.dispose();
    super.dispose();
  }

  void _start() => setState(() => _q = 0);

  void _pick(int k) {
    if (_picked != null) return;
    final fact = _facts[_q];
    final right = k == fact.right;
    setState(() {
      _picked = k;
      _results = [..._results, right];
    });
    SemanticsService.sendAnnouncement(
      View.of(context),
      right
          ? 'Correct'
          : 'Not quite, the answer is ${fact.options[fact.right]}',
      TextDirection.ltr,
    );
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _nextFocus.requestFocus();
    });
  }

  void _next() => setState(() {
        _q++;
        _picked = null;
      });

  void _restart() => setState(() {
        _q = -1;
        _picked = null;
        _results = [];
      });

  /// Persists completion once the user has signed in, then hands over to
  /// [OnboardingScreen.onFinished], or to the root if there isn't one.
  Future<void> _finish() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('onboarding_completed', true);
    if (widget.onFinished != null) {
      widget.onFinished!();
    } else if (mounted) {
      Navigator.of(context).pushNamedAndRemoveUntil('/', (r) => false);
    }
  }

  /// A returning reader has done this before, so they skip the questions
  /// for the usual sign-in screen and won't be shown them again.
  Future<void> _toWelcome() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('onboarding_completed', true);
    if (mounted) Navigator.of(context).pushNamed('/welcome');
  }

  Future<void> _signIn() async {
    setState(() => _signingIn = true);
    try {
      final user = await AuthService().signInWithGoogle();
      if (user != null) await _finish();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Sign in failed. Please try again.')),
        );
      }
    } finally {
      if (mounted) setState(() => _signingIn = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final Widget page;
    if (_q < 0) {
      page = _Intro(onStart: _start, onSignIn: _toWelcome);
    } else if (_q < _facts.length) {
      page = _Question(
        key: ValueKey(_q),
        index: _q,
        picked: _picked,
        onPick: _pick,
        onNext: _next,
        nextFocus: _nextFocus,
      );
    } else {
      page = _End(
        results: _results,
        signingIn: _signingIn,
        onGoogle: _signIn,
        onAgain: _restart,
      );
    }
    return Scaffold(
      backgroundColor: _q >= _facts.length ? AweColors.background : _stage,
      body: AnimatedSwitcher(
        duration: _motion(context, 350),
        child: KeyedSubtree(key: ValueKey(_q), child: page),
      ),
    );
  }
}

/// Top and bottom padding from the spec, pushed clear of notches and home
/// indicators on devices whose insets are larger.
EdgeInsets _pagePadding(
    BuildContext context, double top, double side, double bottom) {
  final inset = MediaQuery.viewPaddingOf(context);
  return EdgeInsets.fromLTRB(
    side,
    math.max(top, inset.top + 12),
    side,
    math.max(bottom, inset.bottom + 12),
  );
}

// ---------------------------------------------------------------- intro

class _Intro extends StatelessWidget {
  const _Intro({required this.onStart, required this.onSignIn});
  final VoidCallback onStart;
  // A returning reader, after a reinstall or on a new phone, goes
  // straight to sign-in instead of through the questions.
  final VoidCallback onSignIn;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: const BoxDecoration(
        gradient: RadialGradient(
          center: Alignment(0, -0.64),
          radius: 1.1,
          colors: [Color(0xFF2A1A12), _stage],
          stops: [0, 0.62],
        ),
      ),
      child: Padding(
        padding: _pagePadding(context, 64, 26, 34),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _PopIn(
              duration: 700,
              child: Row(
                children: [
                  Image.asset(_deer, width: 84, height: 84),
                  const SizedBox(width: 14),
                  Text(
                    'AWE',
                    style: _display(54, 1, AweColors.paper)
                        .copyWith(letterSpacing: 54 * .02),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 28),
            Text('BEFORE YOU START',
                style: _mono(11, .24, AweColors.deerCoral)),
            const SizedBox(height: 12),
            Text('FOUR\nQUESTIONS', style: _display(76, .84, AweColors.paper)),
            const SizedBox(height: 18),
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 320),
              child: Text(
                'Most people get one right. Think you can beat that?',
                style: GoogleFonts.newsreader(
                  fontSize: 21,
                  fontWeight: FontWeight.w600,
                  height: 1.4,
                  color: AweColors.paper.withValues(alpha: .86),
                ),
              ),
            ),
            const Spacer(),
            _Pill(
              label: 'Ask me the first one',
              fill: AweColors.paper,
              text: AweColors.textPrimary,
              onTap: onStart,
            ),
            const SizedBox(height: 10),
            Center(
              child: TextButton(
                onPressed: onSignIn,
                style: TextButton.styleFrom(
                  foregroundColor: AweColors.paper,
                  padding: const EdgeInsets.all(8),
                ),
                child: Text(
                  'ALREADY READING AWE? SIGN IN',
                  style:
                      _mono(10.5, .16, AweColors.paper.withValues(alpha: .7)),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ------------------------------------------------------------- question

class _Question extends StatelessWidget {
  const _Question({
    super.key,
    required this.index,
    required this.picked,
    required this.onPick,
    required this.onNext,
    required this.nextFocus,
  });

  final int index;
  final int? picked;
  final ValueChanged<int> onPick;
  final VoidCallback onNext;
  final FocusNode nextFocus;

  @override
  Widget build(BuildContext context) {
    final fact = _facts[index];
    final answered = picked != null;
    final right = picked == fact.right;
    final last = index == _facts.length - 1;

    return Stack(
      fit: StackFit.expand,
      children: [
        AnimatedScale(
          scale: answered ? 1 : 1.04,
          duration: _motion(context, 1200),
          curve: Curves.ease,
          child: Image.asset(fact.image, fit: BoxFit.cover),
        ),
        AnimatedOpacity(
          opacity: answered ? .78 : 1,
          duration: _motion(context, 900),
          curve: Curves.ease,
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  fact.veil.withAlpha(0xF0),
                  fact.veil.withAlpha(0xD9),
                  fact.veil.withAlpha(0xF2),
                ],
                stops: const [0, .55, 1],
              ),
            ),
          ),
        ),
        Padding(
          padding: _pagePadding(context, 56, 22, 30),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  _PopBadge(pop: answered && right),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _Ticks(filled: index + (answered ? 1 : 0)),
                  ),
                  const SizedBox(width: 12),
                  ConstrainedBox(
                    constraints: const BoxConstraints(minWidth: 32),
                    child: Text(
                      '${index + 1}/${_facts.length}',
                      textAlign: TextAlign.right,
                      style: _mono(
                          10.5, .16, AweColors.paper.withValues(alpha: .75)),
                    ),
                  ),
                ],
              ),
              Expanded(
                child: SingleChildScrollView(
                  physics: const ClampingScrollPhysics(),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const SizedBox(height: 34),
                      Text(
                        fact.place,
                        style: _mono(
                            10.5, .22, AweColors.paper.withValues(alpha: .78)),
                      ),
                      const SizedBox(height: 12),
                      _Reveal(
                        duration: 550,
                        child: _BalancedText(
                          fact.question,
                          style: GoogleFonts.newsreader(
                            fontSize: 29,
                            fontWeight: FontWeight.w600,
                            height: 1.2,
                            color: AweColors.paper,
                          ),
                        ),
                      ),
                      const SizedBox(height: 24),
                      for (var k = 0; k < fact.options.length; k++) ...[
                        if (k > 0) const SizedBox(height: 9),
                        _Option(
                          letter: String.fromCharCode(65 + k),
                          label: fact.options[k],
                          state: !answered
                              ? _OptState.open
                              : k == fact.right
                                  ? _OptState.right
                                  : k == picked
                                      ? _OptState.wrong
                                      : _OptState.dim,
                          showTrueTag: answered && !right,
                          onTap: () => onPick(k),
                        ),
                      ],
                      if (answered) ...[
                        const SizedBox(height: 16),
                        _Reveal(
                          duration: 500,
                          delay: 150,
                          child: _Truth(right: right, text: fact.truth),
                        ),
                      ],
                      const SizedBox(height: 16),
                    ],
                  ),
                ),
              ),
              if (answered)
                _Reveal(
                  duration: 400,
                  delay: 350,
                  lift: 0,
                  child: _Pill(
                    label: last ? 'See how you did' : 'Next question',
                    height: 54,
                    fill: AweColors.paper,
                    text: AweColors.textPrimary,
                    focusNode: nextFocus,
                    onTap: onNext,
                  ),
                )
              else
                const SizedBox(height: 54),
            ],
          ),
        ),
      ],
    );
  }
}

class _Ticks extends StatelessWidget {
  const _Ticks({required this.filled});
  final int filled;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        for (var i = 0; i < _facts.length; i++) ...[
          if (i > 0) const SizedBox(width: 5),
          Expanded(
            child: AnimatedContainer(
              duration: _motion(context, 300),
              curve: Curves.ease,
              height: 2,
              decoration: BoxDecoration(
                color: AweColors.paper.withValues(alpha: i < filled ? .85 : .2),
                borderRadius: BorderRadius.circular(9),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

enum _OptState { open, right, wrong, dim }

class _Option extends StatefulWidget {
  const _Option({
    required this.letter,
    required this.label,
    required this.state,
    required this.showTrueTag,
    required this.onTap,
  });

  final String letter;
  final String label;
  final _OptState state;
  final bool showTrueTag;
  final VoidCallback onTap;

  @override
  State<_Option> createState() => _OptionState();
}

class _OptionState extends State<_Option> {
  bool _down = false;

  void _press(bool down) {
    if (widget.state == _OptState.open) setState(() => _down = down);
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.state;
    final d = _motion(context, 300);
    final isRight = s == _OptState.right;
    final isWrong = s == _OptState.wrong;

    final fill = isRight
        ? AweColors.paper
        : isWrong
            ? _stage.withValues(alpha: .55)
            : _stage.withValues(alpha: .42);
    final border = isRight
        ? AweColors.paper
        : isWrong
            ? AweColors.deerCoral
            : AweColors.paper.withValues(alpha: .28);
    final chipFill = isRight
        ? AweColors.textPrimary
        : isWrong
            ? AweColors.deerCoral
            : AweColors.paper.withValues(alpha: .1);
    final chipText = isRight
        ? AweColors.paper
        : isWrong
            ? const Color(0xFF1A0B04)
            : AweColors.paper.withValues(alpha: .85);
    final icon = isRight
        ? Icons.check_rounded
        : isWrong
            ? Icons.close_rounded
            : null;
    final tag = isWrong
        ? 'YOUR GUESS'
        : isRight && widget.showTrueTag
            ? 'TRUE'
            : null;

    return Semantics(
      button: true,
      enabled: s == _OptState.open,
      label: '${widget.letter}, ${widget.label}',
      excludeSemantics: true,
      child: GestureDetector(
        onTapDown: (_) => _press(true),
        onTapUp: (_) => _press(false),
        onTapCancel: () => _press(false),
        onTap: s == _OptState.open ? widget.onTap : null,
        child: AnimatedScale(
          scale: _down ? .985 : 1,
          duration: _motion(context, 150),
          child: AnimatedOpacity(
            opacity: s == _OptState.dim ? .32 : 1,
            duration: d,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(18),
              child: BackdropFilter(
                filter: ImageFilter.blur(sigmaX: 10, sigmaY: 10),
                child: AnimatedContainer(
                  duration: d,
                  constraints: const BoxConstraints(minHeight: 58),
                  padding: const EdgeInsets.fromLTRB(10, 10, 16, 10),
                  decoration: BoxDecoration(
                    color: fill,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: border),
                  ),
                  child: Row(
                    children: [
                      AnimatedContainer(
                        duration: d,
                        width: 36,
                        height: 36,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: chipFill,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: icon == null
                            ? Text(widget.letter, style: _mono(12, 0, chipText))
                            : Icon(icon, size: 16, color: chipText),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: AnimatedDefaultTextStyle(
                          duration: d,
                          style: GoogleFonts.sourceSans3(
                            fontSize: 17,
                            fontWeight: FontWeight.w600,
                            color: isRight
                                ? AweColors.textPrimary
                                : AweColors.paper,
                          ),
                          child: Text(widget.label),
                        ),
                      ),
                      if (tag != null)
                        Text(
                          tag,
                          style: _mono(
                            9,
                            .16,
                            isWrong
                                ? AweColors.deerCoralSoft
                                : AweColors.textPrimary,
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _Truth extends StatelessWidget {
  const _Truth({required this.right, required this.text});
  final bool right;
  final String text;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(18),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 12, sigmaY: 12),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 16),
          decoration: BoxDecoration(
            color: _stage.withValues(alpha: .62),
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: AweColors.paper.withValues(alpha: .12)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                right ? 'YOU KNEW THIS ONE' : 'NEW TO YOU',
                style: _mono(
                    10, .2, right ? AweColors.paper : AweColors.deerCoralSoft),
              ),
              const SizedBox(height: 8),
              Text(
                text,
                style: GoogleFonts.newsreader(
                  fontSize: 18,
                  fontWeight: FontWeight.w400,
                  height: 1.5,
                  color: AweColors.paper.withValues(alpha: .94),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The 34px deer in the question bar. Plays a pop (scale up with a slight
/// tilt, then back) when [pop] turns true.
class _PopBadge extends StatefulWidget {
  const _PopBadge({required this.pop});
  final bool pop;

  @override
  State<_PopBadge> createState() => _PopBadgeState();
}

class _PopBadgeState extends State<_PopBadge>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 500),
  );

  @override
  void didUpdateWidget(_PopBadge old) {
    super.didUpdateWidget(old);
    if (widget.pop && !old.pop && !MediaQuery.disableAnimationsOf(context)) {
      _c.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _c,
      builder: (_, child) {
        // 0 → 1 → 0 over the run, eased on each half.
        final t = Curves.ease.transform(1 - (2 * _c.value - 1).abs());
        return Transform.rotate(
          angle: -6 * math.pi / 180 * t,
          child: Transform.scale(scale: 1 + .25 * t, child: child),
        );
      },
      child: Image.asset(_deer, width: 34, height: 34),
    );
  }
}

// ------------------------------------------------------------------ end

class _End extends StatelessWidget {
  const _End({
    required this.results,
    required this.signingIn,
    required this.onGoogle,
    required this.onAgain,
  });

  final List<bool> results;
  final bool signingIn;
  final VoidCallback onGoogle;
  final VoidCallback onAgain;

  @override
  Widget build(BuildContext context) {
    final newCount = results.where((r) => !r).length;
    final (heading, copy) = _outcomes[newCount];
    // The big number is the quiz score: how many the user got right.
    final big = _facts.length - newCount;

    return LayoutBuilder(
      builder: (context, box) => SingleChildScrollView(
        padding: _pagePadding(context, 56, 24, 28),
        child: ConstrainedBox(
          constraints: BoxConstraints(
            minHeight:
                box.maxHeight - _pagePadding(context, 56, 24, 28).vertical,
          ),
          child: IntrinsicHeight(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    _PopIn(
                      duration: 600,
                      child: Image.asset(_deer, width: 64, height: 64),
                    ),
                    const SizedBox(width: 14),
                    Text.rich(
                      TextSpan(children: [
                        TextSpan(
                          text: '$big',
                          style: _display(92, .8, AweColors.textPrimary),
                        ),
                        TextSpan(
                          text: ' / ${_facts.length}',
                          style: _display(34, .8, AweColors.muted),
                        ),
                      ]),
                    ),
                  ],
                ),
                const SizedBox(height: 22),
                Text(heading, style: _display(44, .88, AweColors.textPrimary)),
                const SizedBox(height: 10),
                Text(
                  copy,
                  style: GoogleFonts.newsreader(
                    fontSize: 19,
                    fontWeight: FontWeight.w500,
                    height: 1.45,
                    color: AweColors.textBody,
                  ),
                ),
                const SizedBox(height: 18),
                Container(height: 2, color: AweColors.textPrimary),
                for (var i = 0; i < _facts.length; i++)
                  Container(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    decoration: const BoxDecoration(
                      border: Border(bottom: BorderSide(color: AweColors.line)),
                    ),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            _facts[i].short,
                            style: GoogleFonts.sourceSans3(
                              fontSize: 15,
                              fontWeight: FontWeight.w600,
                              color: AweColors.textPrimary,
                            ),
                          ),
                        ),
                        Text(
                          results[i] ? 'YOU KNEW IT' : 'NEW TO YOU',
                          style: _mono(
                            9.5,
                            .16,
                            results[i] ? AweColors.muted : AweColors.deepCoral,
                          ),
                        ),
                      ],
                    ),
                  ),
                const SizedBox(height: 16),
                Text(
                  'Awe brings you one a day.',
                  style: GoogleFonts.newsreader(
                    fontSize: 17,
                    fontWeight: FontWeight.w400,
                    height: 1.45,
                    color: AweColors.textBody,
                  ),
                ),
                const SizedBox(height: 16),
                const Spacer(),
                _Pill(
                  label: signingIn ? 'Signing in…' : 'Continue with Google',
                  fill: AweColors.textPrimary,
                  text: AweColors.background,
                  leading: signingIn
                      ? null
                      : Image.asset('assets/icons/google_g.png',
                          width: 18, height: 18),
                  onTap: signingIn ? null : onGoogle,
                ),
                const SizedBox(height: 10),
                Center(
                  child: TextButton(
                    onPressed: signingIn ? null : onAgain,
                    style: TextButton.styleFrom(
                      foregroundColor: AweColors.muted,
                      padding: const EdgeInsets.all(8),
                    ),
                    child: Text('‹ PLAY IT AGAIN',
                        style: _mono(10.5, .16, AweColors.muted)),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// --------------------------------------------------------------- shared

/// Text with balanced line lengths, like CSS `text-wrap: balance`: the
/// narrowest width that keeps the same number of lines as the full width.
class _BalancedText extends StatelessWidget {
  const _BalancedText(this.text, {required this.style});
  final String text;
  final TextStyle style;

  @override
  Widget build(BuildContext context) {
    // Measure with the style the Text below will actually resolve to.
    final resolved = DefaultTextStyle.of(context).style.merge(style);
    return LayoutBuilder(builder: (context, box) {
      final painter = TextPainter(
        text: TextSpan(text: text, style: resolved),
        textDirection: TextDirection.ltr,
        textScaler: MediaQuery.textScalerOf(context),
      );
      int lines(double w) {
        painter.layout(maxWidth: w);
        return painter.computeLineMetrics().length;
      }

      final target = lines(box.maxWidth);
      var lo = box.maxWidth / 2, hi = box.maxWidth;
      if (target > 1) {
        while (hi - lo > 2) {
          final mid = (lo + hi) / 2;
          lines(mid) > target ? lo = mid : hi = mid;
        }
      }
      painter.dispose();
      return Align(
        alignment: Alignment.topLeft,
        child: SizedBox(
            width: target > 1 ? math.min(hi + 1, box.maxWidth) : box.maxWidth,
            child: Text(text, style: style)),
      );
    });
  }
}

class _Pill extends StatelessWidget {
  const _Pill({
    required this.label,
    required this.fill,
    required this.text,
    required this.onTap,
    this.height = 56,
    this.leading,
    this.focusNode,
  });

  final String label;
  final Color fill;
  final Color text;
  final VoidCallback? onTap;
  final double height;
  final Widget? leading;
  final FocusNode? focusNode;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: height,
      child: FilledButton(
        focusNode: focusNode,
        onPressed: onTap,
        style: FilledButton.styleFrom(
          backgroundColor: fill,
          foregroundColor: text,
          disabledBackgroundColor: fill.withValues(alpha: .85),
          disabledForegroundColor: text,
          shape: const StadiumBorder(),
          elevation: 0,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (leading != null) ...[leading!, const SizedBox(width: 10)],
            Text(
              label,
              style: GoogleFonts.sourceSans3(
                fontSize: 17,
                fontWeight: FontWeight.w600,
                color: text,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// One-shot fade (and lift, unless [lift] is 0) on mount, after [delay] ms.
class _Reveal extends StatefulWidget {
  const _Reveal({
    required this.duration,
    required this.child,
    this.delay = 0,
    this.lift = 18,
  });

  final int duration;
  final int delay;
  final double lift;
  final Widget child;

  @override
  State<_Reveal> createState() => _RevealState();
}

class _RevealState extends State<_Reveal> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: Duration(milliseconds: widget.delay + widget.duration),
  );
  late final Animation<double> _t = CurvedAnimation(
    parent: _c,
    curve: Interval(
      widget.delay / (widget.delay + widget.duration),
      1,
      curve: Curves.ease,
    ),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_c.status == AnimationStatus.dismissed) {
      MediaQuery.disableAnimationsOf(context) ? _c.value = 1 : _c.forward();
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: _t,
      child: AnimatedBuilder(
        animation: _t,
        builder: (_, child) => Transform.translate(
          offset: Offset(0, widget.lift * (1 - _t.value)),
          child: child,
        ),
        child: widget.child,
      ),
    );
  }
}

/// Scale .4 → 1 with a slight overshoot, fading in, on mount.
class _PopIn extends StatelessWidget {
  const _PopIn({required this.duration, required this.child});
  final int duration;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: _motion(context, duration),
      curve: _overshoot,
      builder: (_, t, child) => Opacity(
        opacity: t.clamp(0.0, 1.0),
        child: Transform.scale(
          scale: .4 + .6 * t,
          alignment: Alignment.centerLeft,
          child: child,
        ),
      ),
      child: child,
    );
  }
}
