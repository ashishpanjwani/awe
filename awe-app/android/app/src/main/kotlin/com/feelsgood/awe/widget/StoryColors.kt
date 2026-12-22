package com.feelsgood.awe.widget

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt

/// Port of `StoryColors` in lib/widgets/story_colors.dart, so a widget the
/// app hasn't fed yet still wears the colour the story screen will.
///
/// Only the two roles the widget draws with: [block] behind the masthead and
/// [cream] for the title and rule on it. Colours are opaque ARGB ints, and
/// the HSL maths follows Flutter's `HSLColor` step for step (including Dart's
/// non-negative `%`), so the same photo colour gives the same ints on both
/// sides. StoryColorsTest checks that against values printed by the Dart code.
data class StoryColors(val block: Int, val cream: Int) {
    companion object {
        const val MIN_CONTRAST = 4.5

        /// AweColors.accentSlate, as in the Dart fallback.
        val fallback: StoryColors by lazy { fromDominant(0xFF1D4257.toInt()) }

        fun fromDominant(dominant: Int): StoryColors {
            val hsl = Hsl.fromColor(dominant)
            val hue = hsl.hue
            val sat = hsl.saturation

            // Grey photos keep a neutral palette rather than borrowing hue 0.
            val neutral = sat < 0.06
            val blockSat = if (neutral) sat else sat.coerceIn(0.18, 0.55)
            val creamSat = if (neutral) sat else sat.coerceIn(0.08, 0.26)

            val cream = Hsl(hue, creamSat, 0.90).toColor()

            var blockLightness = min(hsl.lightness, 0.42)
            var block = Hsl(hue, blockSat, blockLightness).toColor()
            while (blockLightness > 0.06 &&
                (contrast(WHITE, block) < MIN_CONTRAST ||
                    contrast(cream, block) < MIN_CONTRAST)
            ) {
                blockLightness -= 0.01
                block = Hsl(hue, blockSat, blockLightness).toColor()
            }
            return StoryColors(block = block, cream = cream)
        }

        fun contrast(a: Int, b: Int): Double {
            val la = luminance(a)
            val lb = luminance(b)
            return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)
        }

        private const val WHITE = 0xFFFFFFFF.toInt()

        private fun luminance(color: Int): Double {
            fun linear(channel: Int): Double {
                val c = channel / 255.0
                return if (c <= 0.03928) c / 12.92 else ((c + 0.055) / 1.055).pow(2.4)
            }
            return 0.2126 * linear(color shr 16 and 0xFF) +
                0.7152 * linear(color shr 8 and 0xFF) +
                0.0722 * linear(color and 0xFF)
        }
    }
}

/// Flutter's HSLColor, opaque only.
private data class Hsl(val hue: Double, val saturation: Double, val lightness: Double) {
    fun toColor(): Int {
        val chroma = (1.0 - abs(2.0 * lightness - 1.0)) * saturation
        val secondary = chroma * (1.0 - abs((hue / 60.0).mod(2.0) - 1.0))
        val match = lightness - chroma / 2.0
        val (r, g, b) = when {
            hue < 60.0 -> Triple(chroma, secondary, 0.0)
            hue < 120.0 -> Triple(secondary, chroma, 0.0)
            hue < 180.0 -> Triple(0.0, chroma, secondary)
            hue < 240.0 -> Triple(0.0, secondary, chroma)
            hue < 300.0 -> Triple(secondary, 0.0, chroma)
            else -> Triple(chroma, 0.0, secondary)
        }
        fun channel(v: Double) = ((v + match) * 255).roundToInt().coerceIn(0, 255)
        return (0xFF shl 24) or (channel(r) shl 16) or (channel(g) shl 8) or channel(b)
    }

    companion object {
        fun fromColor(color: Int): Hsl {
            val red = (color shr 16 and 0xFF) / 255.0
            val green = (color shr 8 and 0xFF) / 255.0
            val blue = (color and 0xFF) / 255.0
            val mx = max(red, max(green, blue))
            val mn = min(red, min(green, blue))
            val delta = mx - mn
            var hue = when {
                mx == 0.0 -> 0.0
                mx == red -> 60.0 * ((green - blue) / delta).mod(6.0)
                mx == green -> 60.0 * (((blue - red) / delta) + 2)
                else -> 60.0 * (((red - green) / delta) + 4)
            }
            if (hue.isNaN()) hue = 0.0
            val lightness = (mx + mn) / 2.0
            val saturation = if (mn == mx) 0.0
            else (delta / (1.0 - abs(2.0 * lightness - 1.0))).coerceIn(0.0, 1.0)
            return Hsl(hue, saturation, lightness)
        }
    }
}
