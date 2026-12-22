package com.feelsgood.awe.widget

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import com.google.android.gms.tasks.Tasks
import com.google.firebase.firestore.FirebaseFirestore
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit
import kotlin.math.max

/// The one day's story the widget shows, as saved on the device.
///
/// [dateKey] is the `daily_wonders` doc id ("2026-12-22"). [colorsFromApp]
/// marks colours the app sent after working them out from the photo itself;
/// those are exact, so a later fetch of the same day never overwrites them.
/// [lat] and [lon] are the place's coordinates, which Guess first asks the
/// reader to place; null when the story has none.
data class TodayStory(
    val dateKey: String,
    val title: String,
    val placeName: String,
    val country: String,
    val imageUrl: String,
    val block: Int,
    val cream: Int,
    val colorsFromApp: Boolean,
    val lat: Double? = null,
    val lon: Double? = null,
) {
    val hasCoordinates get() = lat != null && lon != null && !(lat == 0.0 && lon == 0.0)
}

/// Saved story, photo cache, and the Firestore read behind them.
///
/// The read goes through the native Firestore SDK the FlutterFire plugins
/// already ship, so it carries the app's own sign-in and follows whatever
/// rules the app is under. It never needs `daily_wonders` to be public.
class TodayWidgetRepository(private val context: Context) {

    private val prefs = context.getSharedPreferences("awe_today_widget", Context.MODE_PRIVATE)

    fun load(): TodayStory? {
        val dateKey = prefs.getString("dateKey", null) ?: return null
        return TodayStory(
            dateKey = dateKey,
            title = prefs.getString("title", "") ?: "",
            placeName = prefs.getString("placeName", "") ?: "",
            country = prefs.getString("country", "") ?: "",
            imageUrl = prefs.getString("imageUrl", "") ?: "",
            block = prefs.getInt("block", StoryColors.fallback.block),
            cream = prefs.getInt("cream", StoryColors.fallback.cream),
            colorsFromApp = prefs.getBoolean("colorsFromApp", false),
            lat = prefs.getString("lat", null)?.toDoubleOrNull(),
            lon = prefs.getString("lon", null)?.toDoubleOrNull(),
        )
    }

    fun save(story: TodayStory) {
        prefs.edit()
            .putString("dateKey", story.dateKey)
            .putString("title", story.title)
            .putString("placeName", story.placeName)
            .putString("country", story.country)
            .putString("imageUrl", story.imageUrl)
            .putInt("block", story.block)
            .putInt("cream", story.cream)
            .putBoolean("colorsFromApp", story.colorsFromApp)
            .putString("lat", story.lat?.toString())
            .putString("lon", story.lon?.toString())
            .apply()
    }

    /// Which story a widget kind's live picker preview last showed
    /// (TodayWidgetPreview), as "drawing:dateKey:block".
    fun previewShown(kind: String): String? = prefs.getString("previewShown_$kind", null)

    fun setPreviewShown(kind: String, shown: String) =
        prefs.edit().putString("previewShown_$kind", shown).apply()

    /// The day whose answer the reader has revealed on a Guess first widget.
    /// Every Guess first widget shows that day revealed: once the reader
    /// knows, asking again on another widget would be a pretence.
    var revealedDateKey: String?
        get() = prefs.getString("revealedDateKey", null)
        set(value) = prefs.edit().putString("revealedDateKey", value).apply()

    /// Takes the story the app just showed, unless the widget already holds
    /// a later day (the app fell back to an older story while offline).
    fun saveFromApp(story: TodayStory): Boolean {
        val saved = load()
        if (saved != null && saved.dateKey > story.dateKey) return false
        save(story)
        return true
    }

    /// Reads `daily_wonders/{dateKey}` on the same terms as
    /// WonderService._parseDoc: ready, with a title. Null when it isn't
    /// there yet, or the read is refused. Blocking: call from a worker.
    fun fetchDay(dateKey: String): TodayStory? {
        val snap = try {
            Tasks.await(
                FirebaseFirestore.getInstance().collection("daily_wonders").document(dateKey).get(),
                20, TimeUnit.SECONDS,
            )
        } catch (_: Exception) {
            return null
        }
        if (!snap.exists() || snap.getString("status") != "ready") return null
        val title = snap.getString("title")?.trim().orEmpty()
        if (title.isEmpty()) return null
        val place = snap.get("place") as? Map<*, *>
        val fallback = StoryColors.fallback
        return TodayStory(
            dateKey = dateKey,
            title = title,
            placeName = (place?.get("name") as? String).orEmpty(),
            country = (place?.get("country") as? String).orEmpty(),
            imageUrl = snap.getString("imageUrl").orEmpty(),
            block = fallback.block,
            cream = fallback.cream,
            colorsFromApp = false,
            lat = (place?.get("lat") as? Number)?.toDouble(),
            lon = (place?.get("lon") as? Number)?.toDouble(),
        )
    }

    fun photoFile(dateKey: String) = File(File(context.filesDir, "today_widget"), "photo_$dateKey.jpg")

    fun loadPhoto(dateKey: String): Bitmap? {
        val file = photoFile(dateKey)
        return if (file.exists()) BitmapFactory.decodeFile(file.path) else null
    }

    /// Downloads the story's photo, keeps a copy sized for the widget (and
    /// drops older days'), and returns the photo's dominant colour. Null if
    /// there's no photo or the download fails.
    fun downloadPhoto(story: TodayStory): Int? {
        if (story.imageUrl.isEmpty()) return null
        val bytes = try {
            val conn = URL(story.imageUrl).openConnection() as HttpURLConnection
            conn.connectTimeout = 15_000
            conn.readTimeout = 30_000
            try {
                if (conn.responseCode != 200) return null
                conn.inputStream.use { it.readBytes() }
            } finally {
                conn.disconnect()
            }
        } catch (_: Exception) {
            return null
        }

        // Decode near 1200px on the long side: enough for the colour sample
        // and the widget, without holding a full-size camera photo.
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
        var sample = 1
        while (max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= 1200) sample *= 2
        val photo = BitmapFactory.decodeByteArray(
            bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample },
        ) ?: return null

        val dominant = dominantColorOf(photo)

        val dir = photoFile(story.dateKey).parentFile!!
        dir.mkdirs()
        dir.listFiles()?.forEach { it.delete() }
        val longSide = max(photo.width, photo.height)
        val scaled = if (longSide > 800) {
            val f = 800f / longSide
            Bitmap.createScaledBitmap(photo, (photo.width * f).toInt(), (photo.height * f).toInt(), true)
        } else photo
        photoFile(story.dateKey).outputStream().use { scaled.compress(Bitmap.CompressFormat.JPEG, 88, it) }
        return dominant
    }

    companion object {
        /// Same 24×24 sample grid as `dominantColorOf` in story_colors.dart.
        /// The app samples the full-size photo and this samples a smaller
        /// decode, so the two can differ by a shade; the app's exact colours
        /// replace these as soon as it opens the story.
        fun dominantColorOf(image: Bitmap): Int {
            val grid = 24
            var r = 0L
            var g = 0L
            var b = 0L
            var count = 0
            for (gy in 0 until grid) {
                val y = ((gy + 0.5) / grid * image.height).toInt().coerceIn(0, image.height - 1)
                for (gx in 0 until grid) {
                    val x = ((gx + 0.5) / grid * image.width).toInt().coerceIn(0, image.width - 1)
                    val p = image.getPixel(x, y)
                    r += p shr 16 and 0xFF
                    g += p shr 8 and 0xFF
                    b += p and 0xFF
                    count++
                }
            }
            fun avg(sum: Long) = Math.round(sum.toDouble() / count).toInt()
            return (0xFF shl 24) or (avg(r) shl 16) or (avg(g) shl 8) or avg(b)
        }
    }
}
