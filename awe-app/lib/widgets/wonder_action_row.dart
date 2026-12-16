import 'package:flutter/material.dart';
import 'package:flutter_cache_manager/flutter_cache_manager.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:share_plus/share_plus.dart';
import 'package:awe/models/wonder.dart';
import 'package:awe/services/analytics_service.dart';
import 'package:awe/theme.dart';

// AweColors.textSecondary (#8C8576) measures 3.26:1 on AweColors.background —
// below the 4.5:1 text-contrast floor — so every small label in this feature
// uses this darker tan instead. Scoped here rather than changed in theme.dart
// since textSecondary is used all over the app; darkening it globally would
// be a much bigger, unrequested visual change.
const _mutedLabel = Color(0xFF77694F);

/// The kept/send action row shown under a wonder's story: the "Keep this
/// one" card (once kept with a feeling or note), the Keep/Send to someone
/// pair, and the "N people have kept this" line.
///
/// Deliberately dumb about the keep flow itself: it doesn't open the keep
/// sheet — that differs between the Bloc-driven daily wonder screen and
/// wonder_reader_screen's local state — callers own [onKeepTap] and run
/// whatever's right for their screen.
class WonderActionRow extends StatelessWidget {
  const WonderActionRow({
    super.key,
    required this.wonder,
    required this.isKept,
    required this.onKeepTap,
    required this.globalLikeCount,
    this.keepColor,
    this.feeling,
    this.note,
  });

  final Wonder wonder;

  /// The story's own block colour for the Keep button, so it belongs to the
  /// page it sits on. Falls back to the app's primary when a caller has no
  /// story colour to hand.
  final Color? keepColor;

  final bool isKept;
  final VoidCallback onKeepTap;
  final int globalLikeCount;
  final String? feeling;
  final String? note;

  Future<void> _share() async {
    AnalyticsService().wonderShared(wonder.id);
    SharePlus.instance.share(
      ShareParams(
        title: wonder.title,
        text:
            '${wonder.title}\n\n"${wonder.subtitle}"\n\n— Discovered on Awe\nhttps://play.google.com/store/apps/details?id=com.feelsgood.awe',
        files: [if (await _photo() case final photo?) photo],
      ),
    );
  }

  /// The story's photo, for the share sheet. The reader already loaded it
  /// through CachedNetworkImage, which uses the same cache and key, so this is
  /// normally a disk read. Null when there's no photo or it can't be had; the
  /// share then goes out as text alone.
  Future<XFile?> _photo() async {
    if (wonder.imageUrl.isEmpty) return null;
    try {
      final file = await DefaultCacheManager().getSingleFile(wonder.imageUrl);
      final path = file.path.toLowerCase();
      final (ext, mime) = path.endsWith('.png')
          ? ('png', 'image/png')
          : path.endsWith('.webp')
              ? ('webp', 'image/webp')
              : ('jpg', 'image/jpeg');
      return XFile(file.path, mimeType: mime, name: 'awe-${wonder.id}.$ext');
    } catch (e) {
      debugPrint('[Share] photo unavailable: $e');
      return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    final hasDetails =
        feeling != null || (note != null && note!.trim().isNotEmpty);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (hasDetails) ...[
          _KeptCard(feeling: feeling, note: note),
          const SizedBox(height: 14),
        ],
        Row(
          children: [
            Expanded(
                child: _KeepPill(
                    isKept: isKept, onTap: onKeepTap, color: keepColor)),
            const SizedBox(width: 10),
            Expanded(child: _SendPill(onTap: _share)),
          ],
        ),
        const SizedBox(height: 14),
        _CountLine(isKept: isKept, count: globalLikeCount),
      ],
    );
  }
}

class _KeepPill extends StatefulWidget {
  const _KeepPill({required this.isKept, required this.onTap, this.color});

  final bool isKept;
  final VoidCallback onTap;
  final Color? color;

  @override
  State<_KeepPill> createState() => _KeepPillState();
}

class _KeepPillState extends State<_KeepPill>
    with SingleTickerProviderStateMixin {
  // Built eagerly in initState, not as `late final` field initializers:
  // those are only evaluated on first *read*, and build() only ever reads
  // _scale on the "kept" branch. A wonder that's never kept while this pill
  // is on screen would then leave _controller uninitialized right up until
  // dispose() made its first read — constructing a fresh AnimationController
  // (which needs a live ancestor for its ticker) at the exact moment the
  // widget is being torn down, which crashes with "Looking up a deactivated
  // widget's ancestor is unsafe."
  late final AnimationController _controller;
  late final Animation<double> _scale;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 400),
    );
    _scale = TweenSequence<double>([
      TweenSequenceItem(tween: Tween(begin: 1.0, end: 1.3), weight: 50),
      TweenSequenceItem(tween: Tween(begin: 1.3, end: 1.0), weight: 50),
    ]).animate(CurvedAnimation(parent: _controller, curve: Curves.easeInOut));
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _handleTap() {
    // Only the already-kept badge has the dot to bounce.
    if (widget.isKept) _controller.forward(from: 0);
    widget.onTap();
  }

  @override
  Widget build(BuildContext context) {
    final kept = widget.isKept;
    return GestureDetector(
      onTap: _handleTap,
      child: Container(
        height: 54,
        decoration: BoxDecoration(
          color: kept
              ? AweColors.emotionSacred.withValues(alpha: 0.2)
              : (widget.color ?? AweColors.buttonPrimary),
          borderRadius: BorderRadius.circular(27),
          border:
              kept ? Border.all(color: AweColors.emotionSacred, width: 1) : null,
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (kept) ...[
              AnimatedBuilder(
                animation: _scale,
                builder: (_, child) =>
                    Transform.scale(scale: _scale.value, child: child),
                child: Container(
                  width: 9,
                  height: 9,
                  decoration: const BoxDecoration(
                    color: Color(0xFFD4A853),
                    shape: BoxShape.circle,
                  ),
                ),
              ),
              const SizedBox(width: 9),
            ],
            Text(
              kept ? 'Kept' : 'Keep',
              style: GoogleFonts.sourceSans3(
                fontSize: 15,
                fontWeight: FontWeight.w600,
                color: kept ? const Color(0xFF5B4718) : Colors.white,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _SendPill extends StatelessWidget {
  const _SendPill({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        height: 54,
        decoration: BoxDecoration(
          color: AweColors.cardSurface,
          borderRadius: BorderRadius.circular(27),
          border: Border.all(color: AweColors.divider),
        ),
        child: Center(
          child: Text(
            'Send to someone',
            style: GoogleFonts.sourceSans3(
              fontSize: 15,
              fontWeight: FontWeight.w600,
              color: AweColors.textPrimary,
            ),
          ),
        ),
      ),
    );
  }
}

class _CountLine extends StatelessWidget {
  const _CountLine({required this.isKept, required this.count});

  final bool isKept;
  final int count;

  /// Everyone gets the same wonder each day, so this isn't a popularity
  /// score — it's how many people elsewhere read this exact story. The
  /// sentence form carries that; a bare "N likes" wouldn't.
  String? get _text {
    if (count <= 0) return null;
    if (isKept) {
      // `count` already includes the current user's own keep (the same
      // Firestore counter both increment), so "others" is count - 1, not
      // count — otherwise this would both double-count the reader and,
      // for count == 1, read as the grammatically broken "You and 1 others".
      final others = count - 1;
      if (others <= 0) return 'You’ve kept this';
      if (others == 1) return 'You and 1 other have kept this';
      return 'You and $others others have kept this';
    }
    if (count == 1) return '1 person has kept this';
    return '$count people have kept this';
  }

  @override
  Widget build(BuildContext context) {
    final text = _text;
    if (text == null) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(left: 4),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.bookmark, size: 11, color: Color(0xFFC89A3C)),
          const SizedBox(width: 9),
          Text(
            text,
            style: GoogleFonts.sourceSans3(fontSize: 14, color: _mutedLabel),
          ),
        ],
      ),
    );
  }
}

class _KeptCard extends StatelessWidget {
  const _KeptCard({this.feeling, this.note});

  final String? feeling;
  final String? note;

  @override
  Widget build(BuildContext context) {
    final trimmedNote = note?.trim();
    final hasNote = trimmedNote != null && trimmedNote.isNotEmpty;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AweColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (feeling != null)
            Text(
              'FELT: ${feeling!.toUpperCase()}',
              style: GoogleFonts.ibmPlexMono(
                fontSize: 10,
                letterSpacing: 1.8,
                color: _mutedLabel,
              ),
            ),
          if (hasNote) ...[
            if (feeling != null) const SizedBox(height: 8),
            Text(
              '“$trimmedNote”',
              style: GoogleFonts.dmSerifDisplay(
                fontSize: 19,
                fontStyle: FontStyle.italic,
                height: 1.5,
                color: AweColors.textPrimary,
              ),
            ),
          ],
        ],
      ),
    );
  }
}
