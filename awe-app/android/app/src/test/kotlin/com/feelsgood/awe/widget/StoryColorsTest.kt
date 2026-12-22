package com.feelsgood.awe.widget

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class StoryColorsTest {

    // Printed by StoryColors.fromDominant in lib/widgets/story_colors.dart:
    // photo colour to (block, cream). If the Dart derivation changes,
    // regenerate these, or the widget and the story screen drift apart.
    private val fromDart = listOf(
        Triple(0xFFE8C98A, 0xFF826426, 0xFFECE8DF), // bright: sunlit desert
        Triple(0xFF1A1410, 0xFF1A1410, 0xFFECE4DF), // dark: night cave
        Triple(0xFFE9EDF2, 0xFF506887, 0xFFDFE5EC), // pale: snowfield
        Triple(0xFF1D4257, 0xFF1D4257, 0xFFDFE7EC), // the slate fallback
        Triple(0xFF3C8D2F, 0xFF327627, 0xFFE1ECDF),
        Triple(0xFFB03060, 0xFFA6305C, 0xFFECDFE4),
        Triple(0xFF808080, 0xFF666666, 0xFFE6E6E6), // grey stays neutral
        Triple(0xFF0A2A6B, 0xFF1A305B, 0xFFDFE3EC),
        Triple(0xFFFFFFFF, 0xFF666666, 0xFFE6E6E6),
        Triple(0xFF000000, 0xFF000000, 0xFFE6E6E6),
        Triple(0xFFD4A0B0, 0xFF93435C, 0xFFECDFE3),
    )

    private fun hex(c: Int) = "0x%08X".format(c)

    @Test
    fun matchesTheDartDerivation() {
        for ((photo, block, cream) in fromDart) {
            val colors = StoryColors.fromDominant(photo.toInt())
            assertEquals("block for ${hex(photo.toInt())}", hex(block.toInt()), hex(colors.block))
            assertEquals("cream for ${hex(photo.toInt())}", hex(cream.toInt()), hex(colors.cream))
        }
    }

    @Test
    fun creamAndWhiteClearTheContrastFloor() {
        for ((photo, _, _) in fromDart) {
            val colors = StoryColors.fromDominant(photo.toInt())
            assertTrue(StoryColors.contrast(0xFFFFFFFF.toInt(), colors.block) >= StoryColors.MIN_CONTRAST)
            assertTrue(StoryColors.contrast(colors.cream, colors.block) >= StoryColors.MIN_CONTRAST)
        }
    }
}
