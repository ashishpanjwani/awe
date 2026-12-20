import 'dart:async';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:awe/bloc/collections_cubit.dart';
import 'package:awe/data/wonder_categories.dart';
import 'package:awe/models/wonder.dart';
import 'package:awe/models/wonder_collection.dart';
import 'package:awe/screens/wonder_reader_screen.dart';
import 'package:awe/services/collection_service.dart';
import 'package:awe/services/premium_service.dart';
import 'package:awe/theme.dart';
import 'package:awe/widgets/wonder_page_tint.dart';

class CollectionDetailScreen extends StatelessWidget {
  final String collectionId;
  const CollectionDetailScreen({super.key, required this.collectionId});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => CollectionsCubit()..loadCollection(collectionId),
      child: Scaffold(
        backgroundColor: AweColors.background,
        body: BlocBuilder<CollectionsCubit, CollectionsState>(
          builder: (context, state) {
            if (state is CollectionDetailLoaded) {
              return _DetailContent(
                collection: state.collection,
                wonders: state.wonders,
              );
            }
            if (state is CollectionsError) {
              return Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Text(
                    'Could not load collection:\n${state.message}',
                    textAlign: TextAlign.center,
                    style: const TextStyle(color: AweColors.textSecondary),
                  ),
                ),
              );
            }
            return const Center(
              child: CircularProgressIndicator(color: AweColors.textPrimary),
            );
          },
        ),
      ),
    );
  }
}

class _DetailContent extends StatefulWidget {
  final WonderCollection collection;
  final List<Wonder> wonders;
  const _DetailContent({required this.collection, required this.wonders});

  @override
  State<_DetailContent> createState() => _DetailContentState();
}

class _DetailContentState extends State<_DetailContent> {
  StreamSubscription<bool>? _premiumSub;
  WonderPageTint _tint = WonderPageTint.fallback;

  /// Its place on the Unearth shelf, 1-based; null until the (cached)
  /// list of collections answers.
  int? _volume;

  // Room the list leaves under its last row so the pinned "Start reading"
  // pill never covers it.
  static const _buttonHeight = 56.0;

  @override
  void initState() {
    super.initState();
    _premiumSub = PremiumService().onPremiumActivated.listen((_) {
      if (mounted) setState(() {});
    });
    // The cover's colour, used sparingly: the volume line and the button.
    WonderPageTint.fromImageUrl(widget.collection.coverImageUrl).then((t) {
      if (mounted) setState(() => _tint = t);
    });
    CollectionService().getCollections().then((all) {
      final i = all.indexWhere((c) => c.id == widget.collection.id);
      if (mounted && i >= 0) setState(() => _volume = i + 1);
    });
  }

  @override
  void dispose() {
    _premiumSub?.cancel();
    super.dispose();
  }

  bool get _isLocked =>
      !widget.collection.isFree && !PremiumService().isPremium;

  /// Story 1 of a locked collection is free to read in full; the others
  /// open as teasers rather than straight to the paywall.
  bool _isTeaser(Wonder wonder) =>
      _isLocked && widget.collection.wonderIds.first != wonder.id;

  void _open(Wonder wonder) {
    Navigator.of(context).pushNamed('/wonder/read/${wonder.id}',
        arguments: _isTeaser(wonder) ? WonderReaderScreen.teaserArg : null);
  }

  @override
  Widget build(BuildContext context) {
    final collection = widget.collection;
    final wonders = widget.wonders;
    final bottomInset = MediaQuery.paddingOf(context).bottom;

    return ColoredBox(
      color: AweColors.background,
      child: Stack(
        children: [
          CustomScrollView(
            slivers: [
              SliverToBoxAdapter(
                child: _TitlePage(
                  collection: collection,
                  wonders: wonders,
                  accent: _tint.story.block,
                  volume: _volume,
                  isLocked: _isLocked,
                ),
              ),
              // The heavy rule the numbered list hangs from
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(22, 40, 22, 0),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'IN THIS COLLECTION',
                        style: GoogleFonts.ibmPlexMono(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w500,
                          letterSpacing: 1.5,
                          color: AweColors.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Container(height: 2, color: AweColors.textPrimary),
                    ],
                  ),
                ),
              ),
              SliverPadding(
                padding: EdgeInsets.fromLTRB(
                    22, 0, 22, _buttonHeight + bottomInset + 40),
                sliver: SliverList(
                  delegate: SliverChildBuilderDelegate(
                    (context, index) => _StoryRow(
                      wonder: wonders[index],
                      index: index,
                      isLocked: _isTeaser(wonders[index]),
                      isFree: _isLocked && !_isTeaser(wonders[index]),
                      isLast: index == wonders.length - 1,
                      onTap: () => _open(wonders[index]),
                    ),
                    childCount: wonders.length,
                  ),
                ),
              ),
            ],
          ),
          // Back: a linen disc on the parchment page
          Positioned(
            top: MediaQuery.paddingOf(context).top + 8,
            left: 12,
            child: GestureDetector(
              onTap: () => Navigator.of(context).pop(),
              child: Container(
                padding: const EdgeInsets.all(10),
                decoration: const BoxDecoration(
                  color: AweColors.surface,
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.arrow_back_ios_new,
                    size: 17, color: AweColors.textPrimary),
              ),
            ),
          ),
          if (wonders.isNotEmpty)
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: _StartReadingBar(
                height: _buttonHeight,
                bottomInset: bottomInset,
                isLocked: _isLocked,
                background: AweColors.background,
                color: _tint.story.block,
                onTap: () => _open(wonders.first),
              ),
            ),
        ],
      ),
    );
  }
}

/// A collection opens like a book's title page, not like a story: on plain
/// parchment, its cover set as a print with two of its stories' photos
/// fanned behind it, so the page shows a set of stories before a word is
/// read. The type is centred beneath, as a title page's is.
class _TitlePage extends StatelessWidget {
  final WonderCollection collection;
  final List<Wonder> wonders;

  /// The cover's colour, kept to the volume line.
  final Color accent;
  final int? volume;
  final bool isLocked;
  const _TitlePage({
    required this.collection,
    required this.wonders,
    required this.accent,
    required this.volume,
    required this.isLocked,
  });

  @override
  Widget build(BuildContext context) {
    final c = collection;
    final count = c.wonderCount;
    final width = MediaQuery.sizeOf(context).width;
    final printWidth = (width * 0.66).clamp(220.0, 340.0);
    final stories = '$count ${count == 1 ? 'STORY' : 'STORIES'}';
    // Photos for the two prints behind the cover: the collection's own
    // stories, after the first (whose photo is often the cover itself).
    final behind = wonders
        .skip(1)
        .map((w) => w.imageUrl)
        .where((u) => u.isNotEmpty && u != c.coverImageUrl)
        .take(2)
        .toList();

    return Padding(
      padding: EdgeInsets.fromLTRB(
          30, MediaQuery.paddingOf(context).top + 70, 30, 0),
      child: Column(
        children: [
          _PrintStack(
            cover: c.coverImageUrl,
            behind: behind,
            category: c.category,
            width: printWidth,
          ),
          const SizedBox(height: 40),
          AnimatedDefaultTextStyle(
            duration: const Duration(milliseconds: 400),
            style: GoogleFonts.ibmPlexMono(
              fontSize: 10.5,
              fontWeight: FontWeight.w600,
              letterSpacing: 1.6,
              color: accent,
            ),
            child: Text(
              volume == null
                  ? stories
                  : 'VOL. ${volume.toString().padLeft(2, '0')} · $stories',
            ),
          ),
          const SizedBox(height: 14),
          Text(
            c.title.toUpperCase(),
            textAlign: TextAlign.center,
            style: GoogleFonts.bigShoulders(
              fontSize: 50,
              fontWeight: FontWeight.w900,
              height: 0.9,
              color: AweColors.textPrimary,
            ),
          ),
          if (c.subtitle.isNotEmpty) ...[
            const SizedBox(height: 14),
            Text(
              c.subtitle,
              textAlign: TextAlign.center,
              style: GoogleFonts.dmSerifDisplay(
                fontSize: 19,
                fontStyle: FontStyle.italic,
                height: 1.35,
                color: AweColors.textBody,
              ),
            ),
          ],
          if (c.description.isNotEmpty) ...[
            const SizedBox(height: 20),
            Text(
              c.description,
              textAlign: TextAlign.center,
              style: GoogleFonts.newsreader(
                fontSize: 16.5,
                height: 1.65,
                color: AweColors.textBody,
              ),
            ),
          ],
          if (isLocked) ...[
            const SizedBox(height: 22),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.lock_rounded,
                    size: 12, color: AweColors.textSecondary),
                const SizedBox(width: 7),
                Text(
                  'PREMIUM · STORY 1 FREE',
                  style: GoogleFonts.ibmPlexMono(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w500,
                    letterSpacing: 1.4,
                    color: AweColors.textSecondary,
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

/// The cover as a print, with up to two more prints tilted out from under
/// it, one each way.
class _PrintStack extends StatelessWidget {
  final String cover;
  final List<String> behind;
  final String category;
  final double width;
  const _PrintStack({
    required this.cover,
    required this.behind,
    required this.category,
    required this.width,
  });

  static const _aspect = 1.25; // 4:5, a print rather than a screen

  @override
  Widget build(BuildContext context) {
    final height = width * _aspect;
    final tilts = [(-0.10, -34.0), (0.09, 34.0)]; // radians, sideways shift

    return SizedBox(
      width: double.infinity,
      height: height + 24,
      child: Stack(
        alignment: Alignment.center,
        clipBehavior: Clip.none,
        children: [
          for (var i = 0; i < behind.length; i++)
            Transform.translate(
              offset: Offset(tilts[i].$2, 10),
              child: Transform.rotate(
                angle: tilts[i].$1,
                child: _print(behind[i], width * 0.92, height * 0.92,
                    dim: true),
              ),
            ),
          _print(cover, width, height),
        ],
      ),
    );
  }

  Widget _print(String url, double w, double h, {bool dim = false}) {
    final color = WonderCategory.fromString(category).color;
    final fallback = DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [color.withValues(alpha: 0.6), color],
        ),
      ),
    );
    return Container(
      width: w,
      height: h,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(16),
        boxShadow: const [
          BoxShadow(
            color: Color(0x404A3525),
            blurRadius: 28,
            offset: Offset(0, 14),
            spreadRadius: -10,
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(16),
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (url.isNotEmpty)
              CachedNetworkImage(
                imageUrl: url,
                fit: BoxFit.cover,
                memCacheWidth: 900,
                placeholder: (_, __) => fallback,
                errorWidget: (_, __, ___) => fallback,
              )
            else
              fallback,
            // The prints underneath sit back a little.
            if (dim) const ColoredBox(color: Color(0x33211D18)),
          ],
        ),
      ),
    );
  }
}

class _StoryRow extends StatelessWidget {
  final Wonder wonder;
  final int index;
  final bool isLocked;

  /// The free story in a locked collection.
  final bool isFree;
  final bool isLast;
  final VoidCallback onTap;
  const _StoryRow({
    required this.wonder,
    required this.index,
    required this.isLocked,
    required this.isFree,
    required this.isLast,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final category = WonderCategory.fromString(wonder.category);
    final country = wonder.place.country;
    final eyebrow = country.isEmpty
        ? category.label.toUpperCase()
        : '${category.label.toUpperCase()} · ${country.toUpperCase()}';
    final ink = isLocked
        ? AweColors.textPrimary.withValues(alpha: 0.5)
        : AweColors.textPrimary;

    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 16),
        decoration: BoxDecoration(
          border: isLast
              ? null
              : const Border(bottom: BorderSide(color: AweColors.divider)),
        ),
        child: Row(
          children: [
            SizedBox(
              width: 58,
              child: Text(
                (index + 1).toString().padLeft(2, '0'),
                style: GoogleFonts.bigShoulders(
                  fontSize: 32,
                  fontWeight: FontWeight.w900,
                  height: 1,
                  color: ink,
                ),
              ),
            ),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 6,
                        height: 6,
                        decoration: BoxDecoration(
                          color: category.color,
                          shape: BoxShape.circle,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          eyebrow,
                          style: GoogleFonts.ibmPlexMono(
                            fontSize: 10,
                            fontWeight: FontWeight.w600,
                            letterSpacing: 1.6,
                            color: category.labelColor,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    wonder.title.toUpperCase(),
                    style: GoogleFonts.bigShoulders(
                      fontSize: 25,
                      fontWeight: FontWeight.w900,
                      height: 0.95,
                      color: ink,
                    ),
                  ),
                  if (wonder.subtitle.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Text(
                      wonder.subtitle,
                      style: GoogleFonts.sourceSans3(
                        fontSize: 15,
                        color: AweColors.textSecondary,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ],
              ),
            ),
            if (isLocked) ...[
              const SizedBox(width: 10),
              const Icon(Icons.lock_outline,
                  size: 18, color: AweColors.navInactive),
            ] else if (isFree) ...[
              const SizedBox(width: 10),
              Text(
                'FREE',
                style: GoogleFonts.ibmPlexMono(
                  fontSize: 10.5,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 1.2,
                  color: const Color(0xFF4F6B4A),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// The pill pinned to the bottom, over a fade of the page so the rows
/// scrolling beneath it soften rather than cut off.
class _StartReadingBar extends StatelessWidget {
  final double height;
  final double bottomInset;
  final bool isLocked;

  /// The page behind the bar, which the fade above it melts into.
  final Color background;

  /// The pill: the collection's own colour, as a story's Keep button is.
  final Color color;
  final VoidCallback onTap;
  const _StartReadingBar({
    required this.height,
    required this.bottomInset,
    required this.isLocked,
    required this.background,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.fromLTRB(20, 32, 20, bottomInset + 12),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          stops: const [0, 0.45],
          colors: [background.withValues(alpha: 0), background],
        ),
      ),
      child: GestureDetector(
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 400),
          height: height,
          decoration: BoxDecoration(
            color: color,
            borderRadius: BorderRadius.circular(height / 2),
          ),
          child: Center(
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  isLocked ? 'Read story 1 free' : 'Start reading',
                  style: GoogleFonts.sourceSans3(
                    fontSize: 17,
                    fontWeight: FontWeight.w600,
                    color: Colors.white,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
