import 'dart:async';
import 'dart:ui' show BoxHeightStyle;
import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:awe/data/wonder_categories.dart';
import 'package:awe/models/wonder_user_state.dart';
import 'package:awe/services/auth_service.dart';
import 'package:awe/services/premium_service.dart';
import 'package:awe/services/wonder_user_service.dart';
import 'package:awe/theme.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  WonderUserState _wonderState = const WonderUserState();
  StreamSubscription<bool>? _premiumSub;

  @override
  void initState() {
    super.initState();
    _loadWonderStats();
    // Rebuild immediately when a purchase is confirmed so the premium row appears
    _premiumSub = PremiumService().onPremiumActivated.listen((_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _premiumSub?.cancel();
    super.dispose();
  }

  Future<void> _loadWonderStats() async {
    final state = await WonderUserService().getState();
    if (mounted) setState(() => _wonderState = state);
  }

  // Sorted by count first, then by the enum/list's own fixed order — so a
  // tie always resolves to the same answer instead of depending on
  // whatever incidental order the underlying Map happened to iterate in.
  static MapEntry<String, int>? _topEntry(
      Map<String, int> counts, List<String> order) {
    if (counts.isEmpty) return null;
    final entries = counts.entries.toList()
      ..sort((a, b) {
        final byCount = b.value.compareTo(a.value);
        if (byCount != 0) return byCount;
        return order.indexOf(a.key).compareTo(order.indexOf(b.key));
      });
    return entries.first;
  }

  static const _feelingOrder = [
    'Small',
    'Curious',
    'Unsettled',
    'Homesick',
    'Delighted'
  ];

  MapEntry<String, int>? get _topCategoryEntry => _topEntry(
      _wonderState.categoryCounts,
      WonderCategory.values.map((c) => c.name).toList());

  MapEntry<String, int>? get _topEmotionEntry => _topEntry(
      _wonderState.emotionCounts,
      WonderEmotion.values.map((e) => e.name).toList());

  /// The feeling chip picked most often in the Keep sheet, tallied across
  /// every wonder that's been kept. Null once none has been picked yet.
  MapEntry<String, int>? get _topFeelingEntry {
    final tally = <String, int>{};
    for (final details in _wonderState.keptWonderDetails.values) {
      final feeling = details.feeling;
      if (feeling == null) continue;
      tally[feeling] = (tally[feeling] ?? 0) + 1;
    }
    return _topEntry(tally, _feelingOrder);
  }

  void _showSubscriptionSheet(BuildContext context) {
    final svc = PremiumService();
    final isAnnual = svc.subscriptionType == 'annual';
    const months = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December'
    ];

    String fmtDate(DateTime? d) =>
        d != null ? '${months[d.month - 1]} ${d.day}, ${d.year}' : 'Unknown';

    final onTrial = svc.isOnTrial && svc.expiryDate != null;
    final billingLabel = onTrial ? 'Charges applicable from' : 'Renews on';
    final billingDate = fmtDate(svc.expiryDate?.toLocal());
    final priceStr = svc.subscriptionPriceFormatted ?? (isAnnual ? '—' : '—');
    final priceSuffix = isAnnual ? '/ year' : '/ month';

    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (_) => Container(
        decoration: const BoxDecoration(
          color: Color(0xFFFAF6F0),
          borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
        ),
        padding: const EdgeInsets.fromLTRB(28, 20, 28, 40),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Handle bar
            Center(
              child: Container(
                width: 36,
                height: 4,
                decoration: BoxDecoration(
                  color: const Color(0xFFD9CFBF),
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            const SizedBox(height: 24),

            // Header
            Row(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: AweColors.accentGold.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(Icons.workspace_premium,
                      color: AweColors.accentGold, size: 22),
                ),
                const SizedBox(width: 14),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Awe Premium',
                      style: GoogleFonts.newsreader(
                          fontSize: 20, color: AweColors.textPrimary),
                    ),
                    Row(
                      children: [
                        Container(
                          width: 7,
                          height: 7,
                          decoration: const BoxDecoration(
                            color: Color(0xFF4CAF50),
                            shape: BoxShape.circle,
                          ),
                        ),
                        const SizedBox(width: 5),
                        Text(
                          'Active',
                          style: GoogleFonts.ibmPlexMono(
                              fontSize: 11, color: Color(0xFF4CAF50)),
                        ),
                      ],
                    ),
                  ],
                ),
              ],
            ),

            const SizedBox(height: 28),

            // Details card
            Container(
              decoration: BoxDecoration(
                color: Colors.white,
                border: Border.all(color: const Color(0xFFECE3D4)),
                borderRadius: BorderRadius.circular(16),
              ),
              child: Column(
                children: [
                  _SheetRow(
                      label: 'Plan', value: isAnnual ? 'Annual' : 'Monthly'),
                  const Divider(height: 1, color: Color(0xFFF0E8DA)),
                  if (svc.expiryDate != null) ...[
                    _SheetRow(label: billingLabel, value: billingDate),
                    const Divider(height: 1, color: Color(0xFFF0E8DA)),
                  ],
                  _SheetRow(label: 'Price', value: '$priceStr $priceSuffix'),
                ],
              ),
            ),
            if (svc.expiryDate == null) ...[
              const SizedBox(height: 10),
              Text(
                'Billing date syncs on next app open',
                style: GoogleFonts.sourceSans3(
                    fontSize: 12, color: const Color(0xFF9A8C70)),
              ),
            ],

            const SizedBox(height: 24),

            // Manage button
            SizedBox(
              width: double.infinity,
              child: GestureDetector(
                onTap: () async {
                  final uri = Uri.parse(
                    'https://play.google.com/store/account/subscriptions'
                    '?sku=${isAnnual ? 'awe_premium_annual' : 'awe_premium_monthly'}'
                    '&package=com.feelsgood.awe',
                  );
                  try {
                    await launchUrl(uri, mode: LaunchMode.externalApplication);
                  } catch (_) {}
                },
                child: Container(
                  height: 52,
                  decoration: BoxDecoration(
                    color: AweColors.coral,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  alignment: Alignment.center,
                  child: Text(
                    'Manage Subscription',
                    style: GoogleFonts.sourceSans3(
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                      color: Colors.white,
                    ),
                  ),
                ),
              ),
            ),

            const SizedBox(height: 12),
            Center(
              child: Text(
                'To cancel, tap Manage Subscription → Cancel',
                style: GoogleFonts.sourceSans3(
                    fontSize: 12.5, color: const Color(0xFF9A8C70)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  String _initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+'));
    if (parts.length >= 2) return '${parts[0][0]}${parts[1][0]}'.toUpperCase();
    if (parts.isNotEmpty && parts[0].isNotEmpty)
      return parts[0][0].toUpperCase();
    return '?';
  }

  static String _formatJoinDate(DateTime? dt) {
    if (dt == null) return '';
    const months = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];
    return '${months[dt.month - 1]} ${dt.year}';
  }

  @override
  Widget build(BuildContext context) {
    final user = AuthService().currentUser;
    // First name only — the header has room for one word at this size.
    // Falls back to the email's local part for accounts with no name.
    final userName = (user?.name ?? '').trim();
    final firstName = userName.isEmpty
        ? (user?.email ?? '').split('@').first
        : userName.split(RegExp(r'\s+')).first;
    final joinDate = _formatJoinDate(user?.createdAt);
    final isPremium = PremiumService().isPremium;

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 22),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 24),
              // Profile head — avatar beside the name
              Row(
                children: [
                  Container(
                    width: 64,
                    height: 64,
                    decoration: const BoxDecoration(
                      shape: BoxShape.circle,
                      color: AweColors.textPrimary,
                    ),
                    clipBehavior: Clip.antiAlias,
                    child: (user?.photoUrl?.isNotEmpty ?? false)
                        ? CachedNetworkImage(
                            imageUrl: user!.photoUrl!, fit: BoxFit.cover)
                        : Center(
                            child: Text(
                              _initials(firstName),
                              style: GoogleFonts.bigShoulders(
                                fontSize: 28,
                                fontWeight: FontWeight.w900,
                                color: AweColors.background,
                              ),
                            ),
                          ),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Flexible(
                              child: Text(
                                firstName.toUpperCase(),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: GoogleFonts.bigShoulders(
                                  fontSize: 40,
                                  fontWeight: FontWeight.w900,
                                  height: 0.9,
                                  color: AweColors.textPrimary,
                                ),
                              ),
                            ),
                            if (isPremium) ...[
                              const SizedBox(width: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 8, vertical: 3),
                                decoration: BoxDecoration(
                                  color: AweColors.accentGold
                                      .withValues(alpha: 0.15),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Text(
                                  'PRO',
                                  style: GoogleFonts.ibmPlexMono(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w700,
                                    letterSpacing: 0.8,
                                    color: AweColors.accentGold,
                                  ),
                                ),
                              ),
                            ],
                          ],
                        ),
                        if (joinDate.isNotEmpty) ...[
                          const SizedBox(height: 8),
                          Text(
                            'Reading since $joinDate',
                            style: GoogleFonts.sourceSans3(
                              fontSize: 15,
                              color: _muted,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ),

              const SizedBox(height: 36),

              // "What Awe has noticed" — surfaces categoryCounts/
              // emotionCounts/feeling data that's tracked on every keep but
              // was never shown anywhere. Hides itself once there's nothing
              // to say yet (i.e. nothing kept).
              _NoticedSection(
                categoryEntry: _topCategoryEntry,
                emotionEntry: _topEmotionEntry,
                feelingEntry: _topFeelingEntry,
                totalKept: _wonderState.engagedWonderIds.length,
              ),

              // Premium banner
              _PremiumBanner(
                isPremium: isPremium,
                onTap: isPremium
                    ? () => _showSubscriptionSheet(context)
                    : () => Navigator.of(context)
                        .pushNamed('/paywall', arguments: 'profile'),
              ),

              const SizedBox(height: 12),

              _ProfileLinkRow(
                label: 'Settings',
                onTap: () => Navigator.of(context).pushNamed('/settings'),
              ),
              _ProfileLinkRow(
                label: 'Send feedback',
                onTap: _openFeedbackForm,
              ),

              // Clears the shell's nav bar, safe-area inset included.
              SizedBox(height: MediaQuery.paddingOf(context).bottom + 16),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _openFeedbackForm() async {
    final uri = Uri(
      scheme: 'mailto',
      path: 'madebyfeelsgood@gmail.com',
      queryParameters: {'subject': 'Feedback — Awe'},
    );
    try {
      await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (e) {
      debugPrint('[Profile] openFeedbackForm error: $e');
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not open mail app')),
      );
    }
  }
}

// Muted text and hairlines on cream, shared with the Settings screen.
const _muted = Color(0xFF6F6252);
const _rule = Color(0xFFE6DCCB);

/// "What Awe has noticed" — a sentence built from up to three independent
/// clauses (category, editorial mood, self-reported feeling), each
/// degrading on its own rather than as one all-or-nothing block, followed
/// by the literal numbers behind it. Pure local string composition, no AI:
/// the whole space is 6 categories x 6 emotions x 5 feelings, i.e. 17
/// hand-authored fragments (see WonderCategory.pluralLabel and
/// WonderEmotion.middleClause), not a generation problem.
class _NoticedSection extends StatelessWidget {
  const _NoticedSection({
    required this.categoryEntry,
    required this.emotionEntry,
    required this.feelingEntry,
    required this.totalKept,
  });

  final MapEntry<String, int>? categoryEntry;
  final MapEntry<String, int>? emotionEntry;
  final MapEntry<String, int>? feelingEntry;
  final int totalKept;

  static const _feelingClauses = {
    'Small': SentenceFragment('They tend to leave you feeling ', 'small', '.'),
    'Curious':
        SentenceFragment('They tend to leave you feeling ', 'curious', '.'),
    'Unsettled': SentenceFragment(
        'They tend to leave you feeling a little ', 'unsettled', '.'),
    'Homesick':
        SentenceFragment('They tend to leave you feeling ', 'homesick', '.'),
    'Delighted':
        SentenceFragment('They tend to leave you feeling ', 'delighted', '.'),
  };

  @override
  Widget build(BuildContext context) {
    final category = categoryEntry != null
        ? WonderCategory.fromString(categoryEntry!.key)
        : null;
    // Nothing kept yet — nothing to notice.
    if (category == null) return const SizedBox.shrink();
    final emotion = emotionEntry != null
        ? WonderEmotion.fromString(emotionEntry!.key)
        : null;
    final feeling = feelingEntry?.key;
    final feelingClause = feeling != null ? _feelingClauses[feeling] : null;

    // (text, highlighted) pieces of the sentence, in order.
    final pieces = <(String, bool)>[
      ('You keep ', false),
      (category.pluralLabel, true),
      (' more than anything else', false),
      if (emotion != null) ...[
        (', ${emotion.middleClause.prefix}', false),
        (emotion.middleClause.highlight, true),
        if (emotion.middleClause.suffix.isNotEmpty)
          (emotion.middleClause.suffix, false),
      ],
      ('.', false),
      if (feelingClause != null) ...[
        (' ${feelingClause.prefix}', false),
        (feelingClause.highlight, true),
        (feelingClause.suffix, false),
      ],
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'WHAT AWE HAS NOTICED',
          style: GoogleFonts.ibmPlexMono(
            fontSize: 10,
            letterSpacing: 1.8,
            color: _muted,
          ),
        ),
        const SizedBox(height: 14),
        _UnderlinedSentence(
          pieces: pieces,
          style: GoogleFonts.newsreader(
            fontSize: 23,
            height: 1.4,
            fontWeight: FontWeight.w600,
            color: AweColors.textPrimary,
          ),
        ),
        const SizedBox(height: 20),
        const Divider(height: 1, thickness: 1, color: _rule),
        _BreakdownRow(
          label: 'MOST KEPT',
          value: category.label,
          count: '${categoryEntry!.value} of $totalKept',
        ),
        if (emotion != null)
          _BreakdownRow(
            label: 'USUAL MOOD',
            value: emotion.label,
            count: '${emotionEntry!.value} of $totalKept',
          ),
        if (feelingEntry != null)
          _BreakdownRow(
            label: 'YOU SAID',
            value: feeling!,
            count:
                '${feelingEntry!.value} ${feelingEntry!.value == 1 ? 'time' : 'times'}',
          ),
        const SizedBox(height: 28),
      ],
    );
  }
}

/// A sentence whose highlighted pieces get a coral underline set a few
/// pixels below the text. Flutter's own underline hugs the baseline with no
/// way to move it, so the text renders normally and the lines are painted
/// over it from the same layout — which also follows a highlight that wraps
/// onto the next line.
class _UnderlinedSentence extends StatelessWidget {
  const _UnderlinedSentence({required this.pieces, required this.style});

  final List<(String, bool)> pieces;
  final TextStyle style;

  @override
  Widget build(BuildContext context) {
    final effective = DefaultTextStyle.of(context).style.merge(style);
    final span = TextSpan(
      style: effective,
      children: [for (final (text, _) in pieces) TextSpan(text: text)],
    );
    final ranges = <TextRange>[];
    var offset = 0;
    for (final (text, highlighted) in pieces) {
      if (highlighted) {
        ranges.add(TextRange(start: offset, end: offset + text.length));
      }
      offset += text.length;
    }
    final scaler = MediaQuery.textScalerOf(context);
    return LayoutBuilder(
      builder: (context, constraints) => CustomPaint(
        foregroundPainter: _UnderlinePainter(
          span: span,
          ranges: ranges,
          textScaler: scaler,
          maxWidth: constraints.maxWidth,
        ),
        child: Text.rich(span, textScaler: scaler),
      ),
    );
  }
}

class _UnderlinePainter extends CustomPainter {
  _UnderlinePainter({
    required this.span,
    required this.ranges,
    required this.textScaler,
    required this.maxWidth,
  });

  final TextSpan span;
  final List<TextRange> ranges;
  final TextScaler textScaler;
  final double maxWidth;

  static const _gap = 2.0;
  static const _thickness = 2.5;

  @override
  void paint(Canvas canvas, Size size) {
    final tp = TextPainter(
      text: span,
      textDirection: TextDirection.ltr,
      textScaler: textScaler,
    )..layout(maxWidth: maxWidth);
    final paint = Paint()..color = AweColors.coral;
    for (final r in ranges) {
      // Tight boxes end at the font's descent, so the line clears
      // descenders (the g in "forgotten") rather than cutting through them.
      final boxes = tp.getBoxesForSelection(
        TextSelection(baseOffset: r.start, extentOffset: r.end),
        boxHeightStyle: BoxHeightStyle.tight,
      );
      for (final box in boxes) {
        canvas.drawRect(
          Rect.fromLTWH(
              box.left, box.bottom + _gap, box.right - box.left, _thickness),
          paint,
        );
      }
    }
    tp.dispose();
  }

  @override
  bool shouldRepaint(_UnderlinePainter old) =>
      old.span != span ||
      old.ranges != ranges ||
      old.textScaler != textScaler ||
      old.maxWidth != maxWidth;
}

class _BreakdownRow extends StatelessWidget {
  const _BreakdownRow({
    required this.label,
    required this.value,
    required this.count,
  });

  final String label;
  final String value;
  final String count;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 16),
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: _rule)),
      ),
      child: Row(
        children: [
          SizedBox(
            width: 118,
            child: Text(
              label,
              style: GoogleFonts.ibmPlexMono(
                fontSize: 10,
                letterSpacing: 1.6,
                color: _muted,
              ),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: GoogleFonts.newsreader(
                fontSize: 18,
                fontWeight: FontWeight.w600,
                color: AweColors.textPrimary,
              ),
            ),
          ),
          Text(
            count,
            style: GoogleFonts.sourceSans3(fontSize: 14, color: _muted),
          ),
        ],
      ),
    );
  }
}

/// Coral banner: "Try free" to the paywall, or "Manage" once subscribed.
class _PremiumBanner extends StatelessWidget {
  const _PremiumBanner({required this.isPremium, required this.onTap});

  final bool isPremium;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: Container(
        padding: const EdgeInsets.fromLTRB(18, 16, 14, 16),
        decoration: BoxDecoration(
          color: AweColors.coral,
          borderRadius: BorderRadius.circular(18),
        ),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'PREMIUM',
                    style: GoogleFonts.ibmPlexMono(
                      fontSize: 10,
                      fontWeight: FontWeight.w600,
                      letterSpacing: 1.8,
                      color: AweColors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'EVERY STORY EVER TOLD',
                    style: GoogleFonts.bigShoulders(
                      fontSize: 22,
                      fontWeight: FontWeight.w900,
                      height: 1.0,
                      color: AweColors.textPrimary,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
              decoration: BoxDecoration(
                color: AweColors.textPrimary,
                borderRadius: BorderRadius.circular(24),
              ),
              child: Text(
                isPremium ? 'Manage' : 'Try free',
                style: GoogleFonts.sourceSans3(
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                  color: Colors.white,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ProfileLinkRow extends StatelessWidget {
  const _ProfileLinkRow({required this.label, required this.onTap});

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 20),
        decoration: const BoxDecoration(
          border: Border(bottom: BorderSide(color: _rule)),
        ),
        child: Row(
          children: [
            Expanded(
              child: Text(
                label,
                style: GoogleFonts.sourceSans3(
                  fontSize: 17,
                  color: AweColors.textPrimary,
                ),
              ),
            ),
            const Icon(Icons.chevron_right, size: 24, color: _muted),
          ],
        ),
      ),
    );
  }
}

class _SheetRow extends StatelessWidget {
  final String label;
  final String value;

  const _SheetRow({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: GoogleFonts.sourceSans3(
                fontSize: 14.5, color: const Color(0xFF9A8C70)),
          ),
          Text(
            value,
            style: GoogleFonts.sourceSans3(
              fontSize: 14.5,
              fontWeight: FontWeight.w600,
              color: AweColors.textPrimary,
            ),
          ),
        ],
      ),
    );
  }
}
