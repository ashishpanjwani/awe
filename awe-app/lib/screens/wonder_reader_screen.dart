import 'package:cached_network_image/cached_network_image.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:awe/data/wonder_categories.dart';
import 'package:awe/models/kept_wonder_details.dart';
import 'package:awe/models/wonder.dart';
import 'package:awe/services/analytics_service.dart';
import 'package:awe/services/collection_service.dart';
import 'package:awe/services/wonder_service.dart';
import 'package:awe/services/wonder_user_service.dart';
import 'package:awe/theme.dart';
import 'package:awe/widgets/keep_wonder_sheet.dart';
import 'package:awe/widgets/developing_photo.dart';
import 'package:awe/widgets/related_wonders.dart';
import 'package:awe/widgets/story_title_block.dart';
import 'package:awe/widgets/wonder_action_row.dart';
import 'package:awe/widgets/wonder_page_tint.dart';

class WonderReaderScreen extends StatefulWidget {
  final String wonderId;
  final String source;
  const WonderReaderScreen(
      {super.key, required this.wonderId, this.source = 'wonders'});

  @override
  State<WonderReaderScreen> createState() => _WonderReaderScreenState();
}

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
    final keepCount = await WonderUserService().getLikeCount(enriched.id);
    // Resolved before the loading flag clears, so the screen appears
    // already tinted — no color snap once it's on screen.
    final tint = await WonderPageTint.fromImageUrl(enriched.imageUrl);
    final develop = await StoryDevelopLog.claimDevelop(enriched.id);
    if (mounted) {
      setState(() {
        _wonder = enriched;
        _develop = develop;
        _isKept = userState.isWonderSaved(enriched.id);
        _keptDetails = userState.keepDetailsFor(enriched.id);
        _keepCount = keepCount;
        _tint = tint;
        _loading = false;
      });
      AnalyticsService().wonderOpened(enriched.id, source: widget.source);
    }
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
    final storyParagraphs =
        wonder.story.split('\n').where((p) => p.trim().isNotEmpty).toList();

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
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 17),
                    child: Text(
                      storyParagraphs[index],
                      style: GoogleFonts.newsreader(
                          fontSize: 16.5,
                          height: 1.74,
                          color: AweColors.textBody),
                    ),
                  );
                },
                childCount: storyParagraphs.length,
              ),
            ),
          ),
          // Did you know
          if (wonder.curiositySpark.isNotEmpty)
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
