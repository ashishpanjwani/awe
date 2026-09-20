import 'package:flutter/material.dart';
import 'package:awe/theme.dart';

enum WonderCategory {
  place,
  tradition,
  taste,
  story,
  sound,
  person;

  String get label {
    switch (this) {
      case WonderCategory.place:
        return 'Place';
      case WonderCategory.tradition:
        return 'Tradition';
      case WonderCategory.taste:
        return 'Taste';
      case WonderCategory.story:
        return 'Story';
      case WonderCategory.sound:
        return 'Sound';
      case WonderCategory.person:
        return 'Person';
    }
  }

  Color get color {
    switch (this) {
      case WonderCategory.place:
        return AweColors.categoryPlace;
      case WonderCategory.tradition:
        return AweColors.categoryTradition;
      case WonderCategory.taste:
        return AweColors.categoryTaste;
      case WonderCategory.story:
        return AweColors.categoryStory;
      case WonderCategory.sound:
        return AweColors.categorySound;
      case WonderCategory.person:
        return AweColors.categoryPerson;
    }
  }

  // A guaranteed-legible variant of [color] for text/icons on light
  // backgrounds. `color` itself is tuned for fills, washes and map pins —
  // place and taste in particular are light enough (~L 0.71/0.73) that as
  // text they nearly disappear against the cream page, especially now that
  // the page tint can skew toward the same warm/cool hue. Only cap the
  // lightness ceiling — leave saturation alone — so the four categories
  // that were already dark enough (story, sound, tradition, person) come
  // through basically unchanged, and only place/taste actually darken.
  Color get labelColor {
    final hsl = HSLColor.fromColor(color);
    return hsl.withLightness(hsl.lightness.clamp(0.0, 0.48)).toColor();
  }

  IconData get icon {
    switch (this) {
      case WonderCategory.place:
        return Icons.landscape;
      case WonderCategory.tradition:
        return Icons.celebration;
      case WonderCategory.taste:
        return Icons.restaurant;
      case WonderCategory.story:
        return Icons.auto_stories;
      case WonderCategory.sound:
        return Icons.music_note;
      case WonderCategory.person:
        return Icons.person_pin;
    }
  }

  /// Plural noun for a sentence like "You keep {pluralLabel} more than
  /// anything else" — not derivable by just adding an "s" to [label]:
  /// `person` pluralizes to "people", not "persons".
  String get pluralLabel {
    switch (this) {
      case WonderCategory.place:
        return 'places';
      case WonderCategory.tradition:
        return 'traditions';
      case WonderCategory.taste:
        return 'tastes';
      case WonderCategory.story:
        return 'stories';
      case WonderCategory.sound:
        return 'sounds';
      case WonderCategory.person:
        return 'people';
    }
  }

  static WonderCategory fromString(String value) {
    return WonderCategory.values.firstWhere(
      (e) => e.name == value,
      orElse: () => WonderCategory.place,
    );
  }
}

/// A clause split into the plain part before a word/phrase worth calling
/// out, the word/phrase itself, and whatever plain text follows it — e.g.
/// for a UI that highlights that one piece inline (a different color, an
/// underline) without needing to re-parse a single opaque string to find it.
class SentenceFragment {
  const SentenceFragment(this.prefix, this.highlight, [this.suffix = '']);
  final String prefix;
  final String highlight;
  final String suffix;
}

enum WonderEmotion {
  awe,
  mystery,
  serenity,
  lostWorlds,
  sacred,
  wild;

  String get label {
    switch (this) {
      case WonderEmotion.awe:
        return 'Awe';
      case WonderEmotion.mystery:
        return 'Mystery';
      case WonderEmotion.serenity:
        return 'Serenity';
      case WonderEmotion.lostWorlds:
        return 'Lost Worlds';
      case WonderEmotion.sacred:
        return 'Sacred';
      case WonderEmotion.wild:
        return 'Wild';
    }
  }

  Color get color {
    switch (this) {
      case WonderEmotion.awe:
        return AweColors.emotionAwe;
      case WonderEmotion.mystery:
        return AweColors.emotionMystery;
      case WonderEmotion.serenity:
        return AweColors.emotionSerenity;
      case WonderEmotion.lostWorlds:
        return AweColors.emotionLostWorlds;
      case WonderEmotion.sacred:
        return AweColors.emotionSacred;
      case WonderEmotion.wild:
        return AweColors.emotionWild;
    }
  }

  // Same reasoning as WonderCategory.labelColor: [color] is tuned for fills
  // and washes, and a few emotions (serenity, awe) are light enough to
  // nearly disappear as text/underline color on a light card. Cap the
  // lightness ceiling only, same as the category version.
  Color get labelColor {
    final hsl = HSLColor.fromColor(color);
    return hsl.withLightness(hsl.lightness.clamp(0.0, 0.48)).toColor();
  }

  /// The middle clause of the "What Awe has noticed" sentence — split so a
  /// UI can highlight just [SentenceFragment.highlight] inline. A single
  /// word plugged into one fixed template doesn't work for every case here:
  /// `sacred`/`wild` are adjectives ("carrying a little sacred" is broken),
  /// and `lostWorlds` isn't a noun at all — so each case owns its whole
  /// clause instead.
  SentenceFragment get middleClause {
    switch (this) {
      case WonderEmotion.awe:
        return const SentenceFragment(
            'usually the ones carrying a little ', 'awe');
      case WonderEmotion.mystery:
        return const SentenceFragment(
            'usually the ones carrying a little ', 'mystery');
      case WonderEmotion.serenity:
        return const SentenceFragment(
            'usually the ones carrying a little ', 'serenity');
      case WonderEmotion.lostWorlds:
        return const SentenceFragment(
            'usually the ones that feel ', 'half-forgotten');
      case WonderEmotion.sacred:
        return const SentenceFragment(
            'usually the ones touched with something ', 'sacred');
      case WonderEmotion.wild:
        return const SentenceFragment('usually the ones with a ', 'wild streak');
    }
  }

  static WonderEmotion fromString(String value) {
    final normalized = value.replaceAll('_', '').toLowerCase();
    for (final e in WonderEmotion.values) {
      if (e.name.toLowerCase() == normalized) return e;
    }
    if (value == 'lost_worlds') return WonderEmotion.lostWorlds;
    return WonderEmotion.awe;
  }
}
