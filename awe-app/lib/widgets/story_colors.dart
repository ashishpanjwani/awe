import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:awe/theme.dart';

/// Today's story colour — the [StoryColors.block] of the wonder on the Awe
/// tab, published by `WonderCubit` once the photo resolves.
///
/// Only the bottom nav's active Awe pill listens to it, so the tab bar
/// carries the same colour as the story sitting above it. Deliberately set
/// from the daily wonder alone: `wonder_reader_screen` leaves it untouched,
/// because opening an older story must not repaint today's tab.
final todayStoryBlock = ValueNotifier<Color?>(null);

/// The one colour family a story gets, computed from its own photograph
/// rather than picked by hand — so each day's page carries that day's
/// picture, and no two stories can be given the same palette by accident.
///
/// Four roles, all on the photo's hue:
///   * [block] — the title block and the Keep button, carrying white text.
///   * [cream] — the title and rules sitting on [block].
///   * [soft] — the very light "did you know" panel.
///   * [deep] — text on [soft].
///
/// [block] is darkened until both white and [cream] clear [minContrast] on
/// it, so the derivation can't produce an unreadable page whatever the
/// photo looks like — see `test/story_colors_test.dart`.
class StoryColors {
  final Color block;
  final Color cream;
  final Color soft;
  final Color deep;

  const StoryColors({
    required this.block,
    required this.cream,
    required this.soft,
    required this.deep,
  });

  /// WCAG AA for normal-size text. Every white or cream label this class
  /// hands out is checked against its own background at this ratio.
  static const minContrast = 4.5;

  /// Used until a photo's colour resolves, and for stories with no photo.
  static final fallback = StoryColors.fromDominant(AweColors.accentSlate);

  factory StoryColors.fromDominant(Color dominant) {
    final hsl = HSLColor.fromColor(dominant);
    final hue = hsl.hue;
    final sat = hsl.saturation;

    // A grey, snowy or washed-out photo has no hue to carry: HSLColor
    // reports hue 0 for anything unsaturated, so a saturation floor would
    // paint the page dark red out of nothing. Those stories stay neutral.
    final neutral = sat < 0.06;
    final blockSat = neutral ? sat : sat.clamp(0.18, 0.55);
    final creamSat = neutral ? sat : sat.clamp(0.08, 0.26);
    final softSat = neutral ? sat : sat.clamp(0.05, 0.16);
    final deepSat = neutral ? sat : sat.clamp(0.12, 0.40);

    final cream = HSLColor.fromAHSL(1, hue, creamSat, 0.90).toColor();

    // Darken the photo's colour until the text on it is legible. Cream is
    // the binding constraint, not white: it is the darker of the two, so
    // whatever clears 4.5:1 for cream clears it for white as well.
    var blockLightness = math.min(hsl.lightness, 0.42);
    Color blockAt(double l) => HSLColor.fromAHSL(1, hue, blockSat, l).toColor();
    var block = blockAt(blockLightness);
    while (blockLightness > 0.06 &&
        (contrast(Colors.white, block) < minContrast ||
            contrast(cream, block) < minContrast)) {
      blockLightness -= 0.01;
      block = blockAt(blockLightness);
    }

    final soft = HSLColor.fromAHSL(1, hue, softSat, 0.94).toColor();
    // Same guard for the "did you know" panel, which is the other place
    // this palette puts text on one of its own colours.
    var deepLightness = 0.25;
    Color deepAt(double l) => HSLColor.fromAHSL(1, hue, deepSat, l).toColor();
    var deep = deepAt(deepLightness);
    while (deepLightness > 0.08 && contrast(deep, soft) < minContrast) {
      deepLightness -= 0.01;
      deep = deepAt(deepLightness);
    }

    return StoryColors(block: block, cream: cream, soft: soft, deep: deep);
  }

  static Future<StoryColors> fromImageUrl(String imageUrl) async {
    if (imageUrl.isEmpty) return fallback;
    final dominant = await dominantColorOf(imageUrl);
    if (dominant == null) return fallback;
    return StoryColors.fromDominant(dominant);
  }

  /// WCAG 2.1 contrast ratio between two opaque colours, 1:1 to 21:1.
  static double contrast(Color a, Color b) {
    final la = a.computeLuminance();
    final lb = b.computeLuminance();
    final lighter = math.max(la, lb);
    final darker = math.min(la, lb);
    return (lighter + 0.05) / (darker + 0.05);
  }
}

/// The dominant colour of a story's photograph.
///
/// Samples a small grid of pixels from the decoded image rather than
/// averaging every one, since a rough reading is all a page colour needs
/// and this stays cheap regardless of image resolution.
Future<Color?> dominantColorOf(String imageUrl) async {
  if (imageUrl.isEmpty) return null;
  try {
    final provider = CachedNetworkImageProvider(imageUrl);
    final stream = provider.resolve(const ImageConfiguration());
    final completer = Completer<ui.Image>();
    late final ImageStreamListener listener;
    listener = ImageStreamListener(
      (info, _) {
        stream.removeListener(listener);
        completer.complete(info.image);
      },
      onError: (error, stack) {
        stream.removeListener(listener);
        completer.completeError(error, stack);
      },
    );
    stream.addListener(listener);
    final image = await completer.future;
    final bytes = await image.toByteData(format: ui.ImageByteFormat.rawRgba);
    if (bytes == null) return null;
    final data = bytes.buffer.asUint8List();

    const gridSize = 24;
    int r = 0, g = 0, b = 0, count = 0;
    for (var gy = 0; gy < gridSize; gy++) {
      final y = ((gy + 0.5) / gridSize * image.height)
          .floor()
          .clamp(0, image.height - 1);
      for (var gx = 0; gx < gridSize; gx++) {
        final x = ((gx + 0.5) / gridSize * image.width)
            .floor()
            .clamp(0, image.width - 1);
        final i = (y * image.width + x) * 4;
        if (i + 3 >= data.length) continue;
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
        count++;
      }
    }
    if (count == 0) return null;
    return Color.fromARGB(
        255, (r / count).round(), (g / count).round(), (b / count).round());
  } catch (_) {
    return null;
  }
}
