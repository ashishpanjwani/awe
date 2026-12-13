import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:intl/intl.dart';
import 'package:awe/models/wonder.dart';
import 'package:awe/widgets/story_colors.dart';

/// The masthead that sits directly under a story's photograph: date,
/// title, subtitle, rule, place and coordinates, all on a full-width block
/// of that story's own colour.
///
/// Shared by the daily wonder screen and the reader, which show the same
/// masthead from different plumbing (Bloc vs. local state).
class StoryTitleBlock extends StatefulWidget {
  const StoryTitleBlock({
    super.key,
    required this.wonder,
    required this.colors,
    required this.animate,
  });

  final Wonder wonder;
  final StoryColors colors;

  /// Runs the opening choreography — the block fading up, then the title
  /// rising into it. False when the photo above isn't developing either
  /// (see `StoryDevelopLog`), so a story reopened later the same day shows
  /// its masthead at rest rather than holding a blank second first.
  final bool animate;

  @override
  State<StoryTitleBlock> createState() => _StoryTitleBlockState();
}

class _StoryTitleBlockState extends State<StoryTitleBlock>
    with SingleTickerProviderStateMixin {
  // One controller spans the whole opening; each part takes its slice of
  // it. 0.9s–1.4s for the block, 1.1s–1.8s for the title — the beats the
  // photo's 1.6s develop is choreographed around.
  static const _total = Duration(milliseconds: 1800);
  static const _blockFadeIn = Interval(0.5, 0.7778, curve: Curves.easeOut);
  static const _titleRise = Interval(0.6111, 1.0, curve: Curves.easeOut);
  static const _titleRiseDistance = 26.0;

  late final AnimationController _controller;
  late final Animation<double> _blockOpacity;
  late final Animation<double> _titleProgress;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: _total,
      value: widget.animate ? 0.0 : 1.0,
    );
    _blockOpacity = CurvedAnimation(parent: _controller, curve: _blockFadeIn);
    _titleProgress = CurvedAnimation(parent: _controller, curve: _titleRise);
    if (widget.animate) _controller.forward();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final wonder = widget.wonder;
    final colors = widget.colors;
    final place = wonder.place;

    final dateLine =
        DateFormat('d MMMM yyyy').format(wonder.publishedOn).toUpperCase();
    final placeLine = '${place.name.toUpperCase()} · '
        '${place.region.toUpperCase()}, ${place.country.toUpperCase()}';
    final coordinates =
        '${place.lat.abs().toStringAsFixed(2)}°${place.lat >= 0 ? 'N' : 'S'}, '
        '${place.lon.abs().toStringAsFixed(2)}°${place.lon >= 0 ? 'E' : 'W'}';

    final smallLabel = GoogleFonts.ibmPlexMono(
      fontSize: 10,
      fontWeight: FontWeight.w500,
      letterSpacing: 1.4,
      color: Colors.white,
    );

    return FadeTransition(
      opacity: _blockOpacity,
      child: Container(
        width: double.infinity,
        color: colors.block,
        padding: const EdgeInsets.fromLTRB(22, 24, 22, 26),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(dateLine, style: smallLabel),
            const SizedBox(height: 14),
            // The title arrives last and from below — the one piece of the
            // masthead that moves, so the eye lands on it.
            AnimatedBuilder(
              animation: _titleProgress,
              builder: (context, child) => Opacity(
                opacity: _titleProgress.value,
                child: Transform.translate(
                  offset:
                      Offset(0, _titleRiseDistance * (1 - _titleProgress.value)),
                  child: child,
                ),
              ),
              child: Text(
                wonder.title.toUpperCase(),
                style: GoogleFonts.bigShoulders(
                  fontSize: 54,
                  fontWeight: FontWeight.w900,
                  height: 0.88,
                  color: colors.cream,
                ),
              ),
            ),
            const SizedBox(height: 14),
            Text(
              wonder.subtitle,
              style: GoogleFonts.dmSerifDisplay(
                fontSize: 18,
                fontStyle: FontStyle.italic,
                height: 1.45,
                color: Colors.white,
              ),
            ),
            const SizedBox(height: 18),
            Container(width: 40, height: 2, color: colors.cream),
            const SizedBox(height: 14),
            Text(
              placeLine,
              style: smallLabel.copyWith(letterSpacing: 0.3, height: 1.5),
              maxLines: 2,
            ),
            const SizedBox(height: 3),
            Text(
              coordinates,
              style: smallLabel.copyWith(letterSpacing: 0.3),
            ),
          ],
        ),
      ),
    );
  }
}
