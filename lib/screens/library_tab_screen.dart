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

  void _openSeeMore(BuildContext context) {
    // Paywall gate temporarily disabled — Ashish wants direct access to the
    // redesigned Past Wonders screen for now. Re-enable by restoring the
    // isPremium check below.
    // final isPremium = PremiumService().isPremium;
    // Navigator.of(context).pushNamed(isPremium ? '/wonder/past' : '/paywall');
    Navigator.of(context).pushNamed('/wonder/past');
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: _loading
            ? const Center(
                child: CircularProgressIndicator(color: AweColors.accentTeal))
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
                              color: const Color(0xFFA08A64),
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            'Your world\nof wonder',
                            style: GoogleFonts.newsreader(
                              fontSize: 28,
                              height: 1.1,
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
                              'Wonder Trail',
                              style: GoogleFonts.newsreader(
                                fontSize: 20,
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
                          child: _SeeMoreButton(
                              onTap: () => _openSeeMore(context)),
                        ),
                      ),
                  ],

                  // Collections section
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(20, 28, 20, 14),
                      child: Row(
                        children: [
                          Text(
                            'Collections',
                            style: GoogleFonts.newsreader(
                              fontSize: 20,
                              color: AweColors.textPrimary,
                            ),
                          ),
                          const Spacer(),
                          Text(
                            '${_collections.length} SETS',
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
                  SliverPadding(
                    padding: const EdgeInsets.fromLTRB(20, 0, 20, 90),
                    sliver: SliverList(
                      delegate: SliverChildBuilderDelegate(
                        (context, index) {
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 16),
                            child: _CollectionCard(
                              collection: _collections[index],
                              onTap: () {
                                final c = _collections[index];
                                if (!c.isFree && !PremiumService().isPremium) {
                                  Navigator.of(context).pushNamed('/paywall');
                                } else {
                                  Navigator.of(context)
                                      .pushNamed('/collections/${c.id}');
                                }
                              },
                            ),
                          );
                        },
                        childCount: _collections.length,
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
  static const _trailCardHeightCycle = [190.0, 150.0, 170.0, 140.0, 200.0, 160.0];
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
                      wonder.title,
                      style: GoogleFonts.newsreader(
                        fontSize: 16,
                        height: 1.2,
                        fontWeight: FontWeight.w600,
                        color: Colors.white,
                      ),
                      maxLines: 2,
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
          color: AweColors.accentSlate.withValues(alpha: 0.07),
          borderRadius: BorderRadius.circular(25),
          border: Border.all(color: const Color(0xFFECE3D4)),
        ),
        child: Center(
          child: Text(
            'See More',
            style: GoogleFonts.sourceSans3(
              fontSize: 14,
              fontWeight: FontWeight.w600,
              color: AweColors.accentSlate,
            ),
          ),
        ),
      ),
    );
  }
}

class _CollectionCard extends StatelessWidget {
  final WonderCollection collection;
  final VoidCallback onTap;
  const _CollectionCard({required this.collection, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final category = WonderCategory.fromString(collection.category);
    final hasCover = collection.coverImageUrl.isNotEmpty;

    return GestureDetector(
      onTap: onTap,
      child: Container(
        height: 160,
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(22),
          gradient: hasCover
              ? null
              : LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [
                    category.color.withValues(alpha: 0.3),
                    category.color.withValues(alpha: 0.8),
                    category.color,
                  ],
                ),
          boxShadow: [
            BoxShadow(
              color: category.color.withValues(alpha: 0.2),
              blurRadius: 24,
              offset: const Offset(0, 10),
            ),
          ],
        ),
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (hasCover)
              CachedNetworkImage(
                imageUrl: collection.coverImageUrl,
                fit: BoxFit.cover,
                memCacheWidth: 600,
                placeholder: (context, url) => const SizedBox.shrink(),
              ),
            Container(
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [Color(0x2014101E), Color(0xB014101E)],
                ),
              ),
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 10, vertical: 5),
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.2),
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(
                              color: Colors.white.withValues(alpha: 0.3)),
                        ),
                        child: Text(
                          '${collection.wonderCount} wonders',
                          style: GoogleFonts.ibmPlexMono(
                            fontSize: 10,
                            fontWeight: FontWeight.w600,
                            letterSpacing: 0.5,
                            color: Colors.white,
                          ),
                        ),
                      ),
                      const Spacer(),
                      if (collection.isFree)
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 10, vertical: 5),
                          decoration: BoxDecoration(
                            color:
                                const Color(0xFF6F8C6A).withValues(alpha: 0.9),
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Text(
                            'FREE',
                            style: GoogleFonts.ibmPlexMono(
                              fontSize: 9,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.8,
                              color: Colors.white,
                            ),
                          ),
                        )
                      else
                        Icon(Icons.lock_outline,
                            size: 18,
                            color: Colors.white.withValues(alpha: 0.7)),
                    ],
                  ),
                  const Spacer(),
                  Text(
                    collection.title,
                    style: GoogleFonts.newsreader(
                      fontSize: 24,
                      height: 1.1,
                      color: Colors.white,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    collection.subtitle,
                    style: GoogleFonts.sourceSans3(
                      fontSize: 13,
                      color: Colors.white.withValues(alpha: 0.75),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
