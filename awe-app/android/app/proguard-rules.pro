# flutter_local_notifications saves scheduled notifications with Gson and
# reads them back when the alarm fires. R8 strips the generic signatures Gson
# needs, and the receiver then crashes with "TypeToken must be created with a
# type argument", so the daily reminder never shows in release builds.
# Rules from the plugin's README, which points to Gson's own example.
-keepattributes Signature
-keepattributes *Annotation*
-dontwarn sun.misc.**
-keep class * extends com.google.gson.TypeAdapter
-keep class * implements com.google.gson.TypeAdapterFactory
-keep class * implements com.google.gson.JsonSerializer
-keep class * implements com.google.gson.JsonDeserializer
-keepclassmembers,allowobfuscation class * {
  @com.google.gson.annotations.SerializedName <fields>;
}
-keep,allowobfuscation,allowshrinking class com.google.gson.reflect.TypeToken
-keep,allowobfuscation,allowshrinking class * extends com.google.gson.reflect.TypeToken

# The plugin's own classes, which Gson fills in by reflection.
-keep class com.dexterous.** { *; }
