package com.feelsgood.awe

import android.os.Build
import com.feelsgood.awe.widget.TodayStory
import com.feelsgood.awe.widget.TodayWidgetProvider
import com.feelsgood.awe.widget.TodayWidgetRepository
import com.feelsgood.awe.widget.TodayWidgetScheduler
import com.feelsgood.awe.widget.TodayWidgetSettings
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        // lib/services/home_widget_service.dart
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "awe/home_widget")
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "updateToday" -> {
                        updateToday(call)
                        result.success(null)
                    }
                    // Settings' "Home screen" card. Drawing and PNG encoding
                    // stay off the main thread.
                    "widgetState" -> Thread {
                        val state = TodayWidgetSettings.state(this)
                        // Without today's photo the card shows the samples;
                        // fetch it so the next visit shows today.
                        if (state["isLive"] != true) TodayWidgetScheduler.refreshNow(this)
                        runOnUiThread { result.success(state) }
                    }.start()
                    "requestAdd" -> result.success(
                        TodayWidgetSettings.requestAdd(this, call.argument<String>("kind").orEmpty()),
                    )
                    else -> result.notImplemented()
                }
            }
    }

    /// The story the app just showed, with the colours it worked out from
    /// the photo.
    private fun updateToday(call: MethodCall) {
        val story = TodayStory(
            dateKey = call.argument<String>("dateKey").orEmpty(),
            title = call.argument<String>("title").orEmpty(),
            placeName = call.argument<String>("placeName").orEmpty(),
            country = call.argument<String>("country").orEmpty(),
            imageUrl = call.argument<String>("imageUrl").orEmpty(),
            block = call.argument<Number>("block")?.toInt() ?: 0,
            cream = call.argument<Number>("cream")?.toInt() ?: 0,
            colorsFromApp = true,
            lat = call.argument<Number>("lat")?.toDouble(),
            lon = call.argument<Number>("lon")?.toDouble(),
        )
        if (story.dateKey.isNotEmpty() && story.title.isNotEmpty() &&
            TodayWidgetRepository(this).saveFromApp(story)
        ) {
            // The photo download is for placed widgets, and on Android 15+
            // for the picker's live preview of today.
            val hasWidgets = TodayWidgetProvider.ids(this).isNotEmpty()
            if (hasWidgets) TodayWidgetProvider.redrawAll(this)
            if (hasWidgets || Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) {
                TodayWidgetScheduler.refreshNow(this)
            }
        }
    }
}
