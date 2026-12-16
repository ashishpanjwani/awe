import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:awe/data/wonder_categories.dart';
import 'package:awe/models/wonder.dart';
import 'package:awe/services/wonder_service.dart';
import 'package:awe/theme.dart';
import 'package:awe/widgets/story_colors.dart';

class RelatedWonders extends StatefulWidget {
  final Wonder currentWonder;
  const RelatedWonders({super.key, required this.currentWonder});

  @override
  State<RelatedWonders> createState() => _RelatedWondersState();
}

class _RelatedWondersState extends State<RelatedWonders> {
  List<Wonder>? _related;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final results =
        await WonderService().getRelatedWonders(widget.currentWonder);
    if (mounted) setState(() => _related = results);
  }

  @override
  Widget build(BuildContext context) {
    if (_related == null) return const SizedBox.shrink();
    if (_related!.isEmpty) return const SizedBox.shrink();

    return Padding(
      padding: const EdgeInsets.only(top: 4),
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 28),
            child: Align(
              alignment: Alignment.centerLeft,
              child: Text(
                'MEANWHILE, ELSEWHERE',
                style: GoogleFonts.bigShoulders(
                  fontSize: 30,
                  fontWeight: FontWeight.w900,
                  color: AweColors.textPrimary,
                ),
              ),
            ),
          ),
          const SizedBox(height: 16),
          SizedBox(
            // 150 of photo over a colour strip that can't go below 96.
            height: 246,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 28),
              itemCount: _related!.length,
              separatorBuilder: (_, __) => const SizedBox(width: 14),
              itemBuilder: (context, index) {
                final w = _related![index];
                return RelatedWonderCard(
                  wonder: w,
                  onTap: () =>
                      Navigator.of(context).pushNamed('/wonder/daily/${w.id}'),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

/// One card in the row: the wonder's photo over a strip in that wonder's
/// own colours. Public so its fit inside the row's fixed height can be
/// tested without standing up a WonderService.
class RelatedWonderCard extends StatefulWidget {
  final Wonder wonder;
  final VoidCallback onTap;
  const RelatedWonderCard(
      {super.key, required this.wonder, required this.onTap});

  @override
  State<RelatedWonderCard> createState() => RelatedWonderCardState();
}

class RelatedWonderCardState extends State<RelatedWonderCard> {
  // Each card wears its own story's colours, read from its own photograph —
  // not the colours of the story being read. So the row reads as a shelf of
  // other days rather than a block of today.
  StoryColors _colors = StoryColors.fallback;

  @override
  void initState() {
    super.initState();
    _loadColors();
  }

  Future<void> _loadColors() async {
    final colors = await StoryColors.fromImageUrl(widget.wonder.imageUrl);
    if (mounted) setState(() => _colors = colors);
  }

  @override
  Widget build(BuildContext context) {
    final wonder = widget.wonder;
    final cat = WonderCategory.fromString(wonder.category);
    final hasImage = wonder.imageUrl.isNotEmpty;

    return GestureDetector(
      onTap: widget.onTap,
      child: SizedBox(
        width: 200,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                height: 150,
                decoration: BoxDecoration(
                  gradient: hasImage
                      ? null
                      : LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [
                            cat.color.withValues(alpha: 0.35),
                            cat.color.withValues(alpha: 0.9),
                          ],
                        ),
                  image: hasImage
                      ? DecorationImage(
                          image: CachedNetworkImageProvider(wonder.imageUrl),
                          fit: BoxFit.cover,
                        )
                      : null,
                ),
              ),
              Expanded(
                child: Container(
                  width: double.infinity,
                  constraints: const BoxConstraints(minHeight: 96),
                  color: _colors.block,
                  padding: const EdgeInsets.fromLTRB(13, 12, 13, 14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${cat.label.toUpperCase()} · '
                        '${wonder.place.country.toUpperCase()}',
                        style: GoogleFonts.ibmPlexMono(
                          fontSize: 9.5,
                          fontWeight: FontWeight.w500,
                          letterSpacing: 1.0,
                          color: Colors.white,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 7),
                      // Two lines is what the 96px strip holds at this size;
                      // a longer title ellipsizes rather than pushing the
                      // card past the height the row scrolls at.
                      Text(
                        wonder.title.toUpperCase(),
                        style: GoogleFonts.bigShoulders(
                          fontSize: 23,
                          fontWeight: FontWeight.w900,
                          height: 0.95,
                          color: _colors.cream,
                        ),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
