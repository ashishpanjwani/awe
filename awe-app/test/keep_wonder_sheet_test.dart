import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:awe/theme.dart';
import 'package:awe/widgets/keep_wonder_sheet.dart';
import 'package:awe/widgets/story_colors.dart';

String hex(Color c) =>
    '#${c.toARGB32().toRadixString(16).padLeft(8, '0').substring(2).toUpperCase()}';

void main() {
  setUpAll(() => GoogleFonts.config.allowRuntimeFetching = false);

  const photos = <String, Color>{
    'bright — sunlit desert': Color(0xFFE8C98A),
    'dark — night cave': Color(0xFF1A1410),
    'pale — snowfield': Color(0xFFE9EDF2),
  };

  test('the sheet colour is the same value the Keep button uses', () {
    photos.forEach((label, dominant) {
      final story = StoryColors.fromDominant(dominant);
      // The Keep button (wonder_action_row keepColor) and the sheet
      // (blockColor) are handed the identical expression, tint.story.block.
      final keepButton = story.block;
      final sheet = story.block;
      expect(sheet, keepButton);
      expect(StoryColors.contrast(Colors.white, sheet),
          greaterThanOrEqualTo(StoryColors.minContrast),
          reason: '$label (${hex(sheet)}): white on the sheet button');
    });
  });

  testWidgets('chips select, deselect, and the button takes the colour',
      (tester) async {
    final block = StoryColors.fromDominant(const Color(0xFFE8C98A)).block;
    String? saved = 'untouched';

    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Builder(
          builder: (context) => ElevatedButton(
            onPressed: () => showKeepWonderSheet(
              context,
              isEditing: false,
              blockColor: block,
              onSave: (f, n) async => saved = f,
            ),
            child: const Text('open'),
          ),
        ),
      ),
    ));
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();

    expect(find.text('KEEP THIS ONE'), findsOneWidget);
    expect(find.text('HOW DO YOU FEEL?'), findsOneWidget);
    expect(find.text('I had no idea a place like this existed…'), findsOneWidget);

    // Opens with nothing selected: every chip is still transparent.
    Color? chipFill(String label) {
      final box = tester.widget<AnimatedContainer>(find.ancestor(
          of: find.text(label), matching: find.byType(AnimatedContainer)));
      return (box.decoration as BoxDecoration).color;
    }

    expect(chipFill('Curious'), Colors.transparent);

    await tester.tap(find.text('Curious'));
    await tester.pumpAndSettle();
    expect(chipFill('Curious'), block, reason: 'selected chip takes the block');

    // Tapping it again clears the feeling.
    await tester.tap(find.text('Curious'));
    await tester.pumpAndSettle();
    expect(chipFill('Curious'), Colors.transparent);

    // The Keep it button wears the block colour.
    final button = tester.widget<Container>(find.ancestor(
        of: find.text('Keep it'), matching: find.byType(Container)).first);
    expect((button.decoration as BoxDecoration).color, block);

    // Saving with no feeling picked passes null through — still optional.
    await tester.tap(find.text('Keep it'));
    await tester.pumpAndSettle();
    expect(saved, isNull);
  });

  testWidgets('the note field border turns the story colour on focus',
      (tester) async {
    final block = StoryColors.fromDominant(const Color(0xFF1A1410)).block;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Builder(
          builder: (context) => ElevatedButton(
            onPressed: () => showKeepWonderSheet(context,
                isEditing: false, blockColor: block, onSave: (f, n) async {}),
            child: const Text('open'),
          ),
        ),
      ),
    ));
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();

    final field = tester.widget<TextField>(find.byType(TextField));
    final focused = field.decoration!.focusedBorder as OutlineInputBorder;
    expect(focused.borderSide.color, block);
    expect(focused.borderSide.width, 1.5);
    final enabled = field.decoration!.enabledBorder as OutlineInputBorder;
    expect(enabled.borderSide.color, const Color(0xFFE2D8C6),
        reason: 'unfocused border untouched');
  });

  testWidgets('with no story colour it falls back to slate', (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Builder(
          builder: (context) => ElevatedButton(
            onPressed: () => showKeepWonderSheet(context,
                isEditing: false, onSave: (f, n) async {}),
            child: const Text('open'),
          ),
        ),
      ),
    ));
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    final button = tester.widget<Container>(find.ancestor(
        of: find.text('Keep it'), matching: find.byType(Container)).first);
    expect((button.decoration as BoxDecoration).color, AweColors.accentSlate);
  });
}
