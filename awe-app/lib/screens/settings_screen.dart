// ignore_for_file: unused_import
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:package_info_plus/package_info_plus.dart';
import 'package:awe/theme.dart';
import 'package:awe/services/auth_service.dart';
import 'package:awe/services/analytics_service.dart';
import 'package:awe/services/notification_service.dart';
import 'package:awe/services/home_widget_service.dart';
import 'package:awe/bloc/auth_cubit.dart';
import 'package:awe/screens/welcome_screen.dart';
// import 'package:cloud_functions/cloud_functions.dart'; // Expand Collections

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen>
    with WidgetsBindingObserver {
  String _version = '';
  bool _notifEnabled = false;
  // bool _expandingCollections = false; // Expand Collections

  // The "Home screen" card: both widgets as they'd look today. Read again
  // whenever the app comes back, since adding a widget happens in the
  // launcher's dialog.
  HomeWidgetState? _widgets;
  bool _widgetsLoaded = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _loadVersion();
    _loadWidgets();
    NotificationService().isEnabled().then((v) {
      if (mounted) setState(() => _notifEnabled = v);
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _loadWidgets(announce: true);
  }

  /// With [announce], says so when a widget was added since the last read.
  Future<void> _loadWidgets({bool announce = false}) async {
    if (!HomeWidgetService().isSupported) return;
    final before = _widgets;
    final next = await HomeWidgetService().state();
    if (!mounted) return;
    setState(() {
      _widgets = next;
      _widgetsLoaded = true;
    });
    if (announce &&
        before != null &&
        next != null &&
        next.totalPlaced > before.totalPlaced) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Added to your home screen')),
      );
    }
  }

  Future<void> _addWidget(HomeWidgetKind kind) async {
    AnalyticsService().widgetAddTapped(kind.name);
    final shown = await HomeWidgetService().requestAdd(kind);
    if (!shown && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
            content: Text(
                'Long-press your home screen, tap Widgets, then find Awe')),
      );
    }
  }

  Future<void> _loadVersion() async {
    final info = await PackageInfo.fromPlatform();
    if (mounted)
      setState(() => _version = '${info.version}+${info.buildNumber}');
  }

  Future<void> _toggleNotifications(bool value) async {
    if (value) {
      final granted = await NotificationService().requestPermission();
      if (!granted) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
              content: Text('Enable notifications in device settings')),
        );
        return;
      }
      await NotificationService().scheduleDaily();
    } else {
      await NotificationService().cancel();
    }
    AnalyticsService().notificationsToggled(value);
    if (mounted) setState(() => _notifEnabled = value);
  }

  @override
  Widget build(BuildContext context) {
    final user = AuthService().currentUser;

    return Scaffold(
      backgroundColor: AweColors.background,
      body: SafeArea(
        // Scrolls once the cards outgrow a small phone; with room to spare
        // the account section still sits at the bottom.
        child: CustomScrollView(
          slivers: [
            SliverToBoxAdapter(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // Header — back, then the big title, same as Unearth/Archive
                  Align(
                    alignment: Alignment.centerLeft,
                    child: Padding(
                      padding: const EdgeInsets.only(left: 8, top: 4),
                      child: IconButton(
                        icon: const Icon(Icons.arrow_back_ios_new,
                            size: 20, color: AweColors.textPrimary),
                        onPressed: () => Navigator.of(context).maybePop(),
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(24, 6, 24, 22),
                    child: Text(
                      'SETTINGS',
                      style: GoogleFonts.bigShoulders(
                        fontSize: 46,
                        fontWeight: FontWeight.w900,
                        height: 0.88,
                        color: AweColors.textPrimary,
                      ),
                    ),
                  ),
                  // Notifications section
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 24),
                    child: Container(
                      decoration: _cardDecoration,
                      clipBehavior: Clip.antiAlias,
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 18, vertical: 18),
                        child: Row(
                          children: [
                            const Icon(Icons.notifications_none_outlined,
                                size: 22, color: AweColors.textPrimary),
                            const SizedBox(width: 16),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Daily reminder',
                                    style: GoogleFonts.sourceSans3(
                                      fontSize: 16,
                                      fontWeight: FontWeight.w600,
                                      color: AweColors.textPrimary,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    '8:00 AM · your local time',
                                    style: GoogleFonts.sourceSans3(
                                      fontSize: 13,
                                      color: _muted,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Switch(
                              value: _notifEnabled,
                              onChanged: _toggleNotifications,
                              activeTrackColor: AweColors.textPrimary,
                              activeThumbColor: AweColors.background,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),

                  if (HomeWidgetService().isSupported &&
                      (!_widgetsLoaded || _widgets != null)) ...[
                    const SizedBox(height: 12),
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 24),
                      child:
                          _HomeScreenCard(state: _widgets, onAdd: _addWidget),
                    ),
                  ],

                  const SizedBox(height: 12),
                  // Legal section
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 24),
                    child: Container(
                      decoration: _cardDecoration,
                      clipBehavior: Clip.antiAlias,
                      child: Column(
                        children: [
                          _SettingsTile(
                            icon: Icons.description_outlined,
                            label: 'Terms & Conditions',
                            showBorder: true,
                            onTap: () =>
                                Navigator.of(context).pushNamed('/terms'),
                          ),
                          _SettingsTile(
                            icon: Icons.shield_outlined,
                            label: 'Privacy Policy',
                            showBorder: false,
                            onTap: () =>
                                Navigator.of(context).pushNamed('/privacy'),
                          ),
                        ],
                      ),
                    ),
                  ),

                  // ── Expand Collections (commented out — uncomment to use, then re-comment) ──
                  // const SizedBox(height: 16),
                  // Padding(
                  //   padding: const EdgeInsets.symmetric(horizontal: 22),
                  //   child: GestureDetector(
                  //     onTap: _expandingCollections ? null : _expandCollections,
                  //     child: Container(
                  //       padding: const EdgeInsets.symmetric(vertical: 14),
                  //       decoration: BoxDecoration(
                  //         color: const Color(0xFF2F6F8F).withValues(alpha: 0.08),
                  //         borderRadius: BorderRadius.circular(14),
                  //         border: Border.all(color: const Color(0xFF2F6F8F).withValues(alpha: 0.3)),
                  //       ),
                  //       child: Center(
                  //         child: _expandingCollections
                  //             ? const SizedBox(
                  //                 height: 18,
                  //                 width: 18,
                  //                 child: CircularProgressIndicator(strokeWidth: 2, color: Color(0xFF2F6F8F)),
                  //               )
                  //             : Text(
                  //                 'Expand Collections',
                  //                 style: GoogleFonts.sourceSans3(
                  //                   fontSize: 14,
                  //                   fontWeight: FontWeight.w600,
                  //                   color: const Color(0xFF2F6F8F),
                  //                 ),
                  //               ),
                  //       ),
                  //     ),
                  //   ),
                  // ),
                  // ─────────────────────────────────────────────────────────────────────────
                ],
              ),
            ),

            // Bottom section
            SliverFillRemaining(
              hasScrollBody: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(24, 32, 24, 0),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.end,
                  children: [
                    Text(
                      'Logged in as',
                      style: GoogleFonts.ibmPlexMono(
                          fontSize: 11.5, color: _muted),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      user?.email ?? '',
                      style: GoogleFonts.ibmPlexMono(
                          fontSize: 11.5, color: _muted),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'App version $_version',
                      style:
                          GoogleFonts.ibmPlexMono(fontSize: 11, color: _muted),
                    ),
                    const SizedBox(height: 22),
                    SizedBox(
                      width: double.infinity,
                      child: _AweButton(
                        label: 'Log Out',
                        onPressed: () async {
                          try {
                            await context.read<AuthCubit>().signOut();
                          } catch (_) {
                            await AuthService().signOut();
                          }
                          if (!context.mounted) return;
                          Navigator.of(context).pushAndRemoveUntil(
                            MaterialPageRoute(
                                builder: (_) => const WelcomeScreen()),
                            (route) => false,
                          );
                        },
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextButton(
                      onPressed: () => _confirmDelete(context),
                      style: TextButton.styleFrom(
                          foregroundColor: AweColors.deepCoral),
                      child: Text(
                        'Delete account',
                        style: GoogleFonts.sourceSans3(
                            fontSize: 15, fontWeight: FontWeight.w600),
                      ),
                    ),
                    const SizedBox(height: 4),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ── Expand Collections method (commented out — matches button above) ──────────
  // Future<void> _expandCollections() async {
  //   setState(() => _expandingCollections = true);
  //   try {
  //     final fn = FirebaseFunctions.instance.httpsCallable(
  //       'generateCollectionWonders',
  //       options: HttpsCallableOptions(timeout: const Duration(minutes: 9)),
  //     );
  //     final result = await fn.call({'count': 3});
  //     final summary = (result.data as Map)['summary'] as List? ?? [];
  //     if (!mounted) return;
  //     final lines = summary.map((s) => '${s['collection']}: +${s['added']}').join('\n');
  //     ScaffoldMessenger.of(context).showSnackBar(
  //       SnackBar(content: Text('Done!\n$lines'), duration: const Duration(seconds: 6)),
  //     );
  //   } catch (e) {
  //     if (!mounted) return;
  //     ScaffoldMessenger.of(context).showSnackBar(
  //       SnackBar(content: Text('Failed: $e')),
  //     );
  //   } finally {
  //     if (mounted) setState(() => _expandingCollections = false);
  //   }
  // }
  // ─────────────────────────────────────────────────────────────────────────────

  Future<void> _confirmDelete(BuildContext context) async {
    final res = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: Colors.white,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text(
          'Delete Account',
          style: GoogleFonts.newsreader(
              fontSize: 22, color: AweColors.textPrimary),
        ),
        content: Text(
          'This will permanently delete your account. This action cannot be undone.',
          style: GoogleFonts.sourceSans3(
              fontSize: 15, color: AweColors.textBody, height: 1.5),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text('Cancel',
                style: GoogleFonts.sourceSans3(color: AweColors.textSecondary)),
          ),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: TextButton.styleFrom(foregroundColor: Colors.redAccent),
            child: Text('Delete',
                style: GoogleFonts.sourceSans3(fontWeight: FontWeight.w600)),
          ),
        ],
      ),
    );
    if (res != true) return;

    try {
      await AuthService().deleteAccount();
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Account deleted')),
      );
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute(builder: (_) => const WelcomeScreen()),
        (route) => false,
      );
    } on Exception catch (e) {
      debugPrint('[Settings] deleteAccount error: $e');
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
            content: Text('Delete failed. Please sign in again and retry.')),
      );
    }
  }
}

// Muted text on cream, as in the mockup: darker than AweColors.textSecondary,
// which is too faint for 11px mono.
const _muted = Color(0xFF6F6252);

final _cardDecoration = BoxDecoration(
  color: Colors.white,
  border: Border.all(color: const Color(0xFFE6DCCB)),
  borderRadius: BorderRadius.circular(18),
  boxShadow: [
    BoxShadow(
      color: const Color(0xFF3C2D14).withValues(alpha: 0.1),
      blurRadius: 20,
      offset: const Offset(0, 8),
      spreadRadius: -16,
    ),
  ],
);

class _SettingsTile extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool showBorder;
  final VoidCallback onTap;

  const _SettingsTile({
    required this.icon,
    required this.label,
    required this.showBorder,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 20),
        decoration: BoxDecoration(
          border: showBorder
              ? const Border(bottom: BorderSide(color: Color(0xFFE6DCCB)))
              : null,
        ),
        child: Row(
          children: [
            Icon(icon, size: 22, color: AweColors.textPrimary),
            const SizedBox(width: 16),
            Expanded(
              child: Text(
                label,
                style: GoogleFonts.sourceSans3(
                  fontSize: 16,
                  fontWeight: FontWeight.w600,
                  color: AweColors.textPrimary,
                ),
              ),
            ),
            const Icon(Icons.chevron_right, size: 24, color: _muted),
          ],
        ),
      ),
    );
  }
}

class _AweButton extends StatelessWidget {
  final String label;
  final VoidCallback onPressed;

  const _AweButton({required this.label, required this.onPressed});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onPressed,
      child: Container(
        height: 56,
        decoration: BoxDecoration(
          color: AweColors.coral,
          borderRadius: BorderRadius.circular(28),
        ),
        alignment: Alignment.center,
        child: Text(
          label,
          style: GoogleFonts.sourceSans3(
            fontSize: 17,
            fontWeight: FontWeight.w600,
            color: AweColors.textPrimary,
          ),
        ),
      ),
    );
  }
}

/// The home screen widgets as they'd look today, drawn by the widgets' own
/// renderers. A switch picks the style; the card shows its two sizes, each
/// with its own button, which opens the system's "Add to home screen"
/// dialog. Launchers without that dialog get the long-press route instead.
class _HomeScreenCard extends StatefulWidget {
  final HomeWidgetState? state;
  final ValueChanged<HomeWidgetKind> onAdd;

  const _HomeScreenCard({required this.state, required this.onAdd});

  @override
  State<_HomeScreenCard> createState() => _HomeScreenCardState();
}

class _HomeScreenCardState extends State<_HomeScreenCard> {
  HomeWidgetStyle _style = HomeWidgetStyle.today;

  @override
  Widget build(BuildContext context) {
    final state = widget.state;
    final canAdd = state?.canAdd ?? true;
    return Container(
      decoration: _cardDecoration,
      clipBehavior: Clip.antiAlias,
      padding: const EdgeInsets.fromLTRB(18, 18, 18, 18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.widgets_outlined,
                  size: 22, color: AweColors.textPrimary),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Home screen widgets',
                      style: GoogleFonts.sourceSans3(
                        fontSize: 16,
                        fontWeight: FontWeight.w600,
                        color: AweColors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Today’s story, a tap away',
                      style:
                          GoogleFonts.sourceSans3(fontSize: 13, color: _muted),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          _StyleSwitch(
            selected: _style,
            onChanged: (style) => setState(() => _style = style),
          ),
          const SizedBox(height: 10),
          Text(
            _style.line,
            style: GoogleFonts.sourceSans3(fontSize: 13, color: _muted),
          ),
          const SizedBox(height: 14),
          LayoutBuilder(builder: (context, constraints) {
            // Both previews share one height, so the wide one reads as
            // wider; together they fill the card's width.
            const gap = 12.0;
            final kinds = _style.kinds;
            final aspects = kinds.fold<double>(0, (sum, k) => sum + k.aspect);
            final height =
                ((constraints.maxWidth - gap) / aspects).clamp(0.0, 124.0);
            return Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (final kind in kinds) ...[
                  if (kind != kinds.first) const SizedBox(width: gap),
                  _WidgetOption(
                    kind: kind,
                    state: state,
                    width: height * kind.aspect,
                    height: height,
                    canAdd: canAdd,
                    onAdd: widget.onAdd,
                  ),
                ],
              ],
            );
          }),
          if (!canAdd)
            Padding(
              padding: const EdgeInsets.only(top: 14),
              child: Text(
                'Long-press your home screen, then tap Widgets.',
                style: GoogleFonts.sourceSans3(fontSize: 13, color: _muted),
              ),
            ),
        ],
      ),
    );
  }
}

/// Today's wonder | Where in the world?, as in the design's switch: ink
/// for the chosen style, on the cream of the page.
class _StyleSwitch extends StatelessWidget {
  final HomeWidgetStyle selected;
  final ValueChanged<HomeWidgetStyle> onChanged;

  const _StyleSwitch({required this.selected, required this.onChanged});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(
        color: AweColors.background,
        border: Border.all(color: const Color(0xFFE0D6C4)),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        children: [
          for (final style in HomeWidgetStyle.values)
            Expanded(
              child: Semantics(
                button: true,
                selected: style == selected,
                child: GestureDetector(
                  onTap: () => onChanged(style),
                  behavior: HitTestBehavior.opaque,
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 180),
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    decoration: BoxDecoration(
                      color: style == selected
                          ? AweColors.textPrimary
                          : Colors.transparent,
                      borderRadius: BorderRadius.circular(17),
                    ),
                    alignment: Alignment.center,
                    child: Text(
                      style.label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: GoogleFonts.sourceSans3(
                        fontSize: 14,
                        fontWeight: FontWeight.w600,
                        color:
                            style == selected ? AweColors.background : _muted,
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// One widget's preview, with its button under it: "Add small" or "Add
/// wide", and "Added" once it's on the home screen (still tappable, for a
/// second one).
class _WidgetOption extends StatelessWidget {
  final HomeWidgetKind kind;
  final HomeWidgetState? state;
  final double width;
  final double height;
  final bool canAdd;
  final ValueChanged<HomeWidgetKind> onAdd;

  const _WidgetOption({
    required this.kind,
    required this.state,
    required this.width,
    required this.height,
    required this.canAdd,
    required this.onAdd,
  });

  @override
  Widget build(BuildContext context) {
    final image = state?.images[kind];
    final added = (state?.placed[kind] ?? 0) > 0;
    final label = added ? 'Added' : (kind.isWide ? 'Add wide' : 'Add small');
    return SizedBox(
      width: width,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          GestureDetector(
            onTap: canAdd ? () => onAdd(kind) : null,
            child: SizedBox(
              width: width,
              height: height,
              child: image == null
                  // Same footprint while the previews are drawn, so nothing
                  // jumps when they land.
                  ? DecoratedBox(
                      decoration: BoxDecoration(
                        color: AweColors.surface,
                        borderRadius: BorderRadius.circular(14),
                      ),
                    )
                  : Image.memory(
                      image,
                      fit: BoxFit.contain,
                      gaplessPlayback: true,
                      semanticLabel:
                          '${kind.style.label} widget, ${kind.isWide ? 'wide' : 'small'}',
                    ),
            ),
          ),
          if (canAdd) ...[
            const SizedBox(height: 10),
            Semantics(
              button: true,
              label: added
                  ? '${kind.style.label}, ${kind.isWide ? 'wide' : 'small'}: on your home screen. Add another'
                  : '${kind.style.label}: $label',
              excludeSemantics: true,
              child: GestureDetector(
                onTap: () => onAdd(kind),
                child: Container(
                  height: 36,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    border: Border.all(
                      color: added
                          ? const Color(0xFFE0D6C4)
                          : AweColors.textPrimary,
                      width: 1.5,
                    ),
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: Text(
                    label,
                    style: GoogleFonts.sourceSans3(
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      color: added ? _muted : AweColors.textPrimary,
                    ),
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
