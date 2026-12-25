package com.margelo.nitro.app.ota

import java.io.File

/**
 * The bundle downloaded over the air and what is known about it.
 *
 * `current` is the single source of truth: one small file, replaced atomically,
 * that names the version and the native build it was stored for. A crash at any
 * point leaves either the previous bundle or the new one, never a mix.
 */
internal class OtaStore(private val directory: File, val nativeBuild: Long) {
  private val pointer = File(directory, "current")
  private val attempts = File(directory, "attempts")
  private val rejected = File(directory, "rejected")

  /** Version of the stored bundle that this binary can run, or null. */
  fun version(): String? {
    val lines = read(pointer)?.lines() ?: return null
    // A store update ships a newer bundle and maybe another framework.
    if (lines.size != 2 || lines[1] != nativeBuild.toString() || !VERSION.matches(lines[0])) return null
    return if (bundle(lines[0]).exists()) lines[0] else null
  }

  fun rejectedVersion(): String = read(rejected).orEmpty()

  fun store(bytes: ByteArray, version: String) {
    require(bytes.isNotEmpty()) { "Empty bundle" }
    require(VERSION.matches(version)) { "Invalid version" }
    directory.mkdirs()
    replace(bundle(version), bytes)
    attempts.delete()
    replace(pointer, "$version\n$nativeBuild".toByteArray())
    // The running bundle may be mapped in memory; unlinking it is safe.
    directory.listFiles { file -> file.extension == "hbc" && file != bundle(version) }?.forEach { it.delete() }
  }

  /** Picks the bundle for this start and counts the attempt until it is confirmed. */
  fun resolve(): File? {
    val version = version()
    if (version == null) {
      clear()
      return null
    }
    val state = read(attempts).orEmpty()
    if (state != CONFIRMED) {
      val count = state.toIntOrNull() ?: 0
      if (count >= MAX_ATTEMPTS) {
        reject()
        return null
      }
      replace(attempts, "${count + 1}".toByteArray())
    }
    return bundle(version)
  }

  fun isConfirmed(): Boolean = read(attempts) == CONFIRMED

  fun confirm() {
    if (version() != null) replace(attempts, CONFIRMED.toByteArray())
  }

  /** Drops a bundle that failed and remembers its version, so it is not fetched again. */
  fun reject() {
    val version = version()
    clear()
    if (version != null) replace(rejected, version.toByteArray())
  }

  fun clear() {
    pointer.delete()
    attempts.delete()
    directory.listFiles { file -> file.extension == "hbc" }?.forEach { it.delete() }
  }

  private fun bundle(version: String) = File(directory, "$version.hbc")

  private fun read(file: File): String? = if (file.exists()) file.readText() else null

  private fun replace(file: File, bytes: ByteArray) {
    val temporary = File(directory, "${file.name}.tmp")
    temporary.outputStream().use { stream ->
      stream.write(bytes)
      stream.fd.sync()
    }
    check(temporary.renameTo(file)) { "Could not write ${file.name}" }
  }

  private companion object {
    val VERSION = Regex("""\d{1,10}\.\d{1,10}\.\d{1,10}""")
    const val CONFIRMED = "ok"
    const val MAX_ATTEMPTS = 2
  }
}
