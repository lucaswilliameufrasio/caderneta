package com.margelo.nitro.app.ota

import com.margelo.nitro.core.ArrayBuffer
import com.margelo.nitro.renderer.HybridApplication

class HybridOta : HybridOtaSpec() {
  override fun nativeBuild(): Double = OtaHost.store.nativeBuild.toDouble()

  override fun storedVersion(): String = OtaHost.store.version().orEmpty()

  override fun rejectedVersion(): String = OtaHost.store.rejectedVersion()

  override fun store(bytes: ArrayBuffer, version: String) = OtaHost.stored(bytes.toByteArray(), version)

  override fun confirmLaunch() = OtaHost.confirm()

  override fun clear() = OtaHost.store.clear()

  override fun reload() = HybridApplication.reloadRuntime()

  companion object : HybridOtaSpec.Companion {
    override fun constructor() = HybridOta()
  }
}
