package com.lucaswilliameufrasio.caderneta

import android.content.Intent
import com.margelo.nitro.app.transfer.TransferHost
import com.margelo.nitroui.runtime.NitroActivity

class MainActivity : NitroActivity() {
  @Deprecated("Deprecated in Java")
  override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
    super.onActivityResult(requestCode, resultCode, data)
    TransferHost.onActivityResult(requestCode, resultCode, data)
  }
}
