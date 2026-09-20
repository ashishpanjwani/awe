import 'package:cached_network_image/cached_network_image.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:intl/intl.dart';
import 'package:awe/data/wonder_categories.dart';
import 'package:awe/models/kept_wonder_details.dart';
import 'package:awe/models/wonder.dart';
import 'package:awe/services/collection_service.dart';
import 'package:awe/services/wonder_service.dart';
import 'package:awe/services/wonder_user_service.dart';
import 'package:awe/theme.dart';
import 'package:awe/widgets/keep_wonder_sheet.dart';
import 'package:awe/widgets/login_prompt_sheet.dart';
import 'package:awe/widgets/related_wonders.dart';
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
    if (mounted) {
      setState(() {
        _wonder = enriched;
        _isKept = userState.isWonderSaved(enriched.id);
        _keptDetails = userState.keepDetailsFor(enriched.id);
        _keepCount = keepCount;
        _tint = tint;
        _loading = false;
      });
    }
  }

  /// Gates on sign-in, then opens the "Keep this one" sheet — reopening it
  /// pre-filled if this wonder is already kept, so it acts as an edit rather
  /// than a fresh keep.
  Future<void> _onKeepTap() async {
    if (_wonder == null) return;
    final signedIn = await requireLogin(
      context,
      headline: 'Save what moves you',
      body: "Sign in to keep this one and start building your Atlas.",
    );
    if (!signedIn || !mounted) return;
    await showKeepWonderSheet(
      context,
      isEditing: _isKept,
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
            child: CircularProgressIndicator(color: AweColors.accentTeal)),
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

    // Published date from the wonder ID (date key) or createdAt
    final publishedDate = DateTime.tryParse(wonder.id) ?? wonder.createdAt;
    final dateStr =
        DateFormat('d MMMM yyyy').format(publishedDate).toUpperCase();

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
                  _buildHeroImage(wonder),
                  // One continuous fade over the whole photo — barely
                  // touches it up top, only fully resolves near the very
                  // bottom. A flat wash + a short fixed-height fade isn't
                  // enough on a dark photo: a light wash barely lightens
                  // near-black pixels, so the melt only reads as a seam
                  // right at the end. Spanning the whole image and easing
                  // in early gives it room to dissolve gradually instead.
                  Positioned.fill(
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          stops: const [0, 0.45, 0.68, 0.82, 0.92, 1],
                          colors: [
                            _tint.background.withValues(alpha: 0.05),
                            _tint.background.withValues(alpha: 0.08),
                            _tint.background.withValues(alpha: 0.22),
                            _tint.background.withValues(alpha: 0.5),
                            _tint.background.withValues(alpha: 0.8),
                            _tint.background,
                          ],
                        ),
                      ),
                    ),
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
                  // Category/date sit on the fade, where the photo has
                  // already dissolved enough into the tint to stay legible.
                  Positioned(
                    left: 24,
                    bottom: 14,
                    child: Text(
                      '${category.label.toUpperCase()} · $dateStr',
                      style: GoogleFonts.ibmPlexMono(
                        fontSize: 10.5,
                        letterSpacing: 1.4,
                        color: _tint.accent,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          // Title section — below image
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(24, 4, 24, 4),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    wonder.title,
                    style: GoogleFonts.newsreader(
                      fontSize: 36,
                      height: 1.1,
                      color: _tint.title,
                      letterSpacing: -0.3,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    wonder.subtitle,
                    style: GoogleFonts.newsreader(
                      fontSize: 16,
                      fontStyle: FontStyle.italic,
                      height: 1.5,
                      color: _tint.subtitle,
                    ),
                  ),
                  const SizedBox(height: 18),
                  Container(width: 40, height: 2, color: _tint.accent),
                ],
              ),
            ),
          ),
          // Place + coordinates
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(24, 12, 24, 0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${wonder.place.name.toUpperCase()} · ${wonder.place.region.toUpperCase()}, ${wonder.place.country.toUpperCase()}',
                    style: GoogleFonts.ibmPlexMono(
                      fontSize: 10,
                      letterSpacing: 0.3,
                      color: AweColors.textSecondary,
                      height: 1.5,
                    ),
                    maxLines: 2,
                  ),
                  const SizedBox(height: 2),
                  Text(
                    '${wonder.place.lat.toStringAsFixed(2)}°${wonder.place.lat >= 0 ? 'N' : 'S'}, ${wonder.place.lon.toStringAsFixed(2)}°${wonder.place.lon >= 0 ? 'E' : 'W'}',
                    style: GoogleFonts.ibmPlexMono(
                      fontSize: 10,
                      letterSpacing: 0.3,
                      color: AweColors.textSecondary.withValues(alpha: 0.5),
                    ),
                  ),
                ],
              ),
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
                    color: AweColors.sparkBackground,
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
                            color: AweColors.sparkAccent),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        wonder.curiositySpark,
                        style: GoogleFonts.sourceSans3(
                            fontSize: 15.5,
                            height: 1.62,
                            color: const Color(0xFF2C3A42)),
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
              child: WonderActionRow(
                wonder: wonder,
                isKept: _isKept,
                onKeepTap: _onKeepTap,
                globalLikeCount: _keepCount,
                feeling: _keptDetails?.feeling,
                note: _keptDetails?.note,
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
