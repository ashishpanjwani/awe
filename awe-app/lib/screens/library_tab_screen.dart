import 'dart:async';
import 'dart:math' as math;

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_staggered_grid_view/flutter_staggered_grid_view.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:awe/data/wonder_categories.dart';
import 'package:awe/models/wonder.dart';
import 'package:awe/models/wonder_collection.dart';
import 'package:awe/services/collection_service.dart';
import 'package:awe/services/premium_service.dart';
import 'package:awe/theme.dart';

class LibraryTabScreen extends StatefulWidget {
  const LibraryTabScreen({super.key});

  @override
  State<LibraryTabScreen> createState() => _LibraryTabScreenState();
}

class _LibraryTabScreenState extends State<LibraryTabScreen> {
  static const _trailLimit = CollectionService.freeTrail;

  List<Wonder> _trail = [];
  // Total published wonders — not just _trail.length (which is capped at
  // _trailLimit) — for the "N WONDERS" header and the archive's "See all".
  int _totalWonderCount = 0;
  List<WonderCollection> _collections = [];
  bool _loading = true;
  StreamSubscription<bool>? _premiumSub;

  @override
  void initState() {
    super.initState();
    _loadData();
    _premiumSub = PremiumService().onPremiumActivated.listen((_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _premiumSub?.cancel();
    super.dispose();
  }

  Future<void> _loadData() async {
    final results = await Future.wait([
      CollectionService().getWonderTrail(limit: _trailLimit),
      CollectionService().getReadyWonderCount(),
      CollectionService().getCollections(),
    ]);
    if (mounted) {
      setState(() {
        _trail = results[0] as List<Wonder>;
        _totalWonderCount = results[1] as int;
        _collections = results[2] as List<WonderCollection>;
        _loading = false;
      });
    }
  }

  /// Open to everyone. Inside, a free reader finds older stories marked
  /// with a lock; they open as teasers.
  void _openSeeMore(BuildContext context) {
    Navigator.of(context).pushNamed('/wonder/past');
  }

  /// Locked or not, a collection opens: its first story is free to read.
  void _openCollection(BuildContext context, WonderCollection c) {
    Navigator.of(context).pushNamed('/collections/${c.id}');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: _loading
            ? const Center(
                child: CircularProgressIndicator(color: AweColors.textPrimary))
            : CustomScrollView(
                slivers: [
                  // Header
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(20, 16, 20, 0),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'UNEARTH',
                            style: GoogleFonts.ibmPlexMono(
                              fontSize: 10,
                              letterSpacing: 1.8,
                              color: AweColors.deepCoral,
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            'Your world\nof wonder'.toUpperCase(),
                            style: GoogleFonts.bigShoulders(
                              fontSize: 46,
                              fontWeight: FontWeight.w900,
                              height: 0.88,
                              color: AweColors.textPrimary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),

                  // Wonder Trail section — a limited staggered grid of the
                  // most recent wonders (free to browse), with "See More"
                  // gating the rest behind premium, same as before.
                  if (_trail.isNotEmpty) ...[
                    SliverToBoxAdapter(
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(20, 28, 20, 14),
                        child: Row(
                          children: [
                            Text(
                              'Wonder Trail'.toUpperCase(),
                              style: GoogleFonts.bigShoulders(
                                fontSize: 28,
                                fontWeight: FontWeight.w900,
                                height: 0.9,
                                color: AweColors.textPrimary,
                              ),
                            ),
                            const Spacer(),
                            Text(
                              '$_totalWonderCount WONDERS',
                              style: GoogleFonts.ibmPlexMono(
                                fontSize: 10,
                                letterSpacing: 0.8,
                                color: AweColors.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    // A *sliver* masonry grid mixed into a CustomScrollView
                    // with other slivers below it (the Collections list) is
                    // a documented flutter_staggered_grid_view bug: scroll
                    // position gets miscalculated and snaps back to the top
                    // near the bottom of the page (see e.g. their GitHub
                    // issues #338, #265, #241) — hence the plain (non-sliver)
                    // MasonryGridView instead. shrinkWrap on that box version
                    // turned out to have its own bug: it can only report an
                    // *exact* height when layout confirms every child got
                    // measured; otherwise it falls back to Flutter's generic
                    // single-column estimateMaxScrollOffset heuristic, which
                    // isn't masonry-aware and overshoots the real height —
                    // that overshoot was the dead space above "See More".
                    // Fix: give it an exact height computed the same way it
                    // places cards (shortest column gets the next one), so
                    // it never has to estimate anything.
                    SliverToBoxAdapter(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 20),
                        child: SizedBox(
                          height: _trailGridHeight,
                          child: MasonryGridView.count(
                            physics: const NeverScrollableScrollPhysics(),
                            crossAxisCount: 2,
                            mainAxisSpacing: 14,
                            crossAxisSpacing: 14,
                            itemCount: _trail.length,
                            itemBuilder: (context, index) {
                              final wonder = _trail[index];
                              return _WonderTrailCard(
                                wonder: wonder,
                                imageHeight: _trailCardHeight(index),
                                onTap: () => Navigator.of(context)
                                    .pushNamed('/wonder/daily/${wonder.id}'),
                              );
                            },
                          ),
                        ),
                      ),
                    ),
                    if (_totalWonderCount > _trail.length)
                      SliverToBoxAdapter(
                        child: Padding(
                          padding: const EdgeInsets.fromLTRB(20, 16, 20, 0),
                          child: _SeeMoreButton(
                              onTap: () => _openSeeMore(context)),
                        ),
                      ),
                  ],

                  // Collections section
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(20, 32, 20, 18),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'CURATED SETS · ${_collections.length} VOLUMES',
                            style: GoogleFonts.ibmPlexMono(
                              fontSize: 11,
                              fontWeight: FontWeight.w500,
                              letterSpacing: 1.5,
                              color: AweColors.deepCoral,
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            'COLLECTIONS',
                            style: GoogleFonts.bigShoulders(
                              fontSize: 44,
                              fontWeight: FontWeight.w900,
                              height: 0.9,
                              color: AweColors.textPrimary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  if (_collections.isNotEmpty)
                    SliverPadding(
                      // Clears the shell's nav bar, safe-area inset included.
                      padding: EdgeInsets.fromLTRB(
                          0, 0, 0, MediaQuery.paddingOf(context).bottom + 24),
                      sliver: SliverToBoxAdapter(
                        child: _CollectionsSection(
                          collections: _collections,
                          onOpen: (c) => _openCollection(context, c),
                        ),
                      ),
                    ),
                ],
              ),
      ),
    );
  }

  // A small fixed cycle of heights so the grid reads as a genuine masonry
  // (SliverMasonryGrid sizes each tile to its own content, it doesn't pick
  // row heights for you) rather than two uniform columns.
  // Each photo fills its whole tile, so these are the image heights. Raised
  // by 50 from [190, 150, 170, 140, 200, 160]: the same 60px spread, so the
  // masonry rhythm is unchanged, but the shortest tile is now portrait
  // rather than nearly square — and tall enough that a three-line title no
  // longer pushes the DAY label above where the dark wash begins.
  static const _trailCardHeightCycle = [
    240.0,
    200.0,
    220.0,
    190.0,
    250.0,
    210.0
  ];
  double _trailCardHeight(int index) =>
      _trailCardHeightCycle[index % _trailCardHeightCycle.length];

  static const _trailColumnGap = 14.0;
  static const _trailColumnCount = 2;

  /// The masonry's exact total height, computed the same way it places
  /// cards — shortest column gets the next one — so MasonryGridView never
  /// has to fall back on its own (buggy, single-column-shaped) height
  /// estimate. See the comment at this getter's call site for the full
  /// explanation.
  double get _trailGridHeight {
    final columnHeights = List<double>.filled(_trailColumnCount, 0);
    for (var i = 0; i < _trail.length; i++) {
      var shortest = 0;
      for (var c = 1; c < _trailColumnCount; c++) {
        if (columnHeights[c] < columnHeights[shortest]) shortest = c;
      }
      columnHeights[shortest] += _trailCardHeight(i) + _trailColumnGap;
    }
    if (_trail.isEmpty) return 0;
    // Every column's running total carries one trailing gap that isn't
    // actually needed after its last card.
    return columnHeights.reduce((a, b) => a > b ? a : b) - _trailColumnGap;
  }
}

class _WonderTrailCard extends StatelessWidget {
  final Wonder wonder;
  final double imageHeight;
  final VoidCallback onTap;
  const _WonderTrailCard({
    required this.wonder,
    required this.imageHeight,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final category = WonderCategory.fromString(wonder.category);
    final hasImage = wonder.imageUrl.isNotEmpty;

    return GestureDetector(
      onTap: onTap,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(18),
        child: SizedBox(
          height: imageHeight,
          child: Stack(
            fit: StackFit.expand,
            children: [
              hasImage
                  ? CachedNetworkImage(
                      imageUrl: wonder.imageUrl,
                      fit: BoxFit.cover,
                      memCacheWidth: 400,
                      placeholder: (context, url) => Container(
                        decoration: BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topLeft,
                            end: Alignment.bottomRight,
                            colors: [
                              category.color.withValues(alpha: 0.4),
                              category.color,
                            ],
                          ),
                        ),
                      ),
                    )
                  : Container(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [
                            category.color.withValues(alpha: 0.4),
                            category.color,
                          ],
                        ),
                      ),
                    ),
              // Flat wash rather than the whole-image fade used elsewhere —
              // these tiles are small, a full gradient would either wash
              // out the top or barely darken the bottom text.
              DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      Colors.transparent,
                      Colors.black.withValues(alpha: 0.78),
                    ],
                    stops: const [0.45, 1.0],
                  ),
                ),
              ),
              Positioned(
                left: 14,
                right: 14,
                bottom: 14,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Container(
                          width: 7,
                          height: 7,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: category.color,
                          ),
                        ),
                        const SizedBox(width: 7),
                        Text(
                          category.label.toUpperCase(),
                          style: GoogleFonts.ibmPlexMono(
                            fontSize: 10,
                            fontWeight: FontWeight.w600,
                            letterSpacing: 1.2,
                            color: Colors.white,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      wonder.title.toUpperCase(),
                      style: GoogleFonts.bigShoulders(
                        fontSize: 22,
                        fontWeight: FontWeight.w900,
                        height: 0.92,
                        color: Colors.white,
                      ),
                      // The condensed face fits roughly a third more per
                      // line, so three lines takes most titles whole where
                      // two used to cut them off.
                      maxLines: 3,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SeeMoreButton extends StatelessWidget {
  const _SeeMoreButton({required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        height: 50,
        decoration: BoxDecoration(
          color: AweColors.deepCoral.withValues(alpha: 0.07),
          borderRadius: BorderRadius.circular(25),
          border: Border.all(color: const Color(0xFFECE3D4)),
        ),
        child: Center(
          child: Text(
            'See more',
            style: GoogleFonts.sourceSans3(
              fontSize: 14,
              fontWeight: FontWeight.w600,
              color: AweColors.deepCoral,
            ),
          ),
        ),
      ),
    );
  }
}

/// The collections as a hero carousel: one large cover at a time, its
/// words set on the photo, the neighbours dimmed at the edges and dots
/// beneath. It moves on by itself every few seconds, but only while it is
/// in view, so a reader always meets it on volume one.
class _CollectionsSection extends StatefulWidget {
  final List<WonderCollection> collections;
  final ValueChanged<WonderCollection> onOpen;
  const _CollectionsSection({required this.collections, required this.onOpen});

  @override
  State<_CollectionsSection> createState() => _CollectionsSectionState();
}

class _CollectionsSectionState extends State<_CollectionsSection> {
  static const _advanceEvery = Duration(seconds: 6);

  final _controller = PageController(viewportFraction: 0.84);
  Timer? _advance;
  int _current = 0;
  // Read in build: whether this tab is the one showing, and this page the
  // one on top.
  bool _tabShowing = true;
  bool _routeOnTop = true;

  @override
  void initState() {
    super.initState();
    _startAdvance();
  }

  @override
  void dispose() {
    _advance?.cancel();
    _controller.dispose();
    super.dispose();
  }

  void _startAdvance() {
    _advance?.cancel();
    if (widget.collections.length < 2) return;
    _advance = Timer.periodic(_advanceEvery, (_) {
      if (!_controller.hasClients || !_inView()) return;
      final next = (_current + 1) % widget.collections.length;
      _controller.animateToPage(
        next,
        duration: const Duration(milliseconds: 700),
        curve: Curves.easeInOutCubic,
      );
    });
  }

  /// Whether most of the carousel is on screen right now.
  bool _inView() {
    if (!_tabShowing || !_routeOnTop) return false;
    final box = context.findRenderObject() as RenderBox?;
    if (box == null || !box.attached || !box.hasSize) return false;
    final top = box.localToGlobal(Offset.zero).dy;
    final bottom = top + box.size.height;
    final screen = MediaQuery.sizeOf(context).height;
    final shown = math.min(bottom, screen) - math.max(top, 0.0);
    return shown >= box.size.height * 0.6;
  }

  @override
  Widget build(BuildContext context) {
    _tabShowing = TickerMode.valuesOf(context).enabled;
    _routeOnTop = ModalRoute.of(context)?.isCurrent ?? true;
    final collections = widget.collections;
    final isPremium = PremiumService().isPremium;
    final cardHeight =
        (MediaQuery.sizeOf(context).width * 0.84 * 1.36).clamp(380.0, 600.0);

    return Column(
      children: [
        SizedBox(
          // Room under the cards for their shadow.
          height: cardHeight + 30,
          // A hand on the row holds it still; letting go starts the clock
          // again from the top.
          child: Listener(
            onPointerDown: (_) => _advance?.cancel(),
            onPointerUp: (_) => _startAdvance(),
            onPointerCancel: (_) => _startAdvance(),
            child: PageView.builder(
              controller: _controller,
              itemCount: collections.length,
              onPageChanged: (i) => setState(() => _current = i),
              itemBuilder: (context, i) {
                final c = collections[i];
                return AnimatedBuilder(
                  animation: _controller,
                  builder: (context, child) {
                    // How far this card is from the centre, 0 to 1.
                    final page = _controller.hasClients &&
                            _controller.position.haveDimensions
                        ? _controller.page ?? _current.toDouble()
                        : _current.toDouble();
                    final away = (page - i).abs().clamp(0.0, 1.0);
                    return Opacity(
                      opacity: 1 - away * 0.45,
                      child: Transform.scale(
                        scale: 1 - away * 0.08,
                        child: child,
                      ),
                    );
                  },
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(7, 0, 7, 30),
                    child: _CollectionHero(
                      collection: c,
                      number: i + 1,
                      showLock: !isPremium && !c.isFree,
                      onTap: () => widget.onOpen(c),
                    ),
                  ),
                );
              },
            ),
          ),
        ),
        const SizedBox(height: 4),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            for (var i = 0; i < collections.length; i++)
              AnimatedContainer(
                duration: const Duration(milliseconds: 300),
                curve: Curves.easeOut,
                margin: const EdgeInsets.symmetric(horizontal: 3.5),
                width: i == _current ? 22 : 6,
                height: 6,
                decoration: BoxDecoration(
                  color: i == _current
                      ? AweColors.textPrimary
                      : AweColors.textPrimary.withValues(alpha: 0.18),
                  borderRadius: BorderRadius.circular(3),
                ),
              ),
          ],
        ),
      ],
    );
  }
}

/// A square of the collection's category colour, for a missing or
/// still-loading cover.
Widget _collectionCoverFallback(WonderCollection collection) {
  final color = WonderCategory.fromString(collection.category).color;
  return DecoratedBox(
    decoration: BoxDecoration(
      gradient: LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [color.withValues(alpha: 0.6), color],
      ),
    ),
  );
}

/// One collection as a hero card: the cover full size, darkened toward the
/// foot, with the volume, title and subtitle set on the photo. A locked
/// volume shows a small lock to a free reader and nothing to a Premium one.
class _CollectionHero extends StatelessWidget {
  final WonderCollection collection;
  final int number;
  final bool showLock;
  final VoidCallback onTap;
  const _CollectionHero({
    required this.collection,
    required this.number,
    required this.showLock,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final c = collection;
    final count = c.wonderCount;

    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(18),
          boxShadow: const [
            BoxShadow(
              color: Color(0x594A3525),
              blurRadius: 34,
              offset: Offset(0, 18),
              spreadRadius: -14,
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(18),
          child: Stack(
            fit: StackFit.expand,
            children: [
              c.coverImageUrl.isNotEmpty
                  ? CachedNetworkImage(
                      imageUrl: c.coverImageUrl,
                      fit: BoxFit.cover,
                      memCacheWidth: 1000,
                      placeholder: (_, __) => _collectionCoverFallback(c),
                      errorWidget: (_, __, ___) => _collectionCoverFallback(c),
                    )
                  : _collectionCoverFallback(c),
              const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    stops: [0.4, 1],
                    colors: [Color(0x0014100C), Color(0xE014100C)],
                  ),
                ),
              ),
              Positioned(
                left: 20,
                right: 20,
                bottom: 20,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      'VOL. ${number.toString().padLeft(2, '0')} · '
                      '$count ${count == 1 ? 'STORY' : 'STORIES'}',
                      style: GoogleFonts.ibmPlexMono(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w600,
                        letterSpacing: 1.7,
                        color: Colors.white.withValues(alpha: 0.82),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      c.title.toUpperCase(),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: GoogleFonts.bigShoulders(
                        fontSize: 44,
                        fontWeight: FontWeight.w900,
                        height: 0.9,
                        color: const Color(0xFFF3ECE2),
                      ),
                    ),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            c.subtitle,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: GoogleFonts.dmSerifDisplay(
                              fontSize: 16.5,
                              fontStyle: FontStyle.italic,
                              color: Colors.white,
                            ),
                          ),
                        ),
                        if (showLock) ...[
                          const SizedBox(width: 10),
                          Container(
                            width: 28,
                            height: 28,
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.18),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(Icons.lock_rounded,
                                size: 13, color: Colors.white),
                          ),
                        ],
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
