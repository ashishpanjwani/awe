package com.feelsgood.awe.widget

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProviderInfo
import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.os.Build
import android.util.Log
import android.widget.RemoteViews
import com.feelsgood.awe.R

/// The widget picker's live previews: today's story, drawn exactly as each
/// widget will draw it, so a reader browsing widgets sees today's colour
/// and photo, or today's coordinates. Android 15+ only; earlier versions
/// show the bundled samples (res/drawable-nodpi/*_preview.png).
///
/// The system allows only a few previews an hour, so one is sent only when
/// the story or its colour changes.
object TodayWidgetPreview {

    /// Bump when the previews' drawing changes, so installs that already
    /// sent today's preview send the new one without waiting for tomorrow.
    private const val DRAWING = 3

    /// Each kind at the design's artboard size. Cell shapes vary by launcher
    /// grid (some emulator grids make 2×2 tall), and the placed widget
    /// fills whatever it gets; the preview shows the intended shape. The
    /// preview layout scales to fit, so it's never stretched.
    /// [draw] returns null when the kind can't be drawn yet (the Masthead
    /// waits for today's photo).
    private class Kind(
        val provider: Class<*>, val layout: Int,
        val draw: (Context, TodayStory, Bitmap?) -> Bitmap?,
    )

    private val kinds = listOf(
        Kind(TodayWidgetProvider::class.java, R.layout.today_widget_preview) { c, story, photo ->
            photo?.let { TodayWidgetRenderer.render(c, story, it, 170, 170) }
        },
        Kind(TodayWideWidgetProvider::class.java, R.layout.today_widget_wide_preview) { c, story, photo ->
            photo?.let { TodayWidgetRenderer.render(c, story, it, 364, 170) }
        },
        // Guess first previews ask the question; the picker never gives
        // the answer away.
        Kind(GuessWidgetProvider::class.java, R.layout.guess_widget_preview) { c, story, _ ->
            GuessWidgetRenderer.render(c, story, revealed = false, 170, 170)
        },
        Kind(GuessWideWidgetProvider::class.java, R.layout.guess_widget_wide_preview) { c, story, _ ->
            GuessWidgetRenderer.render(c, story, revealed = false, 364, 170)
        },
    )

    fun publish(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) return
        val repo = TodayWidgetRepository(context)
        val story = repo.load() ?: return
        val photo = repo.loadPhoto(story.dateKey)
        val shown = "$DRAWING:${story.dateKey}:${story.block}"

        for (kind in kinds) {
            val name = kind.provider.simpleName
            if (repo.previewShown(name) == shown) continue
            val bitmap = kind.draw(context, story, photo) ?: continue
            val views = RemoteViews(context.packageName, kind.layout)
            views.setImageViewBitmap(R.id.today_widget_preview_image, bitmap)
            val sent = try {
                AppWidgetManager.getInstance(context).setWidgetPreview(
                    ComponentName(context, kind.provider),
                    AppWidgetProviderInfo.WIDGET_CATEGORY_HOME_SCREEN,
                    views,
                )
            } catch (e: Exception) {
                Log.w("TodayWidgetPreview", "Preview refused for $name", e)
                false
            }
            // When rate-limited, the next worker run or app open tries again.
            if (sent) repo.setPreviewShown(name, shown)
        }
    }
}
