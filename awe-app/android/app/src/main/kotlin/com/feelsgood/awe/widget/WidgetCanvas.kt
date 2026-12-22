package com.feelsgood.awe.widget

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Typeface
import android.os.Build
import android.text.TextPaint
import kotlin.math.max
import kotlin.math.sqrt

/// What every widget renderer shares: the bundled faces, and a bitmap at
/// the widget's real size with the widget's rounded corners.
///
/// Widgets can't set a font file on a TextView, so the widgets draw
/// themselves, in the faces the story screen uses (assets/fonts).
object WidgetCanvas {

    /// Keeps a widget bitmap well under RemoteViews' memory ceiling.
    private const val MAX_PIXELS = 1_000_000f

    private val faces = mutableMapOf<String, Typeface>()

    private fun face(context: Context, file: String) =
        faces.getOrPut(file) { Typeface.createFromAsset(context.assets, "fonts/$file") }

    /// Big Shoulders Black: titles.
    fun title(context: Context) = face(context, "BigShoulders-Black.ttf")

    /// IBM Plex Mono: dates, places, labels.
    fun mono(context: Context) = face(context, "IBMPlexMono-Regular.ttf")

    /// Source Sans 3: a story title set as a sentence.
    fun sans(context: Context) = face(context, "SourceSans3-Regular.ttf")

    /// A bitmap at [widthDp] × [heightDp], already clipped to the widget's
    /// corners, and its pixels per dp.
    class Surface(val bitmap: Bitmap, val canvas: Canvas, val pxPerDp: Float) {
        val width get() = bitmap.width
        val height get() = bitmap.height
    }

    fun surface(context: Context, widthDp: Int, heightDp: Int): Surface {
        val density = context.resources.displayMetrics.density
        var pxPerDp = density
        val area = widthDp * heightDp * density * density
        if (area > MAX_PIXELS) pxPerDp *= sqrt(MAX_PIXELS / area)

        val w = max(1, (widthDp * pxPerDp).toInt())
        val h = max(1, (heightDp * pxPerDp).toInt())
        val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        // Corners: the system widget radius on Android 12+, the design's
        // 22dp before that, when launchers don't round widgets themselves.
        val radius = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            context.resources.getDimension(android.R.dimen.system_app_widget_background_radius) / density * pxPerDp
        } else 22f * pxPerDp
        canvas.clipPath(Path().apply { addRoundRect(RectF(0f, 0f, w.toFloat(), h.toFloat()), radius, radius, Path.Direction.CW) })
        return Surface(bitmap, canvas, pxPerDp)
    }

    fun monoPaint(face: Typeface, size: Float, spacingEm: Float, color: Int) =
        TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            typeface = face
            textSize = size
            letterSpacing = spacingEm
            this.color = color
        }

    fun capHeight(paint: Paint): Float {
        val bounds = Rect()
        paint.getTextBounds("H", 0, 1, bounds)
        return -bounds.top.toFloat()
    }

    /// Height of a block set at line-height 0.95, from the first line's cap
    /// to the last line's baseline.
    fun blockHeight(lineCount: Int, paint: Paint) =
        capHeight(paint) + (lineCount - 1) * 0.95f * paint.textSize

    /// Greedy wrap on spaces. A single word wider than [width] is left on
    /// its own line, and the caller shrinks the type until it fits; once the
    /// type is as small as it goes, [breakWords] splits such a word across
    /// lines instead of letting it run off the widget.
    fun wrap(text: String, paint: Paint, width: Float, breakWords: Boolean = false): List<String> {
        val words = text.split(' ').filter { it.isNotEmpty() }.flatMap { word ->
            if (breakWords && paint.measureText(word) > width) splitWord(word, paint, width) else listOf(word)
        }
        val lines = mutableListOf<String>()
        var line = ""
        for (word in words) {
            val candidate = if (line.isEmpty()) word else "$line $word"
            if (line.isNotEmpty() && paint.measureText(candidate) > width) {
                lines += line
                line = word
            } else {
                line = candidate
            }
        }
        if (line.isNotEmpty()) lines += line
        return lines
    }

    private fun splitWord(word: String, paint: Paint, width: Float): List<String> {
        val parts = mutableListOf<String>()
        var start = 0
        while (start < word.length) {
            val count = paint.breakText(word, start, word.length, true, width, null).coerceAtLeast(1)
            parts += word.substring(start, start + count)
            start += count
        }
        return parts
    }
}
