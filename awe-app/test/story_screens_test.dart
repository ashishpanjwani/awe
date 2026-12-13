import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:awe/models/wonder.dart';
import 'package:awe/widgets/developing_photo.dart';
import 'package:awe/widgets/story_colors.dart';
import 'package:awe/widgets/related_wonders.dart';
import 'package:awe/widgets/story_title_block.dart';

final wonder = Wonder(
  id: '2026-09-25',
  category: 'tradition',
  emotion: 'awe',
  title: 'The Shepherds Who Sing to the Mountain',
  subtitle: 'For one week a year, an entire valley answers back.',
  story: 'a\nb',
  curiositySpark: 'spark',
  place: const WonderPlace(
      name: 'Tusheti', country: 'Georgia', region: 'Kakheti',
      lat: -42.42, lon: -45.62),
  createdAt: DateTime.utc(2026, 9, 25),
);

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  testWidgets('title block renders and animates in', (tester) async {
    final colors = StoryColors.fromDominant(const Color(0xFFE8C98A));
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: SingleChildScrollView(
          child: StoryTitleBlock(
              wonder: wonder, colors: colors, animate: true),
        ),
      ),
    ));
    expect(find.text('25 SEPTEMBER 2026'), findsOneWidget);
    expect(find.text('THE SHEPHERDS WHO SING TO THE MOUNTAIN'), findsOneWidget);
    expect(find.text('TUSHETI · KAKHETI, GEORGIA'), findsOneWidget);
    expect(find.text('42.42°S, 45.62°W'), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 1900));
    expect(tester.takeException(), isNull);
  });

  testWidgets('title block at rest when not animating', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: StoryTitleBlock(
            wonder: wonder, colors: StoryColors.fallback, animate: false),
      ),
    ));
    final fade = tester.widget<FadeTransition>(find.byType(FadeTransition).first);
    expect(fade.opacity.value, 1.0);
  });

  testWidgets('photo develops to a clean child', (tester) async {
    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(
        body: DevelopingPhoto(
          develop: true,
          child: ColoredBox(color: Colors.orange),
        ),
      ),
    ));
    expect(find.byType(ImageFiltered), findsOneWidget);
    expect(find.byType(ColorFiltered), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 1700));
    // Finished: no filters left in the tree at all.
    expect(find.byType(ImageFiltered), findsNothing);
    expect(find.byType(ColorFiltered), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('photo skips the develop when already seen today', (tester) async {
    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(
        body: DevelopingPhoto(
          develop: false,
          child: ColoredBox(color: Colors.orange),
        ),
      ),
    ));
    expect(find.byType(ImageFiltered), findsNothing);
    expect(find.byType(ColorFiltered), findsNothing);
  });

  testWidgets('a related-wonder card fits its strip, however long the title',
      (tester) async {
    // 200 x 246 is the card the row scrolls; the longest plausible title
    // must ellipsize inside it rather than overflow the strip.
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Center(
          child: SizedBox(
            height: 246,
            child: ListView(
              scrollDirection: Axis.horizontal,
              children: [
                RelatedWonderCard(
                    onTap: () {},
                    wonder: wonder.copyWith(
                        title: 'The Shepherds Who Sing to the Mountain '
                            'and Wait All Winter for an Answer')),
                RelatedWonderCard(
                    onTap: () {}, wonder: wonder.copyWith(title: 'Sky')),
              ],
            ),
          ),
        ),
      ),
    ));
    await tester.pump();
    expect(tester.takeException(), isNull);
  });
}
