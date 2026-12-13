import { test } from "node:test";
import assert from "node:assert/strict";
import {
  contrast, hexToRgb, MIN_CONTRAST, pageTintFromDominant, storyColorsFromDominant, type Rgb,
} from "./story-colors.ts";

// Mirrors awe-app/test/story_colors_test.dart: whatever the photo, every
// label the palette hands out clears WCAG AA on its own background.
const photos: Record<string, Rgb> = {
  "bright sky": [134, 196, 227],
  "golden desert": [231, 201, 140],
  "deep forest": [40, 70, 35],
  "snowfield": [244, 245, 247],
  "pure white": [255, 255, 255],
  "pure black": [0, 0, 0],
  "neon magenta": [255, 0, 200],
  "mid grey": [128, 128, 128],
  "sunset orange": [255, 120, 40],
};

for (const [name, rgb] of Object.entries(photos)) {
  test(`${name}: white and cream are legible on block`, () => {
    const c = storyColorsFromDominant(rgb);
    const block = hexToRgb(c.block);
    assert.ok(contrast([255, 255, 255], block) >= MIN_CONTRAST);
    assert.ok(contrast(hexToRgb(c.cream), block) >= MIN_CONTRAST);
  });

  test(`${name}: deep is legible on soft`, () => {
    const c = storyColorsFromDominant(rgb);
    assert.ok(contrast(hexToRgb(c.deep), hexToRgb(c.soft)) >= MIN_CONTRAST);
  });
}

test("an unsaturated photo stays neutral instead of turning red", () => {
  const [r, g, b] = hexToRgb(storyColorsFromDominant([200, 200, 200]).block);
  assert.ok(Math.abs(r - g) <= 2 && Math.abs(g - b) <= 2);
});

test("the page background is parchment with a whisper of the photo", () => {
  const { background } = pageTintFromDominant([0, 0, 255]);
  const [r, g, b] = hexToRgb(background);
  assert.ok(b > r && b > g);
  assert.ok(r > 200);
});
