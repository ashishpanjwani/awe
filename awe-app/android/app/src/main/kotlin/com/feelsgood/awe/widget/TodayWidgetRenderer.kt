package com.feelsgood.awe.widget

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.Typeface
import android.text.TextPaint
import android.text.TextUtils
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.min

/// Draws the Masthead widget (direction A in AWE_WIDGETS_PLAN.md) into a
/// bitmap at the widget's real size.
///
/// The title is Big Shoulders and the labels IBM Plex Mono, the same faces
/// the story screen uses (WidgetCanvas).
///
/// Sizes are written in the design's dp (the 170 × 170 small and 364 × 170
/// medium artboards) and scaled with the widget, so a 2×2 on a big launcher
/// grid keeps the design's proportions.
object TodayWidgetRenderer {

    /// Below this width-to-height ratio the widget draws the small layout.
    private const val MEDIUM_RATIO = 1.3f

    /// The photo's share of a medium widget's width.
    private const val PHOTO_SHARE = 0.47f

    /// [dateLabel] replaces the story's date, for the picker's sample story,
    /// which mustn't carry a date that goes stale.
    fun render(
        context: Context, story: TodayStory?, photo: Bitmap?, widthDp: Int, heightDp: Int,
        dateLabel: String? = null,
    ): Bitmap {
        val surface = WidgetCanvas.surface(context, widthDp, heightDp)
        val canvas = surface.canvas
        val pxPerDp = surface.pxPerDp
        val w = surface.width
        val h = surface.height

        val shown = story ?: placeholder()
        canvas.drawColor(shown.block)

        val titleFace = WidgetCanvas.title(context)
        val monoFace = WidgetCanvas.mono(context)
        val medium = widthDp >= heightDp * MEDIUM_RATIO && photo != null && story != null
        if (medium) {
            val u = pxPerDp * (heightDp / 170f).coerceIn(0.85f, 1.3f)
            // The design's 170 of 364: just under half, and never wider
            // than it is tall, so the block keeps room for the title.
            val photoWidth = min(h, (w * PHOTO_SHARE).toInt())
            drawPhoto(canvas, photo!!, Rect(0, 0, photoWidth, h))
            drawBlock(
                canvas, shown, titleFace, monoFace, u,
                left = photoWidth.toFloat(), right = w.toFloat(), height = h.toFloat(),
                padding = 16f,
                dateTexts = dateLabel?.let { listOf(it) }
                    ?: listOf("d MMMM yyyy", "d MMM yyyy", "d MMM").map { format(shown.dateKey, it) },
                titleSize = 24f, maxTitleLines = 3,
                ruleWidth = 28f, placeTexts = listOf(placeLine(shown), shown.country.uppercase(Locale.ROOT)), placeSize = 9f, labelSize = 9.5f,
                titleCentered = true,
            )
        } else {
            val u = pxPerDp * (min(widthDp, heightDp) / 170f).coerceIn(0.85f, 1.3f)
            drawBlock(
                canvas, shown, titleFace, monoFace, u,
                left = 0f, right = w.toFloat(), height = h.toFloat(),
                padding = 14f, dateTexts = listOf(dateLabel ?: format(shown.dateKey, "d MMM")), titleSize = 22f, maxTitleLines = 4,
                ruleWidth = 24f, placeTexts = listOf(shown.country.uppercase(Locale.ROOT)), placeSize = 9.5f, labelSize = 10f,
                titleCentered = false,
            )
        }
        return surface.bitmap
    }

    /// Shown before the widget has a story to draw.
    private fun placeholder(): TodayStory {
        val colors = StoryColors.fallback
        return TodayStory(
            dateKey = LocalDate.now().toString(), title = "Let the world surprise you",
            placeName = "", country = "Awe", imageUrl = "",
            block = colors.block, cream = colors.cream, colorsFromApp = false,
        )
    }

    /// Date on top, title, then the short rule and the place along the
    /// bottom, as in the story masthead. [u] is pixels per design dp.
    private fun drawBlock(
        canvas: Canvas, story: TodayStory, titleFace: Typeface, monoFace: Typeface, u: Float,
        left: Float, right: Float, height: Float, padding: Float,
        dateTexts: List<String>, titleSize: Float, maxTitleLines: Int,
        ruleWidth: Float, placeTexts: List<String>, placeSize: Float, labelSize: Float,
        titleCentered: Boolean,
    ) {
        val pad = padding * u
        val x = left + pad
        val width = right - left - 2 * pad

        val label = WidgetCanvas.monoPaint(monoFace, labelSize * u, 0.14f, story.cream)
        val dateTop = pad
        val dateBaseline = dateTop + WidgetCanvas.capHeight(label)
        // Longest form that fits: "22 DECEMBER 2026", then "22 DEC 2026", then "22 DEC".
        val date = dateTexts.firstOrNull { label.measureText(it) <= width } ?: dateTexts.last()
        canvas.drawText(date, x, dateBaseline, label)

        val place = WidgetCanvas.monoPaint(monoFace, placeSize * u, 0.06f, story.cream)
        val placeBaseline = height - pad
        val placeTop = placeBaseline - WidgetCanvas.capHeight(place)
        // "PLACE · COUNTRY" when it fits, else the country alone, and only
        // then cut short.
        val placeText = placeTexts.firstOrNull { place.measureText(it) <= width } ?: placeTexts.last()
        val fitted = TextUtils.ellipsize(placeText, place, width, TextUtils.TruncateAt.END).toString()
        canvas.drawText(fitted, x, placeBaseline, place)

        val ruleTop = placeTop - 8 * u - 2 * u
        canvas.drawRect(x, ruleTop, x + ruleWidth * u, ruleTop + 2 * u, Paint().apply { color = story.cream })

        // The title gets the room between the date and the rule, shrinking
        // a step at a time until a long title fits it.
        val roomTop = dateBaseline + 10 * u
        val roomBottom = ruleTop - 8 * u
        val titlePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { typeface = titleFace; color = story.cream }
        val text = story.title.uppercase(Locale.ROOT)
        var size = titleSize * u
        var lines: List<String>
        while (true) {
            titlePaint.textSize = size
            lines = WidgetCanvas.wrap(text, titlePaint, width)
            val fits = lines.size <= maxTitleLines &&
                WidgetCanvas.blockHeight(lines.size, titlePaint) <= roomBottom - roomTop &&
                lines.all { titlePaint.measureText(it) <= width }
            if (fits || size <= 12 * u) break
            size -= u
        }
        if (lines.any { titlePaint.measureText(it) > width }) {
            lines = WidgetCanvas.wrap(text, titlePaint, width, breakWords = true).take(maxTitleLines)
        }
        val lineHeight = 0.95f * size
        val textHeight = WidgetCanvas.blockHeight(lines.size, titlePaint)
        val top = if (titleCentered) roomTop + (roomBottom - roomTop - textHeight) / 2 else roomBottom - textHeight
        val cap = WidgetCanvas.capHeight(titlePaint)
        lines.forEachIndexed { i, line -> canvas.drawText(line, x, top + cap + i * lineHeight, titlePaint) }
    }

    private fun drawPhoto(canvas: Canvas, photo: Bitmap, dst: Rect) {
        // Centre-crop to the slot's shape.
        val srcRatio = photo.width.toFloat() / photo.height
        val dstRatio = dst.width().toFloat() / dst.height()
        val src = if (srcRatio > dstRatio) {
            val cw = (photo.height * dstRatio).toInt()
            Rect((photo.width - cw) / 2, 0, (photo.width + cw) / 2, photo.height)
        } else {
            val ch = (photo.width / dstRatio).toInt()
            Rect(0, (photo.height - ch) / 2, photo.width, (photo.height + ch) / 2)
        }
        canvas.drawBitmap(photo, src, dst, Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG))
    }

    /// "KOLMANSKOP · NAMIBIA", or just the country when the title already
    /// names the place ("Waitomo Glowworm Caves" in Waitomo Glowworm Caves).
    fun placeLine(story: TodayStory): String {
        val place = story.placeName.trim()
        val country = story.country.trim()
        val parts = if (place.isEmpty() || story.title.contains(place, ignoreCase = true) ||
            place.equals(country, ignoreCase = true)
        ) listOf(country) else listOf(place, country)
        return parts.filter { it.isNotEmpty() }.joinToString(" · ").uppercase(Locale.ROOT)
    }

    private fun format(dateKey: String, pattern: String) = try {
        LocalDate.parse(dateKey).format(DateTimeFormatter.ofPattern(pattern, Locale.ENGLISH)).uppercase(Locale.ROOT)
    } catch (_: Exception) {
        ""
    }
}
