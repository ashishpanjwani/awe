import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_crashlytics/firebase_crashlytics.dart';
import 'package:awe/firebase_options.dart';
import 'package:awe/theme.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:awe/bloc/auth_cubit.dart';
import 'package:awe/widgets/app_viewport.dart';
import 'package:awe/screens/splash_screen.dart';
import 'package:awe/widgets/bottom_nav_shell.dart';
import 'package:awe/screens/welcome_screen.dart';
import 'package:awe/screens/onboarding_screen.dart';
import 'package:awe/screens/itinerary_builder_screen.dart';
import 'package:awe/screens/loading_screen.dart';
import 'package:awe/screens/itinerary_result_screen.dart';
import 'package:awe/screens/quest_screen.dart';
import 'package:awe/screens/profile_screen.dart';
import 'package:awe/screens/saved_itineraries_screen.dart';
import 'package:awe/screens/privacy_policy_screen.dart';
import 'package:awe/screens/terms_and_conditions_screen.dart';
import 'package:awe/screens/settings_screen.dart';
import 'package:awe/screens/wonder_archive_screen.dart';
import 'package:awe/screens/paywall_screen.dart';
import 'package:awe/services/premium_service.dart';
import 'package:awe/screens/past_wonders_screen.dart';
import 'package:awe/screens/collection_detail_screen.dart';
import 'package:awe/screens/wonder_reader_screen.dart';
import 'package:awe/screens/journey_list_screen.dart';
import 'package:awe/screens/journey_detail_screen.dart';
import 'package:awe/services/analytics_service.dart';
import 'package:awe/services/auth_service.dart';
import 'package:awe/services/notification_service.dart';
import 'package:firebase_auth/firebase_auth.dart' as firebase_auth;
import 'dart:async';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:flutter_dotenv/flutter_dotenv.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  print('[Main] Widgets binding initialized');
  await dotenv.load(fileName: '.env');
  print('[Main] Dotenv loaded');
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
  print('[Main] Firebase initialized');
  _initCrashReporting();
  // Every event and crash carries the signed-in uid, so one reader's
  // journey can be followed across sessions.
  firebase_auth.FirebaseAuth.instance.authStateChanges().listen((user) {
    AnalyticsService().setUser(user?.uid);
    if (!kIsWeb) FirebaseCrashlytics.instance.setUserIdentifier(user?.uid ?? '');
  });
  await PremiumService().initialize();
  print('[Main] PremiumService initialized');
  await NotificationService().initialize();
  print('[Main] NotificationService initialized');

  runApp(const FlowApp());
  print('[Main] runApp called');
}

/// Sends uncaught Flutter and platform errors to Crashlytics. Crashlytics
/// has no web SDK, and debug builds stay out of the reports.
void _initCrashReporting() {
  if (kIsWeb) return;
  final crashlytics = FirebaseCrashlytics.instance;
  crashlytics.setCrashlyticsCollectionEnabled(!kDebugMode);
  FlutterError.onError = crashlytics.recordFlutterFatalError;
  PlatformDispatcher.instance.onError = (error, stack) {
    crashlytics.recordError(error, stack, fatal: true);
    return true;
  };
}

class FlowApp extends StatelessWidget {
  const FlowApp({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => AuthCubit(),
      child: MaterialApp(
        title: 'Awe – Let the world surprise you',
        debugShowCheckedModeBanner: false,
        theme: aweTheme,
        themeMode: ThemeMode.light,
        // Wrap every screen in a centered, mobile-width viewport for desktop/tablet
        builder: (context, child) => AppViewport(child: child),
        // Lets BottomNavShell see routes pushed above it, so the Atlas
        // ambience stops when a story covers the tabs.
        navigatorObservers: [aweRouteObserver, AnalyticsService().observer],
        // Use named routes so Flutter Web updates the URL and browser history.
        routes: _requireSignIn({
          // Keep URL root ('/') as the Home entry. RootDecider chooses Home or Welcome without redirects.
          '/': (context) => const _RootDecider(),
          '/welcome': (context) => const WelcomeScreen(),
          '/splash': (context) => const SplashScreen(),
          // Legacy: redirect old bookmarks '/home' -> '/'
          '/home': (context) => const _LegacyHomeRedirect(),
          '/wonder/archive': (context) => const WonderArchiveScreen(),
          '/paywall': (context) => PaywallScreen(
                from: ModalRoute.of(context)?.settings.arguments as String? ??
                    'unknown',
              ),
          // Open to everyone: a free reader reads the newest stories in
          // full and older ones as teasers.
          '/wonder/past': (context) => const PastWondersScreen(),
          '/journeys': (context) => const JourneyListScreen(),
          '/itinerary': (context) {
            final args = ModalRoute.of(context)?.settings.arguments;
            String? initialDest;
            if (args is Map) {
              initialDest = args['destination'] as String?;
            }
            return ItineraryBuilderScreen(initialDestination: initialDest);
          },
          '/loading': (context) {
            final args = ModalRoute.of(context)!.settings.arguments;
            Future<Map<String, dynamic>>? task;
            Stream<String>? progress;
            String? initial;
            if (args is Map) {
              final m = Map<String, dynamic>.from(args as Map);
              final t = m['generateTask'];
              if (t is Future<Map<String, dynamic>>) task = t;
              final p = m['progressStream'];
              if (p is Stream<String>) progress = p;
              final i = m['initialProgressText'];
              if (i is String) initial = i;
            }
            return LoadingScreen(
              generateTask: task,
              progressStream: progress,
              initialProgressText: initial,
            );
          },
          '/itinerary_result': (context) {
            final args = ModalRoute.of(context)!.settings.arguments;
            final map =
                (args is Map<String, dynamic>) ? args : <String, dynamic>{};
            return ItineraryResultScreen(data: map);
          },
          // '/quest': (context) => const QuestScreen(), // Quest feature temporarily disabled
          '/profile': (context) => const ProfileScreen(),
          '/saved_itineraries': (context) => const SavedItinerariesScreen(),
          '/privacy': (context) => const PrivacyPolicyScreen(),
          '/terms': (context) => const TermsAndConditionsScreen(),
          '/settings': (context) => const SettingsScreen(),
          '/onboarding': (context) => OnboardingScreen(
                onFinished: () => Navigator.of(context)
                    .pushNamedAndRemoveUntil('/', (r) => false),
              ),
        }),
        onGenerateRoute: (settings) {
          final name = settings.name ?? '';

          if (name.startsWith('/journeys/')) {
            final id = name.substring('/journeys/'.length);
            return _signedInRoute(
              settings: RouteSettings(name: name),
              builder: (_) => JourneyDetailScreen(journeyId: id),
            );
          }

          if (name.startsWith('/collections/')) {
            final id = name.substring('/collections/'.length);
            return _signedInRoute(
              settings: RouteSettings(name: name),
              builder: (_) => CollectionDetailScreen(collectionId: id),
            );
          }

          if (name.startsWith('/wonder/read/')) {
            final id = name.substring('/wonder/read/'.length);
            return _signedInRoute(
              settings: RouteSettings(name: name),
              builder: (_) => WonderReaderScreen(
                  wonderId: id,
                  source: 'wonders',
                  teaser: settings.arguments == WonderReaderScreen.teaserArg),
            );
          }

          if (name.startsWith('/wonder/daily/')) {
            final id = name.substring('/wonder/daily/'.length);
            return _signedInRoute(
              settings: RouteSettings(name: name),
              builder: (_) => WonderReaderScreen(
                  wonderId: id,
                  source: 'daily',
                  teaser: settings.arguments == WonderReaderScreen.teaserArg),
            );
          }

          return null;
        },
      ),
    );
  }
}

/// Decides which root to render at '/' without changing the URL.
class _RootDecider extends StatefulWidget {
  const _RootDecider({super.key});

  @override
  State<_RootDecider> createState() => _RootDeciderState();
}

class _RootDeciderState extends State<_RootDecider> {
  bool _authInitDone = false;
  bool _prefsLoaded = false;
  bool _onboardingDone = false;
  bool? _isLoggedIn;

  StreamSubscription<firebase_auth.User?>? _authSub;

  @override
  void initState() {
    super.initState();
    AuthService().initialize().whenComplete(() {
      if (mounted) setState(() => _authInitDone = true);
    });
    _loadOnboarding();

    // Use a subscription instead of StreamBuilder so the build method
    // only re-runs when auth state genuinely changes (login ↔ logout),
    // not on every stream re-emission during navigation transitions.
    _authSub =
        firebase_auth.FirebaseAuth.instance.authStateChanges().listen((user) {
      final loggedIn = user != null || AuthService().isLoggedIn;
      if (_isLoggedIn != loggedIn && mounted) {
        setState(() => _isLoggedIn = loggedIn);
      }
    });
  }

  @override
  void dispose() {
    _authSub?.cancel();
    super.dispose();
  }

  Future<void> _loadOnboarding() async {
    final prefs = await SharedPreferences.getInstance();
    final done = prefs.getBool('onboarding_completed') ?? false;
    if (mounted) {
      setState(() {
        _prefsLoaded = true;
        _onboardingDone = done;
      });
    }
  }

  // Onboarding only finishes on a successful sign-in, so read the login
  // state now rather than wait for the auth stream to catch up.
  void _completeOnboarding() {
    if (mounted) {
      setState(() {
        _onboardingDone = true;
        _isLoggedIn = AuthService().isLoggedIn;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!(_authInitDone && _prefsLoaded)) {
      return const SplashScreen();
    }

    final loggedIn = _isLoggedIn ?? AuthService().isLoggedIn;

    if (!loggedIn && !_onboardingDone) {
      return OnboardingScreen(onFinished: _completeOnboarding);
    }

    return loggedIn ? const BottomNavShell() : const WelcomeScreen();
  }
}

/// Routes anyone can open. Everything else needs an account: Awe has no
/// guest mode, so a signed-out visitor who deep-links in gets Welcome.
const _publicRoutes = {
  '/',
  '/welcome',
  '/splash',
  '/privacy',
  '/terms',
  '/onboarding',
};

Map<String, WidgetBuilder> _requireSignIn(Map<String, WidgetBuilder> routes) =>
    routes.map((name, builder) => MapEntry(
          name,
          _publicRoutes.contains(name)
              ? builder
              : (context) => _SignedIn(child: builder(context)),
        ));

MaterialPageRoute<dynamic> _signedInRoute({
  required RouteSettings settings,
  required WidgetBuilder builder,
}) =>
    MaterialPageRoute(
      settings: settings,
      builder: (context) => _SignedIn(child: builder(context)),
    );

/// Shows [child] to a signed-in user and Welcome to anyone else. Waits for
/// Firebase to restore the session first, so a cold deep link from a
/// signed-in user isn't bounced.
class _SignedIn extends StatefulWidget {
  const _SignedIn({required this.child});
  final Widget child;

  @override
  State<_SignedIn> createState() => _SignedInState();
}

class _SignedInState extends State<_SignedIn> {
  late final Future<firebase_auth.User?> _user =
      firebase_auth.FirebaseAuth.instance.authStateChanges().first;

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<firebase_auth.User?>(
      future: _user,
      builder: (context, snap) {
        if (snap.connectionState != ConnectionState.done) {
          return const ColoredBox(color: AweColors.background);
        }
        return snap.data != null ? widget.child : const WelcomeScreen();
      },
    );
  }
}

/// One-time redirect for legacy '/home' bookmarks/links to '/'.
class _LegacyHomeRedirect extends StatelessWidget {
  const _LegacyHomeRedirect({super.key});

  @override
  Widget build(BuildContext context) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!context.mounted) return;
      if (Navigator.of(context).canPop()) {
        Navigator.of(context).pushReplacementNamed('/');
      } else {
        Navigator.of(context).pushNamedAndRemoveUntil('/', (r) => false);
      }
    });
    // Render nothing while redirecting.
    return const SizedBox.shrink();
  }
}
