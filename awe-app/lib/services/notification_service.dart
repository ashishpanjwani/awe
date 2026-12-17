import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_timezone/flutter_timezone.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:timezone/data/latest_all.dart' as tz;
import 'package:timezone/timezone.dart' as tz;
import 'package:awe/models/wonder.dart';
import 'package:awe/services/analytics_service.dart';
import 'package:awe/services/wonder_service.dart';

class NotificationService {
  NotificationService._();
  static final NotificationService _instance = NotificationService._();
  factory NotificationService() => _instance;

  final FlutterLocalNotificationsPlugin _plugin =
      FlutterLocalNotificationsPlugin();

  static const _notifId = 0;

  /// Mornings booked ahead, one by one. The plugin's own daily repeat
  /// can't wait for a start date on Android (it fires at the next 08:00),
  /// so the days are single notifications instead, rebooked on every open.
  /// iOS keeps at most 64 pending, which this stays under.
  static const _daysAhead = 60;
  static const _genericTitle = 'Your daily wonder awaits ✨';
  static const _genericBody = 'Tap to discover something extraordinary today';
  static const _enabledKey = 'notifications_enabled';

  static NotificationDetails _details(String body) => NotificationDetails(
        android: AndroidNotificationDetails(
          'daily_wonder',
          'Daily Wonder',
          channelDescription: 'Your daily reminder to discover a new wonder',
          importance: Importance.high,
          priority: Priority.high,
          icon: 'ic_notification',
          largeIcon: DrawableResourceAndroidBitmap('awe_mascot'),
          // A wonder's subtitle is a full sentence; let it unfold rather
          // than cut off at one line.
          styleInformation: BigTextStyleInformation(body),
        ),
        iOS: const DarwinNotificationDetails(),
      );

  Future<void> initialize() async {
    try {
      tz.initializeTimeZones();
      final tzInfo = await FlutterTimezone.getLocalTimezone();
      tz.setLocalLocation(tz.getLocation(tzInfo.identifier));

      const android = AndroidInitializationSettings('@mipmap/ic_launcher');
      const ios = DarwinInitializationSettings(
        requestAlertPermission: false,
        requestBadgePermission: false,
        requestSoundPermission: false,
      );
      await _plugin.initialize(
        const InitializationSettings(android: android, iOS: ios),
        onDidReceiveNotificationResponse: (details) {
          debugPrint(
              '[NotificationService] Notification received/tapped: ${details.payload}');
          AnalyticsService().notificationOpened(launch: false);
        },
      );

      // A tap on a notification while the app was closed starts the app
      // without calling the handler above.
      final launch = await _plugin.getNotificationAppLaunchDetails();
      if (launch?.didNotificationLaunchApp ?? false) {
        AnalyticsService().notificationOpened(launch: true);
      }

      // Not awaited: booking the mornings reads Firestore, and app start
      // shouldn't wait on the network for it.
      if (await isEnabled()) {
        _scheduleMornings().catchError(
            (e) => debugPrint('[NotificationService] schedule error: $e'));
      }
    } catch (e) {
      debugPrint('[NotificationService] initialize error: $e');
    }
  }

  Future<bool> requestPermission() async {
    try {
      final ios = _plugin.resolvePlatformSpecificImplementation<
          IOSFlutterLocalNotificationsPlugin>();
      if (ios != null) {
        return await ios.requestPermissions(
                alert: true, badge: true, sound: true) ??
            false;
      }

      final android = _plugin.resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin>();
      if (android != null) {
        return await android.requestNotificationsPermission() ?? false;
      }

      return true;
    } catch (e) {
      debugPrint('[NotificationService] requestPermission error: $e');
      return false;
    }
  }

  Future<void> scheduleDaily() async {
    try {
      await _scheduleMornings();
    } catch (e) {
      debugPrint('[NotificationService] scheduleDaily error: $e');
    }
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_enabledKey, true);
  }

  Future<void> cancel() async {
    try {
      await _plugin.cancelAll();
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_enabledKey, false);
    } catch (e) {
      debugPrint('[NotificationService] cancel error: $e');
    }
  }

  Future<bool> isEnabled() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getBool(_enabledKey) ?? false;
  }

  Future<void> showNow() async {
    try {
      await _plugin.show(
        _notifId,
        _genericTitle,
        _genericBody,
        _details(_genericBody),
      );
    } catch (e) {
      debugPrint('[NotificationService] showNow error: $e');
    }
  }

  /// Books 08:00 each day for the next [_daysAhead] days, each titled with
  /// that day's wonder when it's already published, generic otherwise.
  Future<void> _scheduleMornings() async {
    Map<String, Wonder> wonders = const {};
    try {
      wonders = await WonderService().getUpcomingWonders(_daysAhead + 1);
    } catch (e) {
      debugPrint('[NotificationService] upcoming wonders unavailable: $e');
    }

    await _plugin.cancelAll();
    final now = tz.TZDateTime.now(tz.local);
    final start = now.hour < 8 ? 0 : 1;
    // Built from the calendar date, not by adding 24h, so a clock change
    // doesn't move a reminder to 07:00 or 09:00.
    tz.TZDateTime morning(int offset) =>
        tz.TZDateTime(tz.local, now.year, now.month, now.day + offset, 8);

    for (var i = start; i < start + _daysAhead; i++) {
      final at = morning(i);
      final wonder = wonders[WonderService.dayKey(at)];
      final body = wonder?.subtitle ?? _genericBody;
      await _plugin.zonedSchedule(
        i + 1,
        wonder?.title ?? _genericTitle,
        body,
        at,
        _details(body),
        payload: WonderService.dayKey(at),
        androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
        uiLocalNotificationDateInterpretation:
            UILocalNotificationDateInterpretation.absoluteTime,
      );
    }
  }
}
