package com.margelo.nitro.app.transfer

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import com.margelo.nitroui.runtime.NitroActivity
import com.margelo.nitroui.runtime.NitroActivityInitializer
import java.lang.ref.WeakReference

/**
 * Keeps the running Activity so the module can launch the share sheet and the
 * document picker, and routes the picker's `onActivityResult` back to the
 * Promise that is waiting for it.
 */
object TransferHost : NitroActivityInitializer {
  private const val PICK_REQUEST = 0x5452
  private const val MAX_CHARS = 2_000_000

  private var activity: WeakReference<NitroActivity>? = null
  private var pending: ((Result<String>) -> Unit)? = null

  override fun onCreate(activity: NitroActivity) {
    this.activity = WeakReference(activity)
  }

  fun current(): NitroActivity? = activity?.get()

  fun pick(activity: NitroActivity, onResult: (Result<String>) -> Unit) {
    pending?.invoke(Result.failure(IllegalStateException("outra escolha substituiu esta")))
    pending = onResult
    val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
      addCategory(Intent.CATEGORY_OPENABLE)
      type = "*/*"
      putExtra(
        Intent.EXTRA_MIME_TYPES,
        arrayOf("application/json", "text/plain", "text/comma-separated-values"),
      )
    }
    activity.startActivityForResult(intent, PICK_REQUEST)
  }

  /** Called from `MainActivity.onActivityResult`. */
  fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
    if (requestCode != PICK_REQUEST) {
      return
    }
    val callback = pending ?: return
    pending = null

    if (resultCode != Activity.RESULT_OK) {
      callback(Result.success(""))
      return
    }
    val uri: Uri = data?.data ?: run {
      callback(Result.success(""))
      return
    }
    val activity = current() ?: run {
      callback(Result.failure(IllegalStateException("a tela fechou durante a escolha")))
      return
    }

    try {
      val stream = activity.contentResolver.openInputStream(uri)
        ?: throw IllegalStateException("não foi possível abrir o arquivo")
      stream.bufferedReader(Charsets.UTF_8).use { reader ->
        val out = StringBuilder()
        val buffer = CharArray(8192)
        var total = 0
        while (true) {
          val read = reader.read(buffer)
          if (read < 0) {
            break
          }
          total += read
          if (total > MAX_CHARS) {
            throw IllegalArgumentException("arquivo grande demais para ser um backup")
          }
          out.append(buffer, 0, read)
        }
        callback(Result.success(out.toString()))
      }
    } catch (error: Exception) {
      callback(Result.failure(error))
    }
  }
}
