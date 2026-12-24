package com.cineshelf.share

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import java.util.UUID

/**
 * Recebe ACTION_SEND e repassa ao app como cineshelf://share, o mesmo endereço usado no iOS.
 * Não tem interface: abre o app, esteja ele fechado ou em segundo plano, e termina.
 */
class ShareReceiverActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (intent?.action == Intent.ACTION_SEND) forward(intent)
    finish()
  }

  private fun forward(source: Intent) {
    val text = source.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString().orEmpty()
    val subject = source.getStringExtra(Intent.EXTRA_SUBJECT).orEmpty()
    val content = listOf(subject, text).filter { it.isNotBlank() }.distinct().joinToString("\n")
    if (content.isBlank()) return

    val link = Uri.Builder()
      .scheme("cineshelf")
      .authority("share")
      .appendQueryParameter("id", UUID.randomUUID().toString())
      .appendQueryParameter("text", content.take(8000))
      .build()
    startActivity(
      Intent(Intent.ACTION_VIEW, link)
        .setPackage(packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    )
  }
}
