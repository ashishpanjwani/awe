import 'package:firebase_analytics/firebase_analytics.dart';
import 'package:flutter/widgets.dart';

/// The one place the app logs Analytics events, so event and parameter
/// names stay consistent. Every call swallows its own errors: analytics
/// must never break a screen.
///
/// Revenue isn't logged here. Firebase records Play purchases on its own
/// (the automatic `in_app_purchase` event), so logging them again would
/// double-count.
class AnalyticsService {
  AnalyticsService._();
  static final AnalyticsService _instance = AnalyticsService._();
  factory AnalyticsService() => _instance;

  final FirebaseAnalytics _analytics = FirebaseAnalytics.instance;

  /// Logs a screen view per named route. Ids are stripped from paths like
  /// `/wonder/read/<id>` so every story counts as one screen, not thousands.
  late final NavigatorObserver observer = FirebaseAnalyticsObserver(
    analytics: _analytics,
    nameExtractor: (settings) => _screenName(settings.name),
  );

  static String? _screenName(String? route) {
    if (route == null) return null;
    for (final prefix in const [
      '/wonder/read/',
      '/wonder/daily/',
      '/collections/',
    ]) {
      if (route.startsWith(prefix)) {
        return prefix.substring(0, prefix.length - 1);
      }
    }
    return route;
  }

  Future<void> _log(String name, [Map<String, Object>? params]) async {
    try {
      await _analytics.logEvent(name: name, parameters: params);
    } catch (e) {
      debugPrint('[Analytics] $name failed: $e');
    }
  }

  Future<void> setUser(String? uid) async {
    try {
      await _analytics.setUserId(id: uid);
    } catch (e) {
      debugPrint('[Analytics] setUser failed: $e');
    }
  }

  /// Lets every report split free readers from paying ones.
  Future<void> setPremium(bool isPremium) async {
    try {
      await _analytics.setUserProperty(
          name: 'is_premium', value: isPremium.toString());
    } catch (e) {
      debugPrint('[Analytics] setPremium failed: $e');
    }
  }

  /// A tab in the bottom nav. Tabs aren't routes, so the observer misses them.
  Future<void> logTab(String tab) async {
    try {
      await _analytics.logScreenView(screenName: 'tab_$tab');
    } catch (e) {
      debugPrint('[Analytics] logTab failed: $e');
    }
  }

  /// [source]: `today` (the Awe tab), `daily` (a past daily wonder) or
  /// `wonders` (a collection story).
  Future<void> wonderOpened(String wonderId, {required String source}) =>
      _log('wonder_opened', {'wonder_id': wonderId, 'source': source});

  /// A Premium story opened as a teaser by a free reader. [source] as for
  /// [wonderOpened].
  Future<void> teaserViewed(String wonderId, {required String source}) =>
      _log('teaser_viewed', {'wonder_id': wonderId, 'source': source});

  /// The free reader tapped through from a teaser to the paywall.
  Future<void> teaserUnlockClick(String wonderId, {required String source}) =>
      _log('teaser_unlock_click', {'wonder_id': wonderId, 'source': source});

  /// The reader reached the actions under the story.
  Future<void> storyFinished(String wonderId) =>
      _log('story_finished', {'wonder_id': wonderId});

  Future<void> wonderKept(String wonderId,
          {String? feeling, bool hasNote = false}) =>
      _log('wonder_kept', {
        'wonder_id': wonderId,
        if (feeling != null) 'feeling': feeling,
        'has_note': hasNote.toString(),
      });

  Future<void> wonderShared(String wonderId) => _log('share', {
        'content_type': 'wonder',
        'item_id': wonderId,
        'method': 'system_sheet',
      });

  /// [launch]: true when the tap started the app, false when it was already
  /// running.
  Future<void> notificationOpened({required bool launch}) =>
      _log('notification_opened', {'launch': launch.toString()});

  Future<void> notificationsToggled(bool enabled) =>
      _log('notifications_toggled', {'enabled': enabled.toString()});

  /// [kind]: "small" (2×2) or "wide" (4×2), from Settings.
  Future<void> widgetAddTapped(String kind) =>
      _log('widget_add_tapped', {'kind': kind});

  /// [from]: which screen sent the reader to the paywall.
  Future<void> paywallViewed(String from) =>
      _log('paywall_viewed', {'from': from});

  Future<void> checkoutStarted(String plan) =>
      _log('checkout_started', {'plan': plan});

  Future<void> subscriptionStarted(String plan, {required bool trial}) =>
      _log('subscription_started', {'plan': plan, 'trial': trial.toString()});
}

/// Logs [onSeen] once, the first time this widget is built. Placed under a
/// story's last paragraph, a lazily built sliver list builds it only as the
/// reader scrolls near it.
class LogWhenSeen extends StatefulWidget {
  const LogWhenSeen({super.key, required this.onSeen, required this.child});

  final VoidCallback onSeen;
  final Widget child;

  @override
  State<LogWhenSeen> createState() => _LogWhenSeenState();
}

class _LogWhenSeenState extends State<LogWhenSeen> {
  @override
  void initState() {
    super.initState();
    widget.onSeen();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
