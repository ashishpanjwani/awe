import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:awe/theme.dart';
import 'package:awe/widgets/developing_photo.dart';
import 'package:awe/widgets/story_colors.dart';

/// Every pairing the story palette actually puts text on: white and cream
/// on the title block (and the Keep button, and the related-wonder strips),
/// and deep on the soft "did you know" panel.
void expectLegible(String label, StoryColors c) {
  expect(StoryColors.contrast(Colors.white, c.block),
      greaterThanOrEqualTo(StoryColors.minContrast),
      reason: '$label: white on block');
  expect(StoryColors.contrast(c.cream, c.block),
      greaterThanOrEqualTo(StoryColors.minContrast),
      reason: '$label: cream on block');
  expect(StoryColors.contrast(c.deep, c.soft),
      greaterThanOrEqualTo(StoryColors.minContrast),
      reason: '$label: deep on soft');
}

void main() {
  group('StoryColors', () {
    // The three the brief calls for, as the photos' dominant colours.
    const photos = <String, Color>{
      'bright — sunlit desert': Color(0xFFE8C98A),
      'dark — night cave': Color(0xFF1A1410),
      'pale — snowfield': Color(0xFFE9EDF2),
    };

    photos.forEach((label, dominant) {
      test('$label is legible',
          () => expectLegible(label, StoryColors.fromDominant(dominant)));
    });

    test('every hue, saturation and lightness is legible', () {
      for (var r = 0; r <= 255; r += 15) {
        for (var g = 0; g <= 255; g += 15) {
          for (var b = 0; b <= 255; b += 15) {
            final dominant = Color.fromARGB(255, r, g, b);
            expectLegible('#${dominant.toARGB32().toRadixString(16)}',
                StoryColors.fromDominant(dominant));
          }
        }
      }
    });

    test('a greyscale photo stays grey rather than inventing a hue', () {
      final grey = StoryColors.fromDominant(const Color(0xFFBFBFBF));
      expect(HSLColor.fromColor(grey.block).saturation, lessThan(0.06));
      expect(HSLColor.fromColor(grey.cream).saturation, lessThan(0.06));
    });

    test('the block carries the photo\'s hue', () {
      // A clearly blue photo must not come back warm.
      final blue = StoryColors.fromDominant(const Color(0xFF3F6FA8));
      final hue = HSLColor.fromColor(blue.block).hue;
      expect(hue, closeTo(HSLColor.fromColor(const Color(0xFF3F6FA8)).hue, 1));
    });

    test('soft is near-white and deep is dark', () {
      final c = StoryColors.fromDominant(const Color(0xFF7B5C3A));
      expect(HSLColor.fromColor(c.soft).lightness, greaterThan(0.9));
      expect(HSLColor.fromColor(c.deep).lightness, lessThan(0.3));
    });
  });

  group('StoryDevelopLog', () {
    test('a story develops once, then not again the same day', () async {
      SharedPreferences.setMockInitialValues({});
      expect(await StoryDevelopLog.claimDevelop('2026-09-25'), isTrue);
      expect(await StoryDevelopLog.claimDevelop('2026-09-25'), isFalse);
      expect(await StoryDevelopLog.claimDevelop('2026-09-25'), isFalse);
    });

    test('stories are tracked independently', () async {
      SharedPreferences.setMockInitialValues({});
      expect(await StoryDevelopLog.claimDevelop('2026-09-25'), isTrue);
      expect(await StoryDevelopLog.claimDevelop('2026-09-24'), isTrue);
      expect(await StoryDevelopLog.claimDevelop('2026-09-25'), isFalse);
    });

    test('yesterday\'s record does not suppress today\'s develop', () async {
      SharedPreferences.setMockInitialValues({
        'story_develop_day': '2000-01-01',
        'story_develop_ids': <String>['2026-09-25'],
      });
      expect(await StoryDevelopLog.claimDevelop('2026-09-25'), isTrue);
      expect(await StoryDevelopLog.claimDevelop('2026-09-25'), isFalse);
    });
  });

  group('bottom nav contrast', () {
    // The light bar is pure white and its active pill is a solid fill, so
    // both the unselected icons and the white-on-pill label have a fixed
    // backdrop to clear — unlike the Awe pill, whose fill is a story colour
    // and is covered by the StoryColors cases above.
    test('inactive icons clear 4.5:1 on the white bar', () {
      expect(StoryColors.contrast(AweColors.navInactive, Colors.white),
          greaterThanOrEqualTo(StoryColors.minContrast));
    });

    test('the active pill is legible on both bars', () {
      expect(StoryColors.contrast(Colors.white, AweColors.accentSlate),
          greaterThanOrEqualTo(StoryColors.minContrast),
          reason: 'light bar: white label on slate');
      expect(StoryColors.contrast(AweColors.accentSlate, Colors.white),
          greaterThanOrEqualTo(StoryColors.minContrast),
          reason: 'Atlas: slate label on the white pill');
    });
  });
}
