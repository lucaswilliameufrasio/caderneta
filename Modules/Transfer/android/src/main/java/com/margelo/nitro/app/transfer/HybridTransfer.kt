package com.margelo.nitro.app.transfer

import android.content.ClipData
import android.content.Intent
import androidx.core.content.FileProvider
import com.margelo.nitro.core.Promise
import java.io.File

class HybridTransfer : HybridTransferSpec() {
  override fun shareFile(filename: String, content: String, mimeType: String): Promise<Unit> {
    val promise = Promise<Unit>()
    val activity = TransferHost.current()
    if (activity == null) {
      promise.reject(IllegalStateException("app sem tela para abrir o compartilhamento"))
      return promise
    }

    activity.runOnUiThread {
      try {
        val directory = File(activity.cacheDir, "share").apply { mkdirs() }
        val file = File(directory, filename.replace('/', '_'))
        file.writeText(content, Charsets.UTF_8)

        val uri = FileProvider.getUriForFile(
          activity,
          "${activity.packageName}.fileprovider",
          file,
        )
        val send = Intent(Intent.ACTION_SEND).apply {
          type = mimeType
          putExtra(Intent.EXTRA_STREAM, uri)
          // ClipData carries the read grant to the chooser preview and the target.
          clipData = ClipData.newUri(activity.contentResolver, "share", uri)
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        val chooser = Intent.createChooser(send, null).apply {
          addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        activity.startActivity(chooser)
        promise.resolve(Unit)
      } catch (error: Exception) {
        promise.reject(error)
      }
    }
    return promise
  }

  override fun pickTextFile(): Promise<String> {
    val promise = Promise<String>()
    val activity = TransferHost.current()
    if (activity == null) {
      promise.reject(IllegalStateException("app sem tela para abrir o seletor de arquivo"))
      return promise
    }

    activity.runOnUiThread {
      try {
        TransferHost.pick(activity) { result ->
          result.fold(
            onSuccess = { promise.resolve(it) },
            onFailure = { promise.reject(it) },
          )
        }
      } catch (error: Exception) {
        promise.reject(error)
      }
    }
    return promise
  }

  companion object : HybridTransferSpec.Companion {
    override fun constructor() = HybridTransfer()
  }
}
