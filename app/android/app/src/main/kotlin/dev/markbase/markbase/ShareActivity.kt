package dev.markbase.markbase

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.widget.Toast
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * Share target. Saves the shared link to the Inbox without opening the app. The request runs
 * while this invisible activity is still on screen: a finished activity leaves the process
 * without foreground priority and Android can block its network. Reads the endpoint and token
 * the Flutter app stored.
 */
class ShareActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val text = intent.getStringExtra(Intent.EXTRA_TEXT).orEmpty()
        val url = Regex("https?://\\S+").find(text)?.value
        val prefs = getSharedPreferences("FlutterSharedPreferences", Context.MODE_PRIVATE)
        val endpoint = prefs.getString("flutter.endpoint", null)?.trimEnd('/')
        val token = prefs.getString("flutter.token", null)

        when {
            url == null -> done("No link to save")
            endpoint.isNullOrBlank() || token.isNullOrBlank() -> done("Open MarkBase and sign in first")
            else -> {
                Toast.makeText(this, "Saving to MarkBase", Toast.LENGTH_SHORT).show()
                Thread { done(save(endpoint, token, url, text.replace(url, "").trim())) }.start()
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

    private fun done(message: String) {
        runOnUiThread {
            Toast.makeText(this, message, Toast.LENGTH_LONG).show()
            finish()
        }
    }

    private companion object {
        const val INBOX = "Other bookmarks / Inbox"
    }
}
