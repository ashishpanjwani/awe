import 'package:cached_network_image/cached_network_image.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:awe/data/wonder_categories.dart';
import 'package:awe/models/kept_wonder_details.dart';
import 'package:awe/models/wonder.dart';
import 'package:awe/services/analytics_service.dart';
import 'package:awe/services/collection_service.dart';
import 'package:awe/services/premium_service.dart';
import 'package:awe/services/wonder_service.dart';
import 'package:awe/services/wonder_user_service.dart';
import 'package:awe/theme.dart';
import 'package:awe/widgets/keep_wonder_sheet.dart';
import 'package:awe/widgets/developing_photo.dart';
import 'package:awe/widgets/related_wonders.dart';
import 'package:awe/widgets/story_title_block.dart';
import 'package:awe/widgets/wonder_action_row.dart';
import 'package:awe/widgets/wonder_page_tint.dart';
import 'package:awe/widgets/photo_credit.dart';

class WonderReaderScreen extends StatefulWidget {
  final String wonderId;
  final String source;

  /// A Premium story shown to a free reader: the photo, the headline and
  /// the opening, fading into the way to read the rest.
  final bool teaser;

  /// Route arguments that open a story as a teaser.
  static const teaserArg = 'teaser';

  const WonderReaderScreen(
      {super.key,
      required this.wonderId,
      this.source = 'wonders',
      this.teaser = false});

  @override
  State<WonderReaderScreen> createState() => _WonderReaderScreenState();
}

const _teaserParagraphs = 1;

class _WonderReaderScreenState extends State<WonderReaderScreen> {
  Wonder? _wonder;
  bool _loading = true;
  bool _isKept = false;
  KeptWonderDetails? _keptDetails;
  // How many people in total have kept this wonder (this reader included,
  // once they have) — shown in the count line under the action row. Unlike
  // daily_wonder_screen.dart, this screen has no WonderCubit/WonderState to
  // source it from, so it's tracked locally like everything else here.
  int _keepCount = 0;
  WonderPageTint _tint = WonderPageTint.fallback;
  // First open of this story today: the photo develops and the masthead
  // animates in. Resolved below, alongside the tint, so the page never
  // renders a frame in the wrong state.
  bool _develop = false;
  bool _teaser = false;

  @override
  void initState() {
    super.initState();
    _loadWonder();
  }

  Future<void> _loadWonder() async {
    Wonder? wonder;
    if (widget.source == 'daily') {
      try {
        final doc = await FirebaseFirestore.instance
            .collection('daily_wonders')
            .doc(widget.wonderId)
            .get();
        if (doc.exists) {
          final data = doc.data()!;
          data['id'] = doc.id;
          if (data['createdAt'] is Timestamp) {
            data['createdAt'] =
                (data['createdAt'] as Timestamp).toDate().toIso8601String();
          }
          data.remove('updatedAt');
          wonder = Wonder.fromJson(data);
        }
      } catch (e) {
        debugPrint('[WonderReader] Daily wonder load error: $e');
      }
    } else {
      wonder = await CollectionService().getWonderById(widget.wonderId);
    }

    if (wonder == null) {
      if (mounted) setState(() => _loading = false);
      return;
    }
    final enriched = await WonderService().enrichWithImage(wonder);
    final userState = await WonderUserService().getState();
    final teaser = widget.teaser ||
        await _isLockedDaily(enriched.id, userState.isWonderSaved(enriched.id));
    final keepCount = await WonderUserService().getLikeCount(enriched.id);
    // Resolved before the loading flag clears, so the screen appears
    // already tinted — no color snap once it's on screen.
    final tint = await WonderPageTint.fromImageUrl(enriched.imageUrl);
    final develop = await StoryDevelopLog.claimDevelop(enriched.id);
    if (mounted) {
      setState(() {
        _wonder = enriched;
        _develop = develop;
        _teaser = teaser;
        _isKept = userState.isWonderSaved(enriched.id);
        _keptDetails = userState.keepDetailsFor(enriched.id);
        _keepCount = keepCount;
        _tint = tint;
        _loading = false;
      });
      if (teaser) {
        AnalyticsService().teaserViewed(enriched.id, source: widget.source);
      } else {
        AnalyticsService().wonderOpened(enriched.id, source: widget.source);
      }
    }
  }

  /// Whether a daily story is Premium for this reader, however they got
  /// here (the archive, Meanwhile Elsewhere, the Atlas). A free reader
  /// reads the newest [CollectionService.freeTrail] in full, and any story
  /// they kept; older ones open as teasers. If the newest can't be
  /// fetched, the story opens in full rather than wrongly locked.
  Future<bool> _isLockedDaily(String id, bool kept) async {
    if (widget.source != 'daily' || kept || PremiumService().isPremium) {
      return false;
    }
    final free = await CollectionService().freeTrailIds();
    return free.isNotEmpty && !free.contains(id);
  }

  /// Opens the "Keep this one" sheet — reopening it pre-filled if this
  /// wonder is already kept, so it acts as an edit rather than a fresh keep.
  Future<void> _onKeepTap() async {
    if (_wonder == null) return;
    await showKeepWonderSheet(
      context,
      isEditing: _isKept,
      blockColor: _tint.story.block,
      initialFeeling: _keptDetails?.feeling,
      initialNote: _keptDetails?.note,
      onSave: (feeling, note) => _keepWonder(feeling: feeling, note: note),
      onRemove: _isKept ? _unkeepWonder : null,
    );
  }

  Future<void> _keepWonder({String? feeling, String? note}) async {
    if (_wonder == null) return;
    await WonderUserService()
        .keepWonder(_wonder!, feeling: feeling, note: note);
    final userState = await WonderUserService().getState();
    final keepCount = await WonderUserService().getLikeCount(_wonder!.id);
    if (mounted) {
      setState(() {
        _isKept = userState.isWonderSaved(_wonder!.id);
        _keptDetails = userState.keepDetailsFor(_wonder!.id);
        _keepCount = keepCount;
      });
    }
  }

  Future<void> _unkeepWonder() async {
    if (_wonder == null) return;
    await WonderUserService().unkeepWonder(_wonder!.id);
    final userState = await WonderUserService().getState();
    final keepCount = await WonderUserService().getLikeCount(_wonder!.id);
    if (mounted) {
      setState(() {
        _isKept = userState.isWonderSaved(_wonder!.id);
        _keptDetails = userState.keepDetailsFor(_wonder!.id);
        _keepCount = keepCount;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(
        backgroundColor: AweColors.background,
        body: Center(
            child: CircularProgressIndicator(color: AweColors.textPrimary)),
      );
    }
    if (_wonder == null) {
      return Scaffold(
        backgroundColor: AweColors.background,
        appBar: AppBar(),
        body: Center(
          child: Text('Wonder not found',
              style: GoogleFonts.sourceSans3(color: AweColors.textSecondary)),
        ),
      );
    }

    final wonder = _wonder!;
    final category = WonderCategory.fromString(wonder.category);
    final allParagraphs =
        wonder.story.split('\n').where((p) => p.trim().isNotEmpty).toList();
    final teaser = _teaser;
    final storyParagraphs =
        teaser ? allParagraphs.take(_teaserParagraphs).toList() : allParagraphs;

    return Scaffold(
      backgroundColor: _tint.background,
      body: CustomScrollView(
        slivers: [
          // Hero — full-bleed, no overlay
          SliverToBoxAdapter(
            child: SizedBox(
              height: MediaQuery.of(context).size.height * 0.64,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  DevelopingPhoto(
                    develop: _develop,
                    child: _buildHeroImage(wonder),
                  ),
                  PhotoCredit(attribution: wonder.imageAttribution),
                  // Back button — top left
                  Positioned(
                    top: MediaQuery.of(context).padding.top + 8,
                    left: 12,
                    child: GestureDetector(
                      onTap: () => Navigator.of(context).pop(),
                      child: Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: Colors.black.withValues(alpha: 0.35),
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(Icons.arrow_back_ios_new,
                            size: 18, color: Colors.white),
                      ),
                    ),
                  ),
                  // Category pill. The hero has no wash over it any more,
                  // so the label carries its own scrim rather than leaning
                  // on the photo. The date used to sit here too — the title
                  // block's date line has it now, so this doesn't repeat it.
                  Positioned(
                    left: 18,
                    bottom: 16,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 12, vertical: 7),
                      decoration: ShapeDecoration(
                        color: Colors.black.withValues(alpha: 0.45),
                        shape: const StadiumBorder(),
                      ),
                      child: Text(
                        category.label.toUpperCase(),
                        style: GoogleFonts.ibmPlexMono(
                          fontSize: 10,
                          fontWeight: FontWeight.w600,
                          letterSpacing: 1.6,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          // Title block — the masthead, on this story's own colour
          SliverToBoxAdapter(
            child: StoryTitleBlock(
              wonder: wonder,
              colors: _tint.story,
              animate: _develop,
            ),
          ),
          // Story body
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(28, 24, 28, 8),
            sliver: SliverList(
              delegate: SliverChildBuilderDelegate(
                (context, index) {
                  if (index >= storyParagraphs.length) return null;
                  final text = Text(
                    storyParagraphs[index],
                    style: GoogleFonts.newsreader(
                        fontSize: 16.5,
                        height: 1.74,
                        color: AweColors.textBody),
                  );
                  final fades = teaser && index == storyParagraphs.length - 1;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 17),
                    // A teaser's last paragraph dissolves into the page.
                    child: fades
                        ? ShaderMask(
                            blendMode: BlendMode.dstIn,
                            shaderCallback: (rect) => const LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              stops: [0.25, 1.0],
                              colors: [Colors.black, Colors.transparent],
                            ).createShader(rect),
                            child: text,
                          )
                        : text,
                  );
                },
                childCount: storyParagraphs.length,
              ),
            ),
          ),
          if (teaser)
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(24, 4, 24, 40),
              sliver: SliverToBoxAdapter(
                child: _TeaserGate(
                  color: _tint.story.block,
                  onUnlock: () {
                    AnalyticsService()
                        .teaserUnlockClick(wonder.id, source: widget.source);
                    Navigator.of(context)
                        .pushNamed('/paywall', arguments: 'teaser');
                  },
                ),
              ),
            ),
          // Did you know
          if (!teaser && wonder.curiositySpark.isNotEmpty)
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(28, 16, 28, 28),
              sliver: SliverToBoxAdapter(
                child: Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    color: _tint.story.soft,
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '✦ DID YOU KNOW',
                        style: GoogleFonts.ibmPlexMono(
                            fontSize: 11,
                            letterSpacing: 1.5,
                            color: _tint.story.deep),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        wonder.curiositySpark,
                        style: GoogleFonts.sourceSans3(
                            fontSize: 15.5,
                            height: 1.62,
                            color: _tint.story.deep),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          // Actions
          if (!teaser)
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
              sliver: SliverToBoxAdapter(
                child: LogWhenSeen(
                  onSeen: () => AnalyticsService().storyFinished(wonder.id),
                  child: WonderActionRow(
                    wonder: wonder,
                    keepColor: _tint.story.block,
                    isKept: _isKept,
                    onKeepTap: _onKeepTap,
                    globalLikeCount: _keepCount,
                    feeling: _keptDetails?.feeling,
                    note: _keptDetails?.note,
                  ),
                ),
              ),
            ),
          // Related Wonders
          if (!teaser)
            SliverToBoxAdapter(
              child: RelatedWonders(currentWonder: wonder),
            ),
          const SliverPadding(padding: EdgeInsets.only(bottom: 30)),
        ],
      ),
    );
  }

  Widget _buildHeroImage(Wonder wonder) {
    if (wonder.imageUrl.isNotEmpty) {
      return CachedNetworkImage(
        imageUrl: wonder.imageUrl,
        fit: BoxFit.cover,
        errorWidget: (_, __, ___) => _buildGradient(wonder),
      );
    }
    return _buildGradient(wonder);
  }

  Widget _buildGradient(Wonder wonder) {
    final category = WonderCategory.fromString(wonder.category);
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            category.color.withValues(alpha: 0.4),
            AweColors.accentSlate
          ],
        ),
      ),
    );
  }
}

/// Where a teaser stops: the rest of the story is a Premium read. Matches
/// the web's TeaserGate.
class _TeaserGate extends StatelessWidget {
  final Color color;
  final VoidCallback onUnlock;
  const _TeaserGate({required this.color, required this.onUnlock});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(18),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.15),
              shape: BoxShape.circle,
            ),
            child:
                const Icon(Icons.lock_outline, size: 18, color: Colors.white),
          ),
          const SizedBox(height: 18),
          Text(
            'PREMIUM STORY',
            style: GoogleFonts.ibmPlexMono(
              fontSize: 11,
              fontWeight: FontWeight.w500,
              letterSpacing: 1.5,
              color: Colors.white.withValues(alpha: 0.8),
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'THE REST OF THIS STORY IS WAITING',
            style: GoogleFonts.bigShoulders(
              fontSize: 30,
              fontWeight: FontWeight.w900,
              height: 0.92,
              color: Colors.white,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            'Read every story ever told on Awe, and all the collections, with Premium.',
            style: GoogleFonts.sourceSans3(
              fontSize: 15,
              height: 1.5,
              color: Colors.white.withValues(alpha: 0.85),
            ),
          ),
          const SizedBox(height: 20),
          GestureDetector(
            onTap: onUnlock,
            child: Container(
              height: 48,
              padding: const EdgeInsets.symmetric(horizontal: 26),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(24),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    'Keep reading with Premium',
                    style: GoogleFonts.sourceSans3(
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                      color: AweColors.textPrimary,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
