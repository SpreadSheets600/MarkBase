package dev.markbase.markbase

import android.app.Activity
import android.content.ClipboardManager
import android.content.Context

/**
 * Saves the link on the clipboard to the Inbox. Launched from the quick-settings tile and the
 * launcher shortcut. Android only lets an app read the clipboard once its window has focus.
 */
class QuickSaveActivity : Activity() {
    private var started = false

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (!hasFocus || started) return
        started = true
        val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        val text = clipboard.primaryClip?.getItemAt(0)?.coerceToText(this)?.toString().orEmpty()
        Saver.run(this, text)
    }
}
