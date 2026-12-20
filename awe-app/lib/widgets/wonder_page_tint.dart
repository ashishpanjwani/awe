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

  static final _cache = <String, Future<WonderPageTint>>{};

  /// Remembered per URL: a collection's cover is read once by its card on
  /// Unearth and again by its page, and the answer can't change. A photo
  /// that failed to load isn't remembered, so the next look tries again.
  static Future<WonderPageTint> fromImageUrl(String imageUrl) {
    final hit = _cache[imageUrl];
    if (hit != null) return hit;
    final read = _read(imageUrl);
    _cache[imageUrl] = read;
    read.then((tint) {
      if (identical(tint, fallback)) _cache.remove(imageUrl);
    });
    return read;
  }

  static Future<WonderPageTint> _read(String imageUrl) async {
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
