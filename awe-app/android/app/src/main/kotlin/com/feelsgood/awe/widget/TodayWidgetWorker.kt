package com.feelsgood.awe.widget

import android.content.Context
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.time.Duration
import java.time.LocalDate
import java.time.LocalDateTime
import java.util.concurrent.TimeUnit

/// Brings the widget up to the reader's local day: fetches the day's story
/// if the saved one is older, fetches its photo if that's missing, redraws,
/// and books the next run for just after midnight.
///
/// If today's story can't be read (not ready yet, offline, or refused by the
/// rules), the widget keeps the last story it has, under that story's own
/// date. It never asks for a story to be generated: that stays with the app
/// and the scheduled function.
class TodayWidgetWorker(context: Context, params: WorkerParameters) : Worker(context, params) {

    override fun doWork(): Result {
        val repo = TodayWidgetRepository(applicationContext)
        val today = LocalDate.now().toString()
        var story = repo.load()

        if (story == null || story.dateKey < today) {
            repo.fetchDay(today)?.let { story = it }
        }

        val current = story
        var complete = current != null && current.dateKey == today
        if (current != null && !repo.photoFile(current.dateKey).exists()) {
            val dominant = repo.downloadPhoto(current)
            if (dominant != null) {
                val updated = if (current.colorsFromApp) current else {
                    val colors = StoryColors.fromDominant(dominant)
                    current.copy(block = colors.block, cream = colors.cream)
                }
                repo.save(updated)
            } else {
                if (current.imageUrl.isNotEmpty()) complete = false
                repo.save(current)
            }
        } else if (current != null) {
            repo.save(current)
        }

        TodayWidgetProvider.redrawAll(applicationContext)
        TodayWidgetPreview.publish(applicationContext)
        // Readers without a widget only need the picker preview, which the
        // app refreshes when it opens; the daily runs are for placed widgets.
        if (TodayWidgetProvider.ids(applicationContext).isNotEmpty()) {
            TodayWidgetScheduler.scheduleMidnight(applicationContext)
        }

        // Try again soon (with backoff) when the day's story or photo didn't
        // arrive; the periodic run is the safety net beyond that.
        return if (complete || runAttemptCount >= 3) Result.success() else Result.retry()
    }
}

object TodayWidgetScheduler {
    private const val NOW = "today_widget_now"
    private const val MIDNIGHT = "today_widget_midnight"
    private const val PERIODIC = "today_widget_periodic"

    private val online = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()

    fun refreshNow(context: Context) {
        WorkManager.getInstance(context).enqueueUniqueWork(
            NOW, ExistingWorkPolicy.REPLACE,
            OneTimeWorkRequestBuilder<TodayWidgetWorker>().setConstraints(online).build(),
        )
    }

    /// Two minutes past the reader's next local midnight.
    fun scheduleMidnight(context: Context) {
        val now = LocalDateTime.now()
        val next = now.toLocalDate().plusDays(1).atStartOfDay().plusMinutes(2)
        WorkManager.getInstance(context).enqueueUniqueWork(
            MIDNIGHT, ExistingWorkPolicy.REPLACE,
            OneTimeWorkRequestBuilder<TodayWidgetWorker>()
                .setInitialDelay(Duration.between(now, next).toMillis(), TimeUnit.MILLISECONDS)
                .setConstraints(online)
                .build(),
        )
    }

    fun schedulePeriodic(context: Context) {
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(
            PERIODIC, ExistingPeriodicWorkPolicy.KEEP,
            PeriodicWorkRequestBuilder<TodayWidgetWorker>(6, TimeUnit.HOURS).setConstraints(online).build(),
        )
    }

    fun cancelAll(context: Context) {
        val wm = WorkManager.getInstance(context)
        wm.cancelUniqueWork(NOW)
        wm.cancelUniqueWork(MIDNIGHT)
        wm.cancelUniqueWork(PERIODIC)
    }
}
