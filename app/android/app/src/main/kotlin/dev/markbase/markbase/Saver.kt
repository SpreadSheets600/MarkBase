package dev.markbase.markbase

import android.app.Activity
import android.content.Context
import android.widget.Toast
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * Saves the first link found in [text] to the Inbox using the endpoint and token the Flutter app
 * stored. The request runs while the calling invisible activity is still on screen: a finished
 * activity leaves the process without foreground priority and Android can block its network.
 */
object Saver {
    private const val INBOX = "Other bookmarks / Inbox"

    fun run(activity: Activity, text: String) {
        val url = Regex("https?://\\S+").find(text)?.value
        val prefs = activity.getSharedPreferences("FlutterSharedPreferences", Context.MODE_PRIVATE)
        val endpoint = prefs.getString("flutter.endpoint", null)?.trimEnd('/')
        val token = prefs.getString("flutter.token", null)

        when {
            url == null -> done(activity, "No link to save")
            endpoint.isNullOrBlank() || token.isNullOrBlank() -> done(activity, "Open MarkBase and sign in first")
            else -> {
                Toast.makeText(activity, "Saving to MarkBase", Toast.LENGTH_SHORT).show()
                Thread { done(activity, save(endpoint, token, url, text.replace(url, "").trim())) }.start()
            }
        }
    }

    private fun save(endpoint: String, token: String, url: String, title: String): String {
        return try {
            val conn = URL("$endpoint/v1/bookmarks").openConnection() as HttpURLConnection
            conn.requestMethod = "POST"
            conn.connectTimeout = 10_000
            conn.readTimeout = 20_000
            conn.doOutput = true
            conn.setRequestProperty("Authorization", "Bearer $token")
            conn.setRequestProperty("Content-Type", "application/json")
            val body = JSONObject().put("url", url).put("title", title).put("folder_path", INBOX)
            conn.outputStream.use { it.write(body.toString().toByteArray()) }
            when (conn.responseCode) {
                200 -> "Saved to Inbox: " + JSONObject(conn.inputStream.bufferedReader().readText()).optString("title", url)
                401 -> "Session expired, sign in again"
                else -> "Could not save (${conn.responseCode})"
            }
        } catch (e: Exception) {
            "Could not save: ${e.javaClass.simpleName}"
        }
    }

    private fun done(activity: Activity, message: String) {
        activity.runOnUiThread {
            Toast.makeText(activity, message, Toast.LENGTH_LONG).show()
            activity.finish()
        }
    }
}
