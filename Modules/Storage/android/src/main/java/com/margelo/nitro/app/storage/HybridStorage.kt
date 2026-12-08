package com.margelo.nitro.app.storage

import java.io.File

class HybridStorage : HybridStorageSpec() {
  private val directory: File
    get() = File(StorageContext.filesDirectory(), "caderneta")

  private fun file(key: String): File {
    val name = key.replace("/", "_")
    return File(directory, "$name.json")
  }

  override fun read(key: String): String {
    val target = file(key)
    return if (target.exists()) target.readText() else ""
  }

  override fun write(key: String, value: String) {
    directory.mkdirs()
    val target = file(key)
    // Write to a sibling then rename, so a crash never leaves half a ledger.
    val tmp = File(directory, "${target.name}.tmp")
    tmp.writeText(value)
    if (!tmp.renameTo(target)) {
      target.delete()
      check(tmp.renameTo(target)) { "could not replace the stored file" }
    }
  }

  override fun remove(key: String) {
    file(key).delete()
  }

  companion object : HybridStorageSpec.Companion {
    override fun constructor() = HybridStorage()
  }
}
