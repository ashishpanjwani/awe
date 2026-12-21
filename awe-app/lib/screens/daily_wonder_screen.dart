import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:awe/bloc/wonder_cubit.dart';
import 'package:awe/data/wonder_categories.dart';
import 'package:awe/models/wonder.dart';
import 'package:awe/models/wonder_user_state.dart';
import 'package:awe/services/analytics_service.dart';
import 'package:awe/theme.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:awe/widgets/keep_wonder_sheet.dart';
import 'package:awe/widgets/developing_photo.dart';
import 'package:awe/widgets/related_wonders.dart';
import 'package:awe/widgets/story_title_block.dart';
import 'package:awe/widgets/wonder_action_row.dart';
import 'package:awe/widgets/wonder_page_tint.dart';
import 'package:awe/widgets/photo_credit.dart';

class DailyWonderScreen extends StatelessWidget {
  const DailyWonderScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => WonderCubit()..loadTodayWonder(),
      child: const _DailyWonderView(),
    );
  }
}

class _DailyWonderView extends StatelessWidget {
  const _DailyWonderView();

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<WonderCubit, WonderState>(
      builder: (context, state) {
        if (state is WonderLoaded) {
          return _WonderContent(
            wonder: state.wonder,
            userState: state.userState,
            globalLikeCount: state.globalLikeCount,
            tint: state.tint,
            develop: state.shouldDevelop,
          );
        }
        if (state is WonderError) {
          return Scaffold(
            backgroundColor: AweColors.background,
            body: Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.auto_awesome,
                      size: 48,
                      color: AweColors.textSecondary.withValues(alpha: 0.4)),
                  const SizedBox(height: 16),
                  Text('Couldn\'t load today\'s wonder',
                      style: GoogleFonts.sourceSans3(
                          color: AweColors.textSecondary)),
                  const SizedBox(height: 12),
                  TextButton(
                    onPressed: () => context
                        .read<WonderCubit>()
                        .loadTodayWonder(refresh: true),
                    child: const Text('Try again'),
                  ),
                ],
              ),
            ),
          );
        }
        return Scaffold(
          backgroundColor: AweColors.background,
          body: Center(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                SizedBox(
                  width: 24,
                  height: 24,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: AweColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 16),
                Text(
                  'Discovering today\'s wonder...',
                  style: GoogleFonts.ibmPlexMono(
                    fontSize: 12,
                    letterSpacing: 0.5,
                    color: AweColors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

/// Opens the "Keep this one" sheet — reopening it pre-filled if this wonder
/// is already kept, so it acts as an edit rather than a fresh keep.
Future<void> _onKeepTap(BuildContext context, Wonder wonder,
    WonderUserState userState, Color blockColor) async {
  final cubit = context.read<WonderCubit>();
  final isKept = userState.isWonderSaved(wonder.id);
  final existing = userState.keepDetailsFor(wonder.id);
  await showKeepWonderSheet(
    context,
    isEditing: isKept,
    blockColor: blockColor,
    initialFeeling: existing?.feeling,
    initialNote: existing?.note,
    onSave: (feeling, note) =>
        cubit.keepWonder(wonder, feeling: feeling, note: note),
    onRemove: isKept ? () => cubit.unkeepWonder(wonder.id) : null,
  );
}

class _WonderContent extends StatelessWidget {
  final Wonder wonder;
  final WonderUserState userState;
  final int globalLikeCount;
  final WonderPageTint tint;

  /// First open of this story today: the photo develops and the masthead
  /// animates in. See [StoryDevelopLog].
  final bool develop;

  const _WonderContent(
      {required this.wonder,
      required this.userState,
      required this.globalLikeCount,
      required this.tint,
      required this.develop});

  @override
  Widget build(BuildContext context) {
    final category = WonderCategory.fromString(wonder.category);
    final isSaved = userState.isWonderSaved(wonder.id);
    final storyParagraphs =
        wonder.story.split('\n').where((p) => p.trim().isNotEmpty).toList();

    return Scaffold(
      backgroundColor: tint.background,
      body: CustomScrollView(
        slivers: [
          // Hero — full-bleed, ending on a clean edge against the title block
          SliverToBoxAdapter(
            child: SizedBox(
              height: MediaQuery.of(context).size.height * 0.64,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  DevelopingPhoto(
                    develop: develop,
                    child: _buildHeroImage(),
                  ),
                  PhotoCredit(attribution: wonder.imageAttribution),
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
              colors: tint.story,
              animate: develop,
            ),
          ),
          // Story body
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(28, 24, 28, 8),
            sliver: SliverList(
              delegate: SliverChildBuilderDelegate(
                (context, index) {
                  if (index >= storyParagraphs.length) return null;
                  final para = storyParagraphs[index];
                  if (index == 0) {
                    return Padding(
                      padding: const EdgeInsets.only(bottom: 17),
                      child: Text(
                        para,
                        style: GoogleFonts.newsreader(
                          fontSize: 16.5,
                          height: 1.74,
                          color: AweColors.textBody,
                        ),
                      ),
                    );
                  }
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 17),
                    child: Text(
                      para,
                      style: GoogleFonts.newsreader(
                        fontSize: 16.5,
                        height: 1.74,
                        color: AweColors.textBody,
                      ),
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
                    color: tint.story.soft,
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
                          color: tint.story.deep,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        wonder.curiositySpark,
                        style: GoogleFonts.sourceSans3(
                          fontSize: 15.5,
                          height: 1.62,
                          color: tint.story.deep,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          // Actions
          SliverPadding(
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 34),
            sliver: SliverToBoxAdapter(
              child: LogWhenSeen(
                onSeen: () => AnalyticsService().storyFinished(wonder.id),
                child: WonderActionRow(
                  wonder: wonder,
                  keepColor: tint.story.block,
                  isKept: isSaved,
                  onKeepTap: () =>
                      _onKeepTap(context, wonder, userState, tint.story.block),
                  globalLikeCount: globalLikeCount,
                  feeling: userState.keepDetailsFor(wonder.id)?.feeling,
                  note: userState.keepDetailsFor(wonder.id)?.note,
                ),
              ),
            ),
          ),
          // Related Wonders
          SliverToBoxAdapter(
            child: RelatedWonders(currentWonder: wonder),
          ),
          // Inside the shell's extendBody, padding.bottom is the nav bar's
          // full height (safe-area inset included), so this clears it on
          // any phone.
          SliverPadding(
              padding: EdgeInsets.only(
                  bottom: MediaQuery.paddingOf(context).bottom + 16)),
        ],
      ),
    );
  }

  Widget _buildHeroImage() {
    if (wonder.imageUrl.isNotEmpty) {
      return CachedNetworkImage(
        imageUrl: wonder.imageUrl,
        fit: BoxFit.cover,
        errorWidget: (_, __, ___) => _buildHeroGradient(),
      );
    }
    return _buildHeroGradient();
  }

  Widget _buildHeroGradient() {
    final category = WonderCategory.fromString(wonder.category);
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            category.color.withValues(alpha: 0.4),
            AweColors.accentSlate,
          ],
        ),
      ),
    );
  }
}
