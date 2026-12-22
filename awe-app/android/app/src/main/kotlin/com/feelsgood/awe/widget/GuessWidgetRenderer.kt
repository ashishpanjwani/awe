package com.feelsgood.awe.widget

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.text.TextUtils
import java.util.Locale
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

/// Draws the Guess first widget (direction B in AWE_WIDGETS_PLAN.md):
/// today's coordinates and a question, then, once tapped, the country and
/// the story's title.
///
/// Sizes are the design's dp (the 170 × 170 small and 364 × 170 medium
/// artboards), scaled with the widget like the Masthead.
object GuessWidgetRenderer {

    private const val INK = 0xFF1B1A17.toInt()
    private const val PAPER = 0xFFF4F1EA.toInt()
    private const val CORAL = 0xFFFB5E3C.toInt()

    /// At this width-to-height ratio and wider, the globe joins in.
    private const val MEDIUM_RATIO = 1.3f

    /// [revealed]: the reader has tapped, so show where it is. A story
    /// without coordinates has nothing to guess and is always revealed.
    fun render(
        context: Context, story: TodayStory?, revealed: Boolean, widthDp: Int, heightDp: Int,
    ): Bitmap {
        val surface = WidgetCanvas.surface(context, widthDp, heightDp)
        val canvas = surface.canvas
        canvas.drawColor(INK)
        val w = surface.width.toFloat()
        val h = surface.height.toFloat()

        val medium = widthDp >= heightDp * MEDIUM_RATIO
        // Scaled by the tighter side against the artboard, so a 4×2 that's
        // less wide than the design's keeps room for its words.
        val scale = if (medium) min(heightDp / 170f, widthDp / 364f) else min(widthDp, heightDp) / 170f
        val u = surface.pxPerDp * scale.coerceIn(0.85f, 1.3f)
        val pad = (if (medium) 16f else 14f) * u

        // The column the words sit in. The medium widget's globe takes the
        // left: as tall as the inner height, but never more of the width
        // than the design's 138 of 332.
        var left = pad
        if (medium) {
            val size = min(h - 2 * pad, (w - 2 * pad) * 138f / 332f)
            drawGlobe(canvas, pad + size / 2, h / 2, size, story?.takeIf { it.hasCoordinates }?.lat)
            left = pad + size + 18 * u
        }
        val col = Column(left, pad, w - pad, h - pad)

        val mono = WidgetCanvas.mono(context)
        val label = WidgetCanvas.monoPaint(mono, 9.5f * u, 0.126f, PAPER)
        val prompt = WidgetCanvas.monoPaint(mono, 9.5f * u, 0.126f, CORAL)

        if (story == null) {
            drawTop(canvas, col, "AWE", label)
            drawBig(context, canvas, col, "LET THE WORLD SURPRISE YOU", PAPER, 22f * u, 4, u, centred = true)
            return surface.bitmap
        }

        val guessing = !revealed && story.hasCoordinates
        drawTop(canvas, col, if (story.hasCoordinates) "WHERE IN THE WORLD?" else "TODAY", label)
        if (guessing) {
            drawBig(
                context, canvas, col, coordinates(story.lat!!, story.lon!!), PAPER,
                (if (medium) 40f else 36f) * u, 2, u, centred = true, keepLines = true,
            )
            val ask = if (medium && prompt.measureText("MAKE A GUESS, THEN TAP") <= col.width) {
                "MAKE A GUESS, THEN TAP"
            } else "TAP TO FIND OUT"
            drawBottom(canvas, col, ask, prompt)
        } else {
            drawAnswer(context, canvas, col, story, medium, u)
            label.color = PAPER
            drawBottom(canvas, col, "READ TODAY’S STORY", label)
        }
        return surface.bitmap
    }

    private class Column(val left: Float, val top: Float, val right: Float, val bottom: Float) {
        val width get() = right - left
    }

    /// "26.7° S" over "15.2° E".
    fun coordinates(lat: Double, lon: Double): String {
        fun part(value: Double, pos: String, neg: String) =
            String.format(Locale.ROOT, "%.1f° %s", abs(value), if (value < 0) neg else pos)
        return part(lat, "N", "S") + "\n" + part(lon, "E", "W")
    }

    private fun drawTop(canvas: Canvas, col: Column, text: String, paint: TextPaint) {
        val fitted = TextUtils.ellipsize(text, paint, col.width, TextUtils.TruncateAt.END).toString()
        canvas.drawText(fitted, col.left, col.top + WidgetCanvas.capHeight(paint), paint)
    }

    private fun drawBottom(canvas: Canvas, col: Column, text: String, paint: TextPaint) {
        val fitted = TextUtils.ellipsize(text, paint, col.width, TextUtils.TruncateAt.END).toString()
        canvas.drawText(fitted, col.left, col.bottom, paint)
    }

    /// Big Shoulders in the middle of the column, shrinking a step at a time
    /// until it fits. [keepLines]: the text's own line breaks are the lines
    /// (the coordinates), rather than wrapping it.
    private fun drawBig(
        context: Context, canvas: Canvas, col: Column, text: String, color: Int,
        startSize: Float, maxLines: Int, u: Float, centred: Boolean, keepLines: Boolean = false,
    ): Float {
        val paint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { typeface = WidgetCanvas.title(context); this.color = color }
        val roomTop = col.top + 22 * u
        val roomBottom = col.bottom - 22 * u
        var size = startSize
        var lines: List<String>
        while (true) {
            paint.textSize = size
            lines = if (keepLines) text.split('\n') else WidgetCanvas.wrap(text, paint, col.width)
            val fits = lines.size <= maxLines &&
                WidgetCanvas.blockHeight(lines.size, paint) <= roomBottom - roomTop &&
                lines.all { paint.measureText(it) <= col.width }
            if (fits || size <= 12 * u) break
            size -= u
        }
        val height = WidgetCanvas.blockHeight(lines.size, paint)
        val top = if (centred) roomTop + (roomBottom - roomTop - height) / 2 else roomTop
        val cap = WidgetCanvas.capHeight(paint)
        lines.forEachIndexed { i, line -> canvas.drawText(line, col.left, top + cap + i * 0.95f * size, paint) }
        return top + height
    }

    /// The country in coral, and the story's title under it as a sentence.
    private fun drawAnswer(context: Context, canvas: Canvas, col: Column, story: TodayStory, medium: Boolean, u: Float) {
        val titlePaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            typeface = WidgetCanvas.sans(context)
            textSize = (if (medium) 14f else 13f) * u
            color = PAPER
        }
        val gap = 6 * u
        val roomTop = col.top + 22 * u
        val roomBottom = col.bottom - 22 * u
        val title = StaticLayout.Builder
            .obtain(story.title, 0, story.title.length, titlePaint, col.width.toInt())
            .setAlignment(Layout.Alignment.ALIGN_NORMAL)
            // Source Sans' own line height is about the design's 1.25.
            .setIncludePad(false)
            .setMaxLines(3)
            .setEllipsize(TextUtils.TruncateAt.END)
            .build()

        val country = story.country.ifBlank { story.placeName }.uppercase(Locale.ROOT)
        val countryPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply { typeface = WidgetCanvas.title(context); color = CORAL }
        var size = (if (medium) 38f else 34f) * u
        var lines: List<String>
        while (true) {
            countryPaint.textSize = size
            lines = WidgetCanvas.wrap(country, countryPaint, col.width)
            val total = WidgetCanvas.blockHeight(lines.size, countryPaint) + gap + title.height
            val fits = lines.size <= 2 && total <= roomBottom - roomTop &&
                lines.all { countryPaint.measureText(it) <= col.width }
            if (fits || size <= 14 * u) break
            size -= u
        }
        if (lines.any { countryPaint.measureText(it) > col.width }) {
            lines = WidgetCanvas.wrap(country, countryPaint, col.width, breakWords = true).take(2)
        }
        val countryHeight = WidgetCanvas.blockHeight(lines.size, countryPaint)
        val total = countryHeight + gap + title.height
        val top = roomTop + ((roomBottom - roomTop - total) / 2).coerceAtLeast(0f)
        val cap = WidgetCanvas.capHeight(countryPaint)
        lines.forEachIndexed { i, line -> canvas.drawText(line, col.left, top + cap + i * 0.95f * size, countryPaint) }

        canvas.save()
        canvas.translate(col.left, top + countryHeight + gap + 2 * u)
        title.draw(canvas)
        canvas.restore()
    }

    /// The design's line globe: an outline, the equator and the 30° and 60°
    /// parallels, two pairs of meridians, and today's place as a coral dot on
    /// the central meridian at its latitude. [size] is the globe's box; the
    /// sphere's radius is 62 of its 138.
    private fun drawGlobe(canvas: Canvas, cx: Float, cy: Float, size: Float, lat: Double?) {
        val r = size * 62f / 138f
        val g = size / 138f
        val outline = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE; strokeWidth = 1.5f * g; color = PAPER; alpha = (0.45f * 255).toInt()
        }
        val grid = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE; strokeWidth = 1f * g; color = PAPER; alpha = (0.25f * 255).toInt()
        }
        canvas.drawCircle(cx, cy, r, outline)
        for (deg in listOf(0.0, 30.0, -30.0, 60.0, -60.0)) {
            val rad = Math.toRadians(deg)
            val y = cy - r * sin(rad).toFloat()
            val half = r * cos(rad).toFloat()
            canvas.drawLine(cx - half, y, cx + half, y, grid)
        }
        canvas.drawLine(cx, cy - r, cx, cy + r, grid)
        for (deg in listOf(30.0, 60.0)) {
            val rx = r * sin(Math.toRadians(deg)).toFloat()
            canvas.drawOval(RectF(cx - rx, cy - r, cx + rx, cy + r), grid)
        }
        if (lat != null) {
            val y = cy - r * sin(Math.toRadians(lat)).toFloat()
            val dot = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = CORAL }
            dot.alpha = (0.25f * 255).toInt()
            canvas.drawCircle(cx, y, 9f * g, dot)
            dot.alpha = 255
            canvas.drawCircle(cx, y, 4.5f * g, dot)
        }
    }
}
