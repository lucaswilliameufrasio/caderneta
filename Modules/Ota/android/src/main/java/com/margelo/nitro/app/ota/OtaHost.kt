package com.margelo.nitro.app.ota

import android.content.Context
import android.util.Log
import com.margelo.nitro.renderer.HybridApplication
import com.margelo.nitroui.runtime.NitroActivity
import com.margelo.nitroui.runtime.NitroActivityInitializer
import com.margelo.nitroui.runtime.OTABundleDescriptor
import com.margelo.nitroui.runtime.OTABundleProvider
import java.io.File

/** Tells the NitroUI host which bundle to start, before any JavaScript runs. Release builds only. */
object OtaHost : NitroActivityInitializer, OTABundleProvider {
  private var stored: OtaStore? = null
  private var running = false

  internal val store: OtaStore
    get() = requireNotNull(stored) { "Ota was used before the Activity started" }

  override fun onCreate(activity: NitroActivity) {
    if (stored == null) {
      val context = activity.applicationContext
      // Outside the backup: a bundle restored to another binary would not start.
      stored = OtaStore(File(context.noBackupFilesDir, "ota"), nativeBuild(context))
    }
    NitroActivity.otaBundleProvider = this
  }

  override fun resolveBundle(embeddedAssetName: String): OTABundleDescriptor? {
    val file = store.resolve()
    running = file != null
    return file?.let { OTABundleDescriptor(it.absolutePath, "app:///main.hbc", isOTA = true) }
  }

  override fun handleLaunchFailure(bundle: OTABundleDescriptor, error: Throwable): OTABundleDescriptor? {
    Log.w("Ota", "stored bundle failed to start, using the shipped one", error)
    running = false
    store.reject()
    return null
  }

  override fun reportUncaughtError(source: String, message: String) {
    if (!running || store.isConfirmed()) return
    Log.w("Ota", "stored bundle failed before it was confirmed ($source): $message")
    running = false
    store.reject()
    HybridApplication.reloadRuntime()
  }

  internal fun confirm() {
    // A bundle stored during this run has not started yet: only the running one is confirmed.
    if (running) store.confirm()
  }

  internal fun stored(bytes: ByteArray, version: String) {
    store.store(bytes, version)
    running = false
  }

  private fun nativeBuild(context: Context): Long =
    androidx.core.content.pm.PackageInfoCompat.getLongVersionCode(
      context.packageManager.getPackageInfo(context.packageName, 0)
    )
}
