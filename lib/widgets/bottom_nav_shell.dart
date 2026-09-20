import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:font_awesome_flutter/font_awesome_flutter.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:awe/bloc/auth_cubit.dart';
import 'package:awe/screens/daily_wonder_screen.dart';
import 'package:awe/screens/wonder_map_screen.dart';
import 'package:awe/screens/library_tab_screen.dart';
import 'package:awe/screens/profile_screen.dart';
import 'package:awe/services/auth_service.dart';
import 'package:awe/services/notification_service.dart';
import 'package:awe/theme.dart';
import 'package:awe/widgets/guest_gate_screen.dart';
import 'package:awe/widgets/login_prompt_sheet.dart';

class BottomNavShell extends StatefulWidget {
  const BottomNavShell({super.key});

  @override
  State<BottomNavShell> createState() => _BottomNavShellState();
}

class _BottomNavShellState extends State<BottomNavShell> {
  // Tab order: Awe, Unearth, Atlas, Me. Atlas's dark globe theme (background,
  // audio, mute button, nav-bar styling) is keyed off _kAtlas rather than a
  // bare index literal, precisely so this order can be changed here without
  // that styling silently attaching itself to whichever tab now sits at the
  // old position.
  static const _kAtlas = 2;

  static int _persistedIndex = 0;
  int _currentIndex = _persistedIndex;
  final AudioPlayer _audioPlayer = AudioPlayer();
  bool _atlasMuted = false;

  @override
  void initState() {
    super.initState();
    _audioPlayer.setReleaseMode(ReleaseMode.loop);
    _audioPlayer.setVolume(0.35);
    WidgetsBinding.instance
        .addPostFrameCallback((_) => _maybeRequestNotifications());
  }

  Future<void> _maybeRequestNotifications() async {
    final prefs = await SharedPreferences.getInstance();
    if (prefs.getBool('notif_permission_requested') ?? false) return;
    await prefs.setBool('notif_permission_requested', true);
    final granted = await NotificationService().requestPermission();
    if (granted) await NotificationService().scheduleDaily();
  }

  @override
  void dispose() {
    _audioPlayer.dispose();
    super.dispose();
  }

  Future<void> _onTabChanged(int index) async {
    // Atlas, Unearth and Me are all user-specific. Rather than land the
    // guest on a placeholder screen and make them tap a second time, ask
    // right here — a cancelled prompt just leaves them on the current tab.
    if (index != 0 && !AuthService().isLoggedIn) {
      final tab = _tabs[index];
      final signedIn = await requireLogin(
        context,
        headline: tab.gateHeadline!,
        body: tab.gateBody!,
      );
      if (!signedIn) return;
    }

    final wasAtlas = _currentIndex == _kAtlas;
    final isAtlas = index == _kAtlas;

    _persistedIndex = index;
    setState(() => _currentIndex = index);

    SystemChrome.setSystemUIOverlayStyle(
      isAtlas ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark,
    );

    if (isAtlas && !wasAtlas) {
      _mapKey.currentState?.refresh();
      if (!_atlasMuted) {
        _audioPlayer.play(AssetSource('audio/Typewriter Clacking Music.mp3'));
      }
    } else if (!isAtlas && wasAtlas) {
      _audioPlayer.pause();
    }
  }

  void _toggleMute() {
    setState(() => _atlasMuted = !_atlasMuted);
    if (_atlasMuted) {
      _audioPlayer.pause();
    } else if (_currentIndex == _kAtlas) {
      _audioPlayer.play(AssetSource('audio/Typewriter Clacking Music.mp3'));
    }
  }

  final _mapKey = GlobalKey<WonderMapScreenState>();

  // Today's wonder is open to everyone; the other three tabs are all
  // user-specific (a saved trail, a map of what you've read, your own
  // profile). A guest can no longer actually land on one of these — see
  // _onTabChanged, which asks to sign in before ever switching to them — so
  // this branch is a defensive fallback (e.g. a stale _persistedIndex from
  // an earlier logged-in session) rather than something taps route through.
  // Built fresh each frame from AuthCubit's watched state (see build())
  // rather than cached once, so signing in — from a gate, from the tab
  // prompt, or from the like/plan-a-trip prompts on the Awe tab — swaps
  // every locked tab for its real content immediately.
  List<Widget> _screens(bool loggedIn) => [
        const DailyWonderScreen(),
        loggedIn ? const LibraryTabScreen() : _gateFor(1),
        loggedIn ? WonderMapScreen(key: _mapKey) : _gateFor(_kAtlas, dark: true),
        loggedIn ? const ProfileScreen() : _gateFor(3),
      ];

  Widget _gateFor(int index, {bool dark = false}) {
    final tab = _tabs[index];
    return GuestGateScreen(
      icon: tab.gateIcon!,
      headline: tab.gateHeadline!,
      body: tab.gateBody!,
      dark: dark,
    );
  }

  // Order matches _screens(): Awe, Unearth, Atlas, Me.
  static final _tabs = [
    _NavTab(
        icon: FontAwesomeIcons.burst,
        activeIcon: FontAwesomeIcons.burst,
        label: 'Awe'),
    _NavTab(
        icon: FontAwesomeIcons.layerGroup,
        activeIcon: FontAwesomeIcons.layerGroup,
        label: 'Unearth',
        gateIcon: Icons.collections_bookmark_outlined,
        gateHeadline: 'Build your collection',
        gateBody:
            "Sign in to save wonders, track your trail, and revisit anything you've kept."),
    _NavTab(
        icon: FontAwesomeIcons.compass,
        activeIcon: FontAwesomeIcons.solidCompass,
        label: 'Atlas',
        gateIcon: Icons.public,
        gateHeadline: 'Your Atlas is waiting',
        gateBody:
            "Sign in to see every wonder you've explored, mapped across the globe."),
    _NavTab(
        icon: FontAwesomeIcons.user,
        activeIcon: FontAwesomeIcons.solidUser,
        label: 'Me',
        gateIcon: Icons.person_outline,
        gateHeadline: 'This is your corner of Awe',
        gateBody:
            'Sign in to see your streak, your saved wonders, and your notes.'),
  ];

  @override
  Widget build(BuildContext context) {
    final bottomPadding = MediaQuery.of(context).padding.bottom;
    final loggedIn = context.watch<AuthCubit>().state.user != null;

    return Scaffold(
      extendBody: true,
      backgroundColor:
          _currentIndex == _kAtlas ? const Color(0xFF091B26) : AweColors.background,
      body: Stack(
        children: [
          IndexedStack(
            index: _currentIndex,
            children: _screens(loggedIn),
          ),
          if (_currentIndex == _kAtlas && loggedIn)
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
      bottomNavigationBar: Container(
        color: Colors.transparent,
        padding: EdgeInsets.only(
            bottom: bottomPadding > 0 ? bottomPadding : 12,
            top: 8,
            left: 24,
            right: 24),
        child: Container(
          height: 56,
          decoration: BoxDecoration(
            color: _currentIndex == _kAtlas
                ? const Color(0xFF1A2E3B)
                : const Color(0xFFE8E1D5),
            borderRadius: BorderRadius.circular(28),
            border: Border.all(
              color: _currentIndex == _kAtlas
                  ? Colors.white.withValues(alpha: 0.12)
                  : AweColors.accentSlate.withValues(alpha: 0.1),
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.1),
                blurRadius: 16,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Row(
            children: List.generate(_tabs.length, (i) {
              final tab = _tabs[i];
              final isActive = _currentIndex == i;
              final onDark = _currentIndex == _kAtlas;
              return Expanded(
                flex: isActive ? 2 : 1,
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => _onTabChanged(i),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 220),
                    curve: Curves.easeOutCubic,
                    margin: const EdgeInsets.all(6),
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: isActive
                          ? (onDark
                              ? Colors.white.withValues(alpha: 0.15)
                              : AweColors.accentSlate.withValues(alpha: 0.12))
                          : Colors.transparent,
                      borderRadius: BorderRadius.circular(28),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        FaIcon(
                          isActive ? tab.activeIcon : tab.icon,
                          size: 20,
                          color: isActive
                              ? (onDark ? Colors.white : AweColors.accentSlate)
                              : (onDark
                                  ? Colors.white.withValues(alpha: 0.5)
                                  : AweColors.navInactive),
                        ),
                        if (isActive) ...[
                          const SizedBox(width: 6),
                          Text(
                            tab.label,
                            style: GoogleFonts.sourceSans3(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color:
                                  onDark ? Colors.white : AweColors.accentSlate,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              );
            }),
          ),
        ),
      ),
    );
  }
}

class _NavTab {
  final FaIconData icon;
  final FaIconData activeIcon;
  final String label;

  // Only set for tabs that gate on sign-in (everything but Awe).
  final IconData? gateIcon;
  final String? gateHeadline;
  final String? gateBody;

  const _NavTab({
    required this.icon,
    required this.activeIcon,
    required this.label,
    this.gateIcon,
    this.gateHeadline,
    this.gateBody,
  });
}
