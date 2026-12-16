import 'dart:async';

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
  static const _trailLimit = 12;

  List<Wonder> _trail = [];
  // Total published wonders — not just _trail.length (which is capped at
  // _trailLimit) — used both for the "N WONDERS" header and to number each
  // card ("DAY N") without a day-number field existing on Wonder itself.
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

  /// The whole archive is Premium; free readers get the recent trail above.
  void _openSeeMore(BuildContext context) {
    final isPremium = PremiumService().isPremium;
    Navigator.of(context).pushNamed(isPremium ? '/wonder/past' : '/paywall');
  }

  void _openCollection(BuildContext context, WonderCollection c) {
    if (!c.isFree && !PremiumService().isPremium) {
      Navigator.of(context).pushNamed('/paywall');
    } else {
      Navigator.of(context).pushNamed('/collections/${c.id}');
    }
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
                                // _trail is newest-first, and dayNumber
                                // counts up from the very first wonder ever
                                // published, so the newest (index 0) is the
                                // highest number.
                                dayNumber: _totalWonderCount - index,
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
                          child: PremiumService().isPremium
                              ? _SeeMoreButton(
                                  count: _totalWonderCount,
                                  onTap: () => _openSeeMore(context))
                              : _ArchiveUnlockCard(
                                  count: _totalWonderCount,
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
                      padding: EdgeInsets.fromLTRB(0, 0, 0,
                          MediaQuery.paddingOf(context).bottom + 24),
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
  static const _trailCardHeightCycle = [240.0, 200.0, 220.0, 190.0, 250.0, 210.0];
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
  final int dayNumber;
  final double imageHeight;
  final VoidCallback onTap;
  const _WonderTrailCard({
    required this.wonder,
    required this.dayNumber,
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
                          'DAY $dayNumber',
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
  const _SeeMoreButton({required this.count, required this.onTap});
  final int count;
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
            'See all $count wonders',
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

/// The way into the archive for a free reader: says it's Premium before
/// they tap, and goes to the paywall. Matches the web's Unearth card.
class _ArchiveUnlockCard extends StatelessWidget {
  const _ArchiveUnlockCard({required this.count, required this.onTap});
  final int count;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(22),
        decoration: BoxDecoration(
          color: AweColors.textPrimary,
          // Same corners as the trail cards directly above it.
          borderRadius: BorderRadius.circular(18),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 42,
                  height: 42,
                  decoration: const BoxDecoration(
                    color: AweColors.coral,
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(Icons.lock_rounded,
                      size: 18, color: AweColors.textPrimary),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'PREMIUM · THE ARCHIVE',
                        style: GoogleFonts.ibmPlexMono(
                          fontSize: 11,
                          fontWeight: FontWeight.w500,
                          letterSpacing: 1.5,
                          color: AweColors.background.withValues(alpha: 0.7),
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'SEE ALL $count WONDERS',
                        style: GoogleFonts.bigShoulders(
                          fontSize: 28,
                          fontWeight: FontWeight.w900,
                          height: 0.95,
                          color: AweColors.background,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Every story ever told on Awe, searchable by place and category.',
                        style: GoogleFonts.sourceSans3(
                          fontSize: 14,
                          height: 1.4,
                          color: AweColors.background.withValues(alpha: 0.75),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 18),
            Container(
              height: 46,
              width: double.infinity,
              decoration: BoxDecoration(
                color: AweColors.coral,
                borderRadius: BorderRadius.circular(23),
              ),
              child: Center(
                child: Text(
                  'Unlock with Premium',
                  style: GoogleFonts.sourceSans3(
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                    color: AweColors.textPrimary,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The collections as full-size pages, one volume at a time: swipe
/// sideways, with the neighbours peeking in at the edges and the cover
/// drifting a little slower than the card. Locked volumes carry their own
/// "Unlock with Premium" button. Mirrors the web's numbered volumes.
class _CollectionsSection extends StatefulWidget {
  final List<WonderCollection> collections;
  final ValueChanged<WonderCollection> onOpen;
  const _CollectionsSection({required this.collections, required this.onOpen});

  @override
  State<_CollectionsSection> createState() => _CollectionsSectionState();
}

class _CollectionsSectionState extends State<_CollectionsSection> {
  final _controller = PageController(viewportFraction: 0.84);
  int _page = 0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final collections = widget.collections;
    final isPremium = PremiumService().isPremium;
    final pageWidth = MediaQuery.sizeOf(context).width * 0.84;
    final cardHeight = (pageWidth * 1.62).clamp(420.0, 600.0);

    return Column(
      children: [
        SizedBox(
          height: cardHeight,
          child: PageView.builder(
            controller: _controller,
            itemCount: collections.length,
            onPageChanged: (i) => setState(() => _page = i),
            itemBuilder: (context, i) {
              final c = collections[i];
              return AnimatedBuilder(
                animation: _controller,
                builder: (context, child) {
                  // How far this page is from the centre: 0 when centred,
                  // ±1 one page away. Drives the parallax and the shrink.
                  final page = _controller.hasClients &&
                          _controller.position.haveDimensions
                      ? _controller.page ?? _page.toDouble()
                      : _page.toDouble();
                  final offset = (i - page).clamp(-1.0, 1.0);
                  return Transform.scale(
                    scale: 1 - 0.07 * offset.abs(),
                    child: _CollectionPage(
                      collection: c,
                      number: i + 1,
                      locked: !c.isFree && !isPremium,
                      parallax: offset,
                      onTap: () => widget.onOpen(c),
                    ),
                  );
                },
              );
            },
          ),
        ),
        const SizedBox(height: 18),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            for (var i = 0; i < collections.length; i++)
              AnimatedContainer(
                duration: const Duration(milliseconds: 250),
                curve: Curves.easeOut,
                margin: const EdgeInsets.symmetric(horizontal: 3.5),
                width: i == _page ? 18 : 6,
                height: 6,
                decoration: BoxDecoration(
                  color: i == _page
                      ? AweColors.textPrimary
                      : AweColors.textPrimary.withValues(alpha: 0.25),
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

class _CollectionPage extends StatelessWidget {
  final WonderCollection collection;
  final int number;
  final bool locked;
  final double parallax;
  final VoidCallback onTap;
  const _CollectionPage({
    required this.collection,
    required this.number,
    required this.locked,
    required this.parallax,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final c = collection;
    final fallback = _collectionCoverFallback(c);
    final spine = WonderCategory.fromString(c.category).color;
    final count = c.wonderCount;

    return GestureDetector(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 6),
        child: DecoratedBox(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(22),
            boxShadow: const [
              BoxShadow(
                color: Color(0x404A3525),
                blurRadius: 30,
                offset: Offset(0, 16),
                spreadRadius: -14,
              ),
            ],
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(22),
            child: Stack(
              fit: StackFit.expand,
              children: [
                if (c.coverImageUrl.isNotEmpty)
                  CachedNetworkImage(
                    imageUrl: c.coverImageUrl,
                    fit: BoxFit.cover,
                    // The cover drifts against the swipe for a little depth.
                    alignment: Alignment(parallax * 0.8, 0),
                    memCacheWidth: 1000,
                    placeholder: (_, __) => fallback,
                    errorWidget: (_, __, ___) => fallback,
                  )
                else
                  fallback,
                const DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.bottomCenter,
                      end: Alignment.topCenter,
                      stops: [0.0, 0.5, 1.0],
                      colors: [
                        Color(0xF5211D18),
                        Color(0x73211D18),
                        Color(0x0D211D18),
                      ],
                    ),
                  ),
                ),
                Positioned(
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: 6,
                  child: ColoredBox(color: spine),
                ),
                Positioned(
                  left: 24,
                  top: 20,
                  child: Text(
                    'VOL. ${number.toString().padLeft(2, '0')}',
                    style: GoogleFonts.ibmPlexMono(
                      fontSize: 11,
                      letterSpacing: 1.5,
                      color: AweColors.background.withValues(alpha: 0.9),
                    ),
                  ),
                ),
                Positioned(
                  right: 16,
                  top: 14,
                  child: c.isFree
                      ? _pill('FREE', const Color(0xFF6F8C6A),
                          const Color(0xFF0F0D0B))
                      : locked
                          ? _pill('PREMIUM', AweColors.coral,
                              AweColors.textPrimary,
                              icon: Icons.lock_rounded)
                          : const SizedBox.shrink(),
                ),
                Positioned(
                  left: 24,
                  right: 20,
                  bottom: 22,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        c.title.toUpperCase(),
                        style: GoogleFonts.bigShoulders(
                          fontSize: 40,
                          fontWeight: FontWeight.w900,
                          height: 0.9,
                          color: AweColors.background,
                        ),
                        maxLines: 3,
                        overflow: TextOverflow.ellipsis,
                      ),
                      if (c.subtitle.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        Text(
                          c.subtitle,
                          style: GoogleFonts.dmSerifDisplay(
                            fontSize: 17,
                            fontStyle: FontStyle.italic,
                            color: AweColors.background.withValues(alpha: 0.88),
                          ),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                      const SizedBox(height: 8),
                      Text(
                        '$count ${count == 1 ? 'WONDER' : 'WONDERS'}',
                        style: GoogleFonts.ibmPlexMono(
                          fontSize: 10.5,
                          letterSpacing: 1.2,
                          color: AweColors.background.withValues(alpha: 0.72),
                        ),
                      ),
                      if (locked) ...[
                        const SizedBox(height: 14),
                        Container(
                          height: 48,
                          width: double.infinity,
                          decoration: BoxDecoration(
                            color: AweColors.coral,
                            borderRadius: BorderRadius.circular(24),
                          ),
                          alignment: Alignment.center,
                          child: Text(
                            'Unlock with Premium',
                            style: GoogleFonts.sourceSans3(
                              fontSize: 15,
                              fontWeight: FontWeight.w600,
                              color: AweColors.textPrimary,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _pill(String label, Color bg, Color fg, {IconData? icon}) {
    return Container(
      padding: EdgeInsets.fromLTRB(icon == null ? 11 : 9, 6, 11, 6),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 12, color: fg),
            const SizedBox(width: 5),
          ],
          Text(
            label,
            style: GoogleFonts.ibmPlexMono(
              fontSize: 10.5,
              fontWeight: FontWeight.w500,
              letterSpacing: 1.2,
              color: fg,
            ),
          ),
        ],
      ),
    );
  }
}
