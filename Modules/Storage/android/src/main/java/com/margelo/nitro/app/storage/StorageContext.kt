package com.margelo.nitro.app.storage

import android.content.Context
import com.margelo.nitroui.runtime.NitroActivity
import com.margelo.nitroui.runtime.NitroActivityInitializer
import java.io.File

/// Captures the application context before JavaScript runs, so the module can
/// resolve a private directory that survives app updates.
object StorageContext : NitroActivityInitializer {
  private var application: Context? = null

  override fun onCreate(activity: NitroActivity) {
    if (application == null) {
      application = activity.applicationContext
    }
  }

  fun filesDirectory(): File =
    requireNotNull(application) { "Storage was used before the Activity started" }.filesDir
}
