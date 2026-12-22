import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:awe/models/wonder.dart';
import 'package:awe/widgets/story_colors.dart';

/// Hands today's story to the home screen widget, with the colours the app
/// worked out from its photo, so the widget matches the story screen exactly
/// and updates the moment the app has the day's story.
///
/// The widget also fetches the day on its own (see AWE_WIDGETS_PLAN.md);
/// this is what keeps its colours exact and its story current whenever the
/// app is opened. Android only for now. Like analytics, it swallows its own
/// errors: the widget must never break a screen.
class HomeWidgetService {
  HomeWidgetService._();
  static final HomeWidgetService _instance = HomeWidgetService._();
  factory HomeWidgetService() => _instance;

  static const _channel = MethodChannel('awe/home_widget');

  /// Whether this device has the home screen widgets at all.
  bool get isSupported => !kIsWeb && Platform.isAndroid;

  Future<void> updateToday(Wonder wonder, StoryColors colors) async {
    if (kIsWeb || !Platform.isAndroid) return;
    try {
      await _channel.invokeMethod<void>('updateToday', {
        'dateKey': wonder.id,
        'title': wonder.title,
        'placeName': wonder.place.name,
        'country': wonder.place.country,
        'lat': wonder.place.lat,
        'lon': wonder.place.lon,
        'imageUrl': wonder.imageUrl,
        'block': colors.block.toARGB32(),
        'cream': colors.cream.toARGB32(),
      });
    } catch (e) {
      debugPrint('[HomeWidgetService] $e');
    }
  }

  /// Both widgets as they'd look today, for Settings' "Home screen" card.
  /// Null when it can't be read.
  Future<HomeWidgetState?> state() async {
    if (!isSupported) return null;
    try {
      final map =
          await _channel.invokeMapMethod<String, Object?>('widgetState');
      return map == null ? null : HomeWidgetState._fromMap(map);
    } catch (e) {
      debugPrint('[HomeWidgetService] $e');
      return null;
    }
  }

  /// Opens the system's "Add to home screen" dialog for [kind]. False when
  /// the launcher doesn't take requests from apps.
  Future<bool> requestAdd(HomeWidgetKind kind) async {
    if (!isSupported) return false;
    try {
      return await _channel
              .invokeMethod<bool>('requestAdd', {'kind': kind.name}) ??
          false;
    } catch (e) {
      debugPrint('[HomeWidgetService] $e');
      return false;
    }
  }
}

/// Every home screen widget: two styles, each small (2×2) and wide (4×2).
/// The names match TodayWidgetSettings on Android.
enum HomeWidgetKind {
  small(HomeWidgetStyle.today),
  wide(HomeWidgetStyle.today),
  guessSmall(HomeWidgetStyle.guess),
  guessWide(HomeWidgetStyle.guess);

  const HomeWidgetKind(this.style);
  final HomeWidgetStyle style;

  bool get isWide => this == wide || this == guessWide;

  /// The widget's shape as drawn: width over height of the design's
  /// artboards, the same for both styles (170 × 170 and 364 × 170), as on
  /// a home screen, where both styles fill the same cells.
  double get aspect => isWide ? 364 / 170 : 1;
}

/// Today's wonder (the Masthead) and Where in the world? (Guess first).
enum HomeWidgetStyle {
  today("Today’s wonder", 'The story, in its own colour'),
  guess('Where in the world?', 'Guess the place, then tap');

  const HomeWidgetStyle(this.label, this.line);
  final String label;
  final String line;

  List<HomeWidgetKind> get kinds =>
      HomeWidgetKind.values.where((k) => k.style == this).toList();
}

class HomeWidgetState {
  /// PNGs drawn by the widgets' own renderers from today's story (or the
  /// bundled samples until today's photo is on the device).
  final Map<HomeWidgetKind, Uint8List> images;
  final Map<HomeWidgetKind, int> placed;

  /// Whether the launcher shows the "Add to home screen" dialog for apps.
  final bool canAdd;

  const HomeWidgetState({
    required this.images,
    required this.placed,
    required this.canAdd,
  });

  factory HomeWidgetState._fromMap(Map<String, Object?> map) {
    final images = (map['images'] as Map?) ?? const {};
    final placed = (map['placed'] as Map?) ?? const {};
    return HomeWidgetState(
      images: {
        for (final kind in HomeWidgetKind.values)
          if (images[kind.name] is Uint8List)
            kind: images[kind.name] as Uint8List,
      },
      placed: {
        for (final kind in HomeWidgetKind.values)
          kind: placed[kind.name] as int? ?? 0,
      },
      canAdd: map['canAdd'] as bool? ?? false,
    );
  }

  int get totalPlaced => placed.values.fold(0, (a, b) => a + b);
}
