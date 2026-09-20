import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:intl/intl.dart';
import 'package:awe/bloc/wonder_cubit.dart';
import 'package:awe/data/wonder_categories.dart';
import 'package:awe/models/wonder.dart';
import 'package:awe/models/wonder_user_state.dart';
import 'package:awe/theme.dart';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:awe/widgets/keep_wonder_sheet.dart';
import 'package:awe/widgets/login_prompt_sheet.dart';
import 'package:awe/widgets/related_wonders.dart';
import 'package:awe/widgets/wonder_action_row.dart';
import 'package:awe/widgets/wonder_page_tint.dart';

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
                    color: AweColors.accentTeal,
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

/// Gates on sign-in, then opens the "Keep this one" sheet — reopening it
/// pre-filled if this wonder is already kept, so it acts as an edit rather
/// than a fresh keep.
Future<void> _onKeepTap(
    BuildContext context, Wonder wonder, WonderUserState userState) async {
  final cubit = context.read<WonderCubit>();
  final signedIn = await requireLogin(
    context,
    headline: 'Save what moves you',
    body: "Sign in to keep this one and start building your Atlas.",
  );
  if (!signedIn || !context.mounted) return;
  final isKept = userState.isWonderSaved(wonder.id);
  final existing = userState.keepDetailsFor(wonder.id);
  await showKeepWonderSheet(
    context,
    isEditing: isKept,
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
  const _WonderContent(
      {required this.wonder,
      required this.userState,
      required this.globalLikeCount,
      required this.tint});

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
          // Hero — dissolves into the tinted page rather than cutting off
          SliverToBoxAdapter(
            child: SizedBox(
              height: MediaQuery.of(context).size.height * 0.64,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  _buildHeroImage(),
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
                            tint.background.withValues(alpha: 0.05),
                            tint.background.withValues(alpha: 0.08),
                            tint.background.withValues(alpha: 0.22),
                            tint.background.withValues(alpha: 0.5),
                            tint.background.withValues(alpha: 0.8),
                            tint.background,
                          ],
                        ),
                      ),
                    ),
                  ),
                  // Category/date sit on the fade, where the photo has
                  // already dissolved enough into the tint to stay legible.
                  Positioned(
                    left: 24,
                    bottom: 14,
                    child: Text(
                      '${category.label.toUpperCase()} · ${DateFormat('d MMMM yyyy').format(DateTime.now()).toUpperCase()}',
                      style: GoogleFonts.ibmPlexMono(
                        fontSize: 10.5,
                        letterSpacing: 1.4,
                        color: tint.accent,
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
                      color: tint.title,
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
                      color: tint.subtitle,
                    ),
                  ),
                  const SizedBox(height: 18),
                  Container(width: 40, height: 2, color: tint.accent),
                ],
              ),
            ),
          ),
          // Meta row
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(24, 12, 24, 0),
              child: Row(
                children: [
                  Expanded(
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
                        const SizedBox(height: 3),
                        Text(
                          '${wonder.place.lat.toStringAsFixed(2)}°${wonder.place.lat >= 0 ? 'N' : 'S'}, ${wonder.place.lon.toStringAsFixed(2)}°${wonder.place.lon >= 0 ? 'E' : 'W'}',
                          style: GoogleFonts.ibmPlexMono(
                            fontSize: 10,
                            letterSpacing: 0.3,
                            color:
                                AweColors.textSecondary.withValues(alpha: 0.5),
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (userState.currentStreak > 0) ...[
                    const SizedBox(width: 10),
                    Container(
                      padding: const EdgeInsets.symmetric(
                          horizontal: 11, vertical: 5),
                      decoration: BoxDecoration(
                        color: AweColors.streakBackground,
                        borderRadius: BorderRadius.circular(30),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.local_fire_department,
                              size: 13, color: AweColors.streakFlame),
                          const SizedBox(width: 6),
                          Text(
                            '${userState.currentStreak}',
                            style: GoogleFonts.ibmPlexMono(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: AweColors.accentGold,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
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
                          color: AweColors.sparkAccent,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        wonder.curiositySpark,
                        style: GoogleFonts.sourceSans3(
                          fontSize: 15.5,
                          height: 1.62,
                          color: const Color(0xFF2C3A42),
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
              child: WonderActionRow(
                wonder: wonder,
                isKept: isSaved,
                onKeepTap: () => _onKeepTap(context, wonder, userState),
                globalLikeCount: globalLikeCount,
                feeling: userState.keepDetailsFor(wonder.id)?.feeling,
                note: userState.keepDetailsFor(wonder.id)?.note,
              ),
            ),
          ),
          // Related Wonders
          SliverToBoxAdapter(
            child: RelatedWonders(currentWonder: wonder),
          ),
          const SliverPadding(padding: EdgeInsets.only(bottom: 90)),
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
