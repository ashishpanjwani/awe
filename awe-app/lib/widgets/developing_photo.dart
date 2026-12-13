import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Remembers which stories have already played their opening animation
/// today, so a photo develops on the first open of that story each day and
/// not every time it is opened.
///
/// Two keys, not one per story: the list is wiped whenever the day rolls
/// over, which keeps stored state proportional to "stories read today"
/// rather than growing forever.
class StoryDevelopLog {
  static const _dayPrefKey = 'story_develop_day';
  static const _idsPrefKey = 'story_develop_ids';

  /// Whether [storyId]'s photo should develop now: true the first time it
  /// is asked on a given day, false every time after. The claim is
  /// recorded as it is handed out, so callers get exactly one yes per
  /// story per day.
  ///
  /// Resolve this before the story renders — passing the answer into
  /// [DevelopingPhoto] rather than letting the widget look it up — so the
  /// photo never flashes through the wrong state for a frame.
  static Future<bool> claimDevelop(String storyId) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final today = DateTime.now().toIso8601String().substring(0, 10);
      var developedToday = prefs.getStringList(_idsPrefKey) ?? const <String>[];
      if (prefs.getString(_dayPrefKey) != today) {
        developedToday = const [];
        await prefs.setString(_dayPrefKey, today);
      }
      if (developedToday.contains(storyId)) return false;
      await prefs.setStringList(_idsPrefKey, [...developedToday, storyId]);
      return true;
    } catch (_) {
      // Storage unavailable: show the animation rather than silently
      // losing the opening on every story.
      return true;
    }
  }
}

/// A story's hero photograph, revealed the way a print comes up in a
/// darkroom tray — blurred, dark and colourless at first, resolving to
/// sharp, bright and full-colour over 1.6s.
///
/// [develop] false renders the finished photo immediately, with no filters
/// in the tree at all; ask [StoryDevelopLog.claimDevelop] for it.
class DevelopingPhoto extends StatefulWidget {
  const DevelopingPhoto({
    super.key,
    required this.child,
    required this.develop,
  });

  final Widget child;
  final bool develop;

  @override
  State<DevelopingPhoto> createState() => _DevelopingPhotoState();
}

class _DevelopingPhotoState extends State<DevelopingPhoto>
    with SingleTickerProviderStateMixin {
  static const _duration = Duration(milliseconds: 1600);
  static const _curve = Cubic(0.2, 0.7, 0.2, 1);
  static const _startSigma = 16.0;
  static const _startBrightness = 0.2;
  static const _startScale = 1.07;

  // Rec. 709 luminance weights — the greyscale the photo starts in.
  static const _lumR = 0.2126;
  static const _lumG = 0.7152;
  static const _lumB = 0.0722;

  static const _identityMatrix = <double>[
    1, 0, 0, 0, 0, //
    0, 1, 0, 0, 0, //
    0, 0, 1, 0, 0, //
    0, 0, 0, 1, 0, //
  ];

  // Greyscale, scaled down to the opening brightness.
  static const _startMatrix = <double>[
    _lumR * _startBrightness, _lumG * _startBrightness,
    _lumB * _startBrightness, 0, 0, //
    _lumR * _startBrightness, _lumG * _startBrightness,
    _lumB * _startBrightness, 0, 0, //
    _lumR * _startBrightness, _lumG * _startBrightness,
    _lumB * _startBrightness, 0, 0, //
    0, 0, 0, 1, 0, //
  ];

  late final AnimationController _controller;
  late final Animation<double> _progress;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: _duration,
      // A story that has already developed today starts finished, so
      // reopening it shows the photo as it was left.
      value: widget.develop ? 0.0 : 1.0,
    );
    _progress = CurvedAnimation(parent: _controller, curve: _curve);
    if (widget.develop) _controller.forward();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  /// Colour and light come up together: the greyscale-and-dark matrix
  /// lerped toward the identity.
  static List<double> _matrixAt(double t) => [
        for (var i = 0; i < _identityMatrix.length; i++)
          _startMatrix[i] + (_identityMatrix[i] - _startMatrix[i]) * t,
      ];

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _progress,
      child: widget.child,
      builder: (context, child) {
        final t = _progress.value;
        if (t >= 1.0) return child!;

        Widget photo = ColorFiltered(
          colorFilter: ColorFilter.matrix(_matrixAt(t)),
          child: child,
        );
        final sigma = _startSigma * (1 - t);
        if (sigma > 0.05) {
          photo = ImageFiltered(
            // Clamped rather than decal: a blur that sampled transparent
            // black past the photo's edges would ring the hero in a soft
            // halo for the first second.
            imageFilter: ui.ImageFilter.blur(
              sigmaX: sigma,
              sigmaY: sigma,
              tileMode: TileMode.clamp,
            ),
            child: photo,
          );
        }
        return ClipRect(
          child: Transform.scale(
            scale: 1 + (_startScale - 1) * (1 - t),
            child: photo,
          ),
        );
      },
    );
  }
}
