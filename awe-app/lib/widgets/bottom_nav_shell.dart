import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:awe/screens/daily_wonder_screen.dart';
import 'package:awe/screens/wonder_map_screen.dart';
import 'package:awe/screens/library_tab_screen.dart';
import 'package:awe/screens/profile_screen.dart';
import 'package:awe/services/analytics_service.dart';
import 'package:awe/services/notification_service.dart';
import 'package:awe/theme.dart';

/// Watches what gets pushed above the tab shell, so Atlas's ambience can
/// stop when a story or the paywall covers it. Registered on the app's
/// navigator in main.dart; [_BottomNavShellState] is the only subscriber.
final aweRouteObserver = RouteObserver<ModalRoute<dynamic>>();

class BottomNavShell extends StatefulWidget {
  const BottomNavShell({super.key});

  @override
  State<BottomNavShell> createState() => _BottomNavShellState();
}

class _BottomNavShellState extends State<BottomNavShell>
    with WidgetsBindingObserver, RouteAware {
  // Tab order: Awe, Unearth, Atlas, Me. Atlas's dark globe theme (background,
  // audio, mute button, nav-bar styling) is keyed off _kAtlas rather than a
  // bare index literal, precisely so this order can be changed here without
  // that styling silently attaching itself to whichever tab now sits at the
  // old position.
  static const _kAtlas = 2;

  static int _persistedIndex = 0;
  int _currentIndex = _persistedIndex;
  final AudioPlayer _audioPlayer = AudioPlayer();
  static const _atlasTrack = 'audio/Typewriter Clacking Music.mp3';
  bool _atlasMuted = false;

  // Atlas's ambience belongs to the Atlas tab only while that tab is really
  // the screen in front of the reader. These are the two ways it can stop
  // being that without any tab change — a route pushed over the shell (a
  // story opened from a map pin, the paywall) and the app leaving the
  // foreground — plus what the player is currently doing, so the sync below
  // can skip redundant calls.
  bool _coveredByRoute = false;
  bool _backgrounded = false;
  bool _playing = false;

  @override
  void initState() {
    super.initState();
    _audioPlayer.setReleaseMode(ReleaseMode.loop);
    _audioPlayer.setVolume(0.35);
    WidgetsBinding.instance.addObserver(this);
    WidgetsBinding.instance
        .addPostFrameCallback((_) => _maybeRequestNotifications());
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final route = ModalRoute.of<dynamic>(context);
    if (route != null) aweRouteObserver.subscribe(this, route);
  }

  /// Something was pushed over the shell — a story from a map pin, say.
  @override
  void didPushNext() {
    _coveredByRoute = true;
    _syncAtlasAudio();
  }

  /// That route was popped and the shell is in front again.
  @override
  void didPopNext() {
    _coveredByRoute = false;
    _syncAtlasAudio();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Anything short of resumed means the reader isn't looking at Atlas:
    // backgrounded, or a transient interruption like the notification
    // shade. Ambience shouldn't outlive either.
    _backgrounded = state != AppLifecycleState.resumed;
    _syncAtlasAudio();
  }

  /// The single rule for the Atlas ambience: it plays only while Atlas is
  /// the selected tab, unmuted, uncovered and in the foreground. Everything
  /// that can change one of those calls this instead of reaching for
  /// play/pause itself, so the four conditions can't drift apart.
  Future<void> _syncAtlasAudio() async {
    final shouldPlay = _currentIndex == _kAtlas &&
        !_atlasMuted &&
        !_coveredByRoute &&
        !_backgrounded;
    if (shouldPlay == _playing) return;
    _playing = shouldPlay;
    if (shouldPlay) {
      await _audioPlayer.play(AssetSource(_atlasTrack));
    } else {
      await _audioPlayer.pause();
    }
  }

  Future<void> _maybeRequestNotifications() async {
    final prefs = await SharedPreferences.getInstance();
    if (prefs.getBool('notif_permission_requested') ?? false) return;
    await prefs.setBool('notif_permission_requested', true);
    final granted = await NotificationService().requestPermission();
    AnalyticsService().notificationsToggled(granted);
    if (granted) await NotificationService().scheduleDaily();
  }

  @override
  void dispose() {
    aweRouteObserver.unsubscribe(this);
    WidgetsBinding.instance.removeObserver(this);
    _audioPlayer.dispose();
    super.dispose();
  }

  Future<void> _onTabChanged(int index) async {
    final wasAtlas = _currentIndex == _kAtlas;
    final isAtlas = index == _kAtlas;

    _persistedIndex = index;
    setState(() => _currentIndex = index);
    AnalyticsService().logTab(_tabs[index].label.toLowerCase());

    SystemChrome.setSystemUIOverlayStyle(
      isAtlas ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark,
    );

    if (isAtlas && !wasAtlas) _mapKey.currentState?.refresh();
    _syncAtlasAudio();
  }

  void _toggleMute() {
    setState(() => _atlasMuted = !_atlasMuted);
    _syncAtlasAudio();
  }

  final _mapKey = GlobalKey<WonderMapScreenState>();

  // Order matches _tabs: Awe, Unearth, Atlas, Me.
  late final List<Widget> _screens = [
    const DailyWonderScreen(),
    const LibraryTabScreen(),
    WonderMapScreen(key: _mapKey),
    const ProfileScreen(),
  ];

  static const _tabs = [
    _NavTab(label: 'Awe'),
    _NavTab(label: 'Unearth'),
    _NavTab(label: 'Atlas'),
    _NavTab(label: 'Me'),
  ];

  /// The section index: four words on a solid strip, flush to the
  /// bottom edge. On Atlas it takes the globe's own navy so the bar reads
  /// as part of the map rather than a panel laid over it.
  Widget _buildSectionIndex(double bottomPadding) {
    final onDark = _currentIndex == _kAtlas;
    const ink = Color(0xFF211D18);
    const inkMuted = Color(0xFF6F6252);
    const motion = Duration(milliseconds: 200);
    const curve = Curves.easeOutCubic;

    return Container(
      decoration: BoxDecoration(
        color: onDark ? const Color(0xFF091B26) : AweColors.background,
        border: Border(
          top: BorderSide(
            color: onDark ? Colors.white.withValues(alpha: 0.18) : ink,
            width: 2,
          ),
        ),
      ),
      padding: EdgeInsets.only(
        left: 10,
        right: 10,
        bottom: bottomPadding > 0 ? bottomPadding : 12,
      ),
      // Light tabs mark the active section in coral; Atlas keeps a cream
      // marker so it reads on the night background.
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: List.generate(_tabs.length, (i) {
          final tab = _tabs[i];
          final isActive = _currentIndex == i;

          final Color accent;
          final Color label;
          if (onDark) {
            final inactive = Colors.white.withValues(alpha: 0.62);
            accent = AweColors.background;
            label = isActive ? AweColors.background : inactive;
          } else {
            accent = AweColors.coral;
            label = isActive ? ink : inkMuted;
          }

          return Expanded(
            child: Semantics(
              label: tab.label,
              selected: isActive,
              button: true,
              excludeSemantics: true,
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: () => _onTabChanged(i),
                child: Stack(
                  clipBehavior: Clip.none,
                  children: [
                    // Indicator: sits on the 2px top rule (hence -2), so
                    // the rule appears to thicken under the active word.
                    Positioned(
                      top: -2,
                      left: 0,
                      right: 0,
                      child: FractionallySizedBox(
                        widthFactor: 0.64,
                        child: AnimatedContainer(
                          duration: motion,
                          curve: curve,
                          height: 4,
                          decoration: BoxDecoration(
                            color: isActive ? accent : Colors.transparent,
                            borderRadius: const BorderRadius.vertical(
                                bottom: Radius.circular(3)),
                          ),
                        ),
                      ),
                    ),
                    Padding(
                      padding: const EdgeInsets.only(top: 18, bottom: 15),
                      // heightFactor 1: the Scaffold hands the nav bar
                      // loose constraints up to the full screen, and a
                      // plain Center would expand to fill all of it.
                      child: Align(
                        alignment: Alignment.topCenter,
                        heightFactor: 1,
                        child: AnimatedDefaultTextStyle(
                          duration: motion,
                          curve: curve,
                          maxLines: 1,
                          softWrap: false,
                          style: GoogleFonts.bigShoulders(
                            fontSize: 19,
                            fontWeight: FontWeight.w900,
                            height: 1.0,
                            letterSpacing: 0.4,
                            color: label,
                          ),
                          // Scales down rather than clip if a narrow
                          // phone can't fit "UNEARTH" at full size.
                          child: FittedBox(
                            fit: BoxFit.scaleDown,
                            child: Text(tab.label.toUpperCase()),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        }),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final bottomPadding = MediaQuery.of(context).padding.bottom;
    return Scaffold(
      extendBody: true,
      backgroundColor: _currentIndex == _kAtlas
          ? const Color(0xFF091B26)
          : AweColors.background,
      body: Stack(
        children: [
          IndexedStack(
            index: _currentIndex,
            // Tabs out of view keep their place but stop their motion.
            children: [
              for (var i = 0; i < _screens.length; i++)
                TickerMode(enabled: i == _currentIndex, child: _screens[i]),
            ],
          ),
          if (_currentIndex == _kAtlas)
            Positioned(
              bottom: MediaQuery.of(context).padding.bottom + 170,
              right: 20,
              child: GestureDetector(
                onTap: _toggleMute,
                child: Container(
                  width: 36,
                  height: 36,
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.12),
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    _atlasMuted ? Icons.volume_off : Icons.volume_up,
                    size: 16,
                    color: Colors.white.withValues(alpha: 0.7),
                  ),
                ),
              ),
            ),
        ],
      ),
      bottomNavigationBar: _buildSectionIndex(bottomPadding),
    );
  }
}

class _NavTab {
  final String label;

  const _NavTab({required this.label});
}
