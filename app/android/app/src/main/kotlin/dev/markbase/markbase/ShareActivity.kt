package dev.markbase.markbase

import android.app.Activity
import android.content.Intent
import android.os.Bundle

/** Share target. Saves the shared link to the Inbox without opening the app. */
class ShareActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Saver.run(this, intent.getStringExtra(Intent.EXTRA_TEXT).orEmpty())
    }
}
