package com.feelsgood.awe.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.widget.RemoteViews
import com.feelsgood.awe.MainActivity
import com.feelsgood.awe.R

/// "Where in the world?" on the home screen: the Guess first widget, 2×2.
///
/// It asks before it tells. The first tap reveals the country and title in
/// place, without opening the app; once revealed, a tap opens today's
/// story. The reveal lasts for the day, then the next day asks again.
///
/// It shows the same saved story as the Masthead and shares its refresh
/// (TodayWidgetWorker); only drawing and taps live here.
open class GuessWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { redraw(context, manager, it) }
        TodayWidgetProvider.widgetsUpdated(context)
    }

    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) {
        redraw(context, manager, id)
    }

    override fun onDisabled(context: Context) {
        if (TodayWidgetProvider.ids(context).isEmpty()) TodayWidgetScheduler.cancelAll(context)
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == ACTION_REVEAL) {
            val repo = TodayWidgetRepository(context)
            repo.load()?.let { repo.revealedDateKey = it.dateKey }
            redrawAll(context)
            return
        }
        super.onReceive(context, intent)
    }

    companion object {
        private const val ACTION_REVEAL = "com.feelsgood.awe.widget.REVEAL"

        val providers = listOf(GuessWidgetProvider::class.java, GuessWideWidgetProvider::class.java)

        fun ids(context: Context): IntArray {
            val manager = AppWidgetManager.getInstance(context)
            return providers.flatMap { manager.getAppWidgetIds(ComponentName(context, it)).asList() }.toIntArray()
        }

        fun redrawAll(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            ids(context).forEach { redraw(context, manager, it) }
        }

        fun redraw(context: Context, manager: AppWidgetManager, id: Int) {
            val repo = TodayWidgetRepository(context)
            val story = repo.load()
            val revealed = story != null && (repo.revealedDateKey == story.dateKey || !story.hasCoordinates)

            val options = manager.getAppWidgetOptions(id)
            val widthDp = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH).takeIf { it > 0 } ?: 170
            val heightDp = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT).takeIf { it > 0 } ?: 170

            val views = RemoteViews(context.packageName, R.layout.today_widget)
            views.setImageViewBitmap(
                R.id.today_widget_image,
                GuessWidgetRenderer.render(context, story, revealed, widthDp, heightDp),
            )
            views.setContentDescription(
                R.id.today_widget_image,
                when {
                    story == null -> "Where in the world?"
                    revealed -> "Today's wonder: ${story.title}. ${story.country}. Tap to read the story."
                    else -> "Where in the world? " +
                        GuessWidgetRenderer.coordinates(story.lat!!, story.lon!!).replace("\n", ", ") +
                        ". Tap to find out."
                },
            )
            val tap = if (story != null && !revealed) {
                PendingIntent.getBroadcast(
                    context, id,
                    Intent(context, GuessWidgetProvider::class.java).setAction(ACTION_REVEAL),
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                )
            } else {
                PendingIntent.getActivity(
                    context, 0,
                    Intent(context, MainActivity::class.java)
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP),
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                )
            }
            views.setOnClickPendingIntent(R.id.today_widget_root, tap)
            manager.updateAppWidget(id, views)
        }
    }
}

/// "Where in the world? On a globe": the same widget, landing at 4×2 with
/// a line globe and today's place as a dot on it.
class GuessWideWidgetProvider : GuessWidgetProvider()
