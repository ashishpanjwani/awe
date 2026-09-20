import 'dart:async';
import 'dart:ui' as ui;

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/painting.dart';
import 'package:awe/theme.dart';

/// A soft accent + background colour pair derived from a wonder's photo,
/// so the reading screen shifts with each day's image instead of
/// following a fixed category colour system.
class WonderPageTint {
  final Color background;
  final Color accent;
  final Color title;
  final Color subtitle;

  const WonderPageTint(
      {required this.background,
      required this.accent,
      required this.title,
      required this.subtitle});

  static const fallback = WonderPageTint(
    background: AweColors.background,
    accent: AweColors.accentGold,
    title: AweColors.accentSlate,
    subtitle: AweColors.textSecondary,
  );

  static Future<WonderPageTint> fromImageUrl(String imageUrl) async {
    if (imageUrl.isEmpty) return fallback;
    final avg = await _averageColor(imageUrl);
    if (avg == null) return fallback;

    final hsl = HSLColor.fromColor(avg);
    final accent = hsl
        .withSaturation(hsl.saturation.clamp(0.12, 0.32))
        .withLightness(hsl.lightness.clamp(0.32, 0.46))
        .toColor();
    // Same hue, pushed dark for the headline and light-grey for the
    // subtitle — so both read as "near-black"/"soft grey" like before,
    // just carrying a whisper of the photo's colour rather than a
    // fixed slate/grey on every wonder.
    final title = hsl
        .withSaturation(hsl.saturation.clamp(0.15, 0.4))
        .withLightness(hsl.lightness.clamp(0.16, 0.24))
        .toColor();
    final subtitle = hsl
        .withSaturation(hsl.saturation.clamp(0.08, 0.22))
        .withLightness(hsl.lightness.clamp(0.46, 0.58))
        .toColor();
    final background = Color.alphaBlend(
      avg.withValues(alpha: 0.12),
      AweColors.background,
    );
    return WonderPageTint(
        background: background, accent: accent, title: title, subtitle: subtitle);
  }

  // Samples a small grid of pixels from the decoded image rather than
  // averaging every pixel, since a rough average is all a subtle page
  // tint needs and this keeps it cheap regardless of image resolution.
  static Future<Color?> _averageColor(String imageUrl) async {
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
      final bytes =
          await image.toByteData(format: ui.ImageByteFormat.rawRgba);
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
}
