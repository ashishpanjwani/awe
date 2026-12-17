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
import 'package:awe/services/premium_service.dart';
import 'package:awe/theme.dart';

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

  // Room the list leaves under its last row so the pinned "Start reading"
  // pill never covers it.
  static const _buttonHeight = 56.0;

  @override
  void initState() {
    super.initState();
    _premiumSub = PremiumService().onPremiumActivated.listen((_) {
      if (mounted) setState(() {});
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

    return Stack(
      children: [
        CustomScrollView(
          slivers: [
            SliverToBoxAdapter(
              child: _Hero(collection: collection),
            ),
            // Description, then the heavy rule the numbered list hangs from
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(22, 26, 22, 0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (collection.description.isNotEmpty) ...[
                      _PullQuote(text: collection.description),
                      const SizedBox(height: 22),
                    ],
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
        // Back — a cream disc that reads on any cover photo
        Positioned(
          top: MediaQuery.paddingOf(context).top + 8,
          left: 16,
          child: GestureDetector(
            onTap: () => Navigator.of(context).pop(),
            child: Container(
              width: 40,
              height: 40,
              decoration: const BoxDecoration(
                color: AweColors.background,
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
              onTap: () => _open(wonders.first),
            ),
          ),
      ],
    );
  }
}

/// The cover photo with the collection's title set over its lower edge.
class _Hero extends StatelessWidget {
  final WonderCollection collection;
  const _Hero({required this.collection});

  @override
  Widget build(BuildContext context) {
    final category = WonderCategory.fromString(collection.category);
    final fallback = DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            category.color.withValues(alpha: 0.6),
            category.color,
          ],
        ),
      ),
    );

    return SizedBox(
      height: MediaQuery.sizeOf(context).height * 0.38,
      child: Stack(
        fit: StackFit.expand,
        children: [
          if (collection.coverImageUrl.isNotEmpty)
            CachedNetworkImage(
              imageUrl: collection.coverImageUrl,
              fit: BoxFit.cover,
              placeholder: (_, __) => fallback,
              errorWidget: (_, __, ___) => fallback,
            )
          else
            fallback,
          // Only the lower half is washed, enough to carry white type
          const DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                stops: [0.35, 1.0],
                colors: [Color(0x00000000), Color(0xB3000000)],
              ),
            ),
          ),
          Positioned(
            left: 22,
            right: 22,
            bottom: 22,
            child: Text(
              collection.title.toUpperCase(),
              style: GoogleFonts.bigShoulders(
                fontSize: 50,
                fontWeight: FontWeight.w900,
                height: 0.88,
                color: Colors.white,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// The collection's line, set as a pull-quote off a heavy ink bar.
class _PullQuote extends StatelessWidget {
  final String text;
  const _PullQuote({required this.text});

  @override
  Widget build(BuildContext context) {
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(width: 3, color: AweColors.textPrimary),
          const SizedBox(width: 18),
          Expanded(
            child: Text(
              text,
              style: GoogleFonts.dmSerifDisplay(
                fontSize: 20,
                fontStyle: FontStyle.italic,
                height: 1.4,
                color: AweColors.textPrimary,
              ),
            ),
          ),
        ],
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

/// The ink pill pinned to the bottom, over a parchment fade so the rows
/// scrolling beneath it soften rather than cut off.
class _StartReadingBar extends StatelessWidget {
  final double height;
  final double bottomInset;
  final bool isLocked;
  final VoidCallback onTap;
  const _StartReadingBar({
    required this.height,
    required this.bottomInset,
    required this.isLocked,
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
          colors: [
            AweColors.background.withValues(alpha: 0),
            AweColors.background,
          ],
        ),
      ),
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          height: height,
          decoration: BoxDecoration(
            color: AweColors.textPrimary,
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
