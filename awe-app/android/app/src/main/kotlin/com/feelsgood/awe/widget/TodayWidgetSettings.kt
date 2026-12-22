package com.feelsgood.awe.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.os.Build
import com.feelsgood.awe.R
import java.io.ByteArrayOutputStream

/// The "Home screen widgets" card in Settings: every widget as it would
/// look today, and the system's "Add to home screen" dialog for each. Apps
/// can't open the launcher's own widget picker; this is Android's way in
/// from an app.
object TodayWidgetSettings {

    /// Every widget, by the names lib/services/home_widget_service.dart uses.
    private val providers = mapOf(
        "small" to TodayWidgetProvider::class.java,
        "wide" to TodayWideWidgetProvider::class.java,
        "guessSmall" to GuessWidgetProvider::class.java,
        "guessWide" to GuessWideWidgetProvider::class.java,
    )

    /// For each widget, a PNG drawn from today's saved story and how many
    /// are on the home screen, and whether the launcher takes add requests.
    /// Until today's photo is on the device, the Masthead shows its bundled
    /// samples, so the 4×2 never shows without its photo; Guess first needs
    /// no photo and always asks today's question. Blocking: call off the
    /// main thread.
    fun state(context: Context): Map<String, Any> {
        val repo = TodayWidgetRepository(context)
        val story = repo.load()
        val photo = story?.let { repo.loadPhoto(it.dateKey) }
        val live = story != null && photo != null
        val images = mapOf(
            "small" to if (live) png(TodayWidgetRenderer.render(context, story!!, photo, 170, 170))
            else sample(context, R.drawable.today_widget_preview),
            "wide" to if (live) png(TodayWidgetRenderer.render(context, story!!, photo, 364, 170))
            else sample(context, R.drawable.today_widget_wide_preview),
            "guessSmall" to if (story != null) png(GuessWidgetRenderer.render(context, story, false, 170, 170))
            else sample(context, R.drawable.guess_widget_preview),
            "guessWide" to if (story != null) png(GuessWidgetRenderer.render(context, story, false, 364, 170))
            else sample(context, R.drawable.guess_widget_wide_preview),
        )
        val manager = AppWidgetManager.getInstance(context)
        val placed = providers.mapValues { (_, provider) ->
            manager.getAppWidgetIds(ComponentName(context, provider)).size
        }
        return mapOf(
            "images" to images,
            "placed" to placed,
            "canAdd" to canAdd(context),
            "isLive" to live,
        )
    }

    fun canAdd(context: Context) = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
        AppWidgetManager.getInstance(context).isRequestPinAppWidgetSupported

    /// Opens the launcher's "Add to home screen" dialog for [kind]. False
    /// when the launcher doesn't take requests.
    fun requestAdd(context: Context, kind: String): Boolean {
        val provider = providers[kind] ?: return false
        if (!canAdd(context) || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false
        return AppWidgetManager.getInstance(context)
            .requestPinAppWidget(ComponentName(context, provider), null, null)
    }

    private fun png(bitmap: Bitmap): ByteArray =
        ByteArrayOutputStream().also { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray()

    private fun sample(context: Context, id: Int): ByteArray =
        context.resources.openRawResource(id).use { it.readBytes() }
}
