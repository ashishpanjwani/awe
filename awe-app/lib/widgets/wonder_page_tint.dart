import 'package:flutter/painting.dart';
import 'package:awe/theme.dart';
import 'package:awe/widgets/story_colors.dart';

/// The page colour for a wonder's story, derived from that day's photo so
/// the reading screen shifts with the image instead of following a fixed
/// category colour system.
///
/// Carries that story's [StoryColors] too — the same photo reading drives
/// both, so resolving them together means one image decode per story.
class WonderPageTint {
  /// The parchment behind the story, carrying a whisper of the photo.
  final Color background;

  final StoryColors story;

  const WonderPageTint({required this.background, required this.story});

  static final fallback = WonderPageTint(
    background: AweColors.background,
    story: StoryColors.fallback,
  );

  static Future<WonderPageTint> fromImageUrl(String imageUrl) async {
    if (imageUrl.isEmpty) return fallback;
    final avg = await dominantColorOf(imageUrl);
    if (avg == null) return fallback;

    return WonderPageTint(
      background: Color.alphaBlend(
        avg.withValues(alpha: 0.12),
        AweColors.background,
      ),
      story: StoryColors.fromDominant(avg),
    );
  }
}
