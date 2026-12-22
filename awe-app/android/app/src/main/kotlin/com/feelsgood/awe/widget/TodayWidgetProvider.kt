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
import java.time.LocalDate

/// "Today's wonder" on the home screen: the Masthead widget, 2×2.
///
/// Drawing happens here, from what's saved on the device; anything that
/// needs the network goes to TodayWidgetWorker.
open class TodayWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { redraw(context, manager, it) }
        widgetsUpdated(context)
    }

    override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) {
        redraw(context, manager, id)
    }

    /// Called per kind, so the shared jobs stop only once no Awe widget of
    /// any kind is left on the home screen.
    override fun onDisabled(context: Context) {
        if (ids(context).isEmpty()) TodayWidgetScheduler.cancelAll(context)
    }

    companion object {
        /// Both Masthead kinds.
        val providers = listOf(TodayWidgetProvider::class.java, TodayWideWidgetProvider::class.java)

        private fun mastheadIds(context: Context): IntArray {
            val manager = AppWidgetManager.getInstance(context)
            return providers.flatMap { manager.getAppWidgetIds(ComponentName(context, it)).asList() }.toIntArray()
        }

        /// Every Awe widget on the home screen, Masthead and Guess first:
        /// they show the same saved story and share the same jobs.
        fun ids(context: Context): IntArray = mastheadIds(context) + GuessWidgetProvider.ids(context)

        /// Any widget was added or the system asked for an update: fetch the
        /// day if the saved one is stale, and keep the daily runs booked.
        fun widgetsUpdated(context: Context) {
            val saved = TodayWidgetRepository(context).load()
            if (saved == null || saved.dateKey < LocalDate.now().toString()) {
                TodayWidgetScheduler.refreshNow(context)
            }
            TodayWidgetScheduler.schedulePeriodic(context)
            TodayWidgetScheduler.scheduleMidnight(context)
        }

        /// Redraws every Awe widget from the saved story.
        fun redrawAll(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            mastheadIds(context).forEach { redraw(context, manager, it) }
            GuessWidgetProvider.redrawAll(context)
        }

        fun redraw(context: Context, manager: AppWidgetManager, id: Int) {
            val repo = TodayWidgetRepository(context)
            val story = repo.load()
            val photo = story?.let { repo.loadPhoto(it.dateKey) }

            // Portrait size: launchers report the portrait width as the min
            // width and the portrait height as the max height.
            val options = manager.getAppWidgetOptions(id)
            val widthDp = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH).takeIf { it > 0 } ?: 170
            val heightDp = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT).takeIf { it > 0 } ?: 170

            val views = RemoteViews(context.packageName, R.layout.today_widget)
            views.setImageViewBitmap(
                R.id.today_widget_image,
                TodayWidgetRenderer.render(context, story, photo, widthDp, heightDp),
            )
            views.setContentDescription(
                R.id.today_widget_image,
                story?.let { "Today's wonder: ${it.title}. ${it.country}" } ?: "Today's wonder",
            )
            val open = Intent(context, MainActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            views.setOnClickPendingIntent(
                R.id.today_widget_root,
                PendingIntent.getActivity(
                    context, 0, open,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
                ),
            )
            manager.updateAppWidget(id, views)
        }
    }
}

/// "Today's wonder, with photo": the same widget, landing at 4×2 with the
/// photo beside the colour block. Its own picker entry, sharing all of the
/// drawing and refresh above.
class TodayWideWidgetProvider : TodayWidgetProvider()
