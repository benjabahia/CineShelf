package com.cineshelf.share

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.MimeTypeMap
import java.io.File
import java.util.UUID
import kotlin.concurrent.thread

/**
 * Recebe ACTION_SEND, guarda a partilha e abre o app em cineshelf://share, como no iOS.
 * Não tem interface: funciona com o app fechado ou em segundo plano, e termina.
 */
class ShareReceiverActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    if (savedInstanceState != null || intent?.action != Intent.ACTION_SEND) return finish()
    val source = intent
    // A cópia do vídeo sai da thread principal; a permissão de leitura dura enquanto esta tela existir.
    thread {
      val id = UUID.randomUUID().toString()
      val entry = runCatching { read(source, id) }.getOrNull()
      runOnUiThread {
        if (entry != null) forward(entry)
        finish()
      }
    }
  }

  private fun read(source: Intent, id: String): Map<String, String>? {
    val text = source.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString().orEmpty()
    val subject = source.getStringExtra(Intent.EXTRA_SUBJECT).orEmpty()
    val content = listOf(subject, text).filter { it.isNotBlank() }.distinct().joinToString("\n")
    val entry = mutableMapOf("id" to id)
    if (content.isNotBlank()) entry["text"] = content.take(8000)

    streamOf(source)?.let { uri ->
      val type = contentResolver.getType(uri) ?: source.type.orEmpty()
      val kind = when {
        type.startsWith("video/") -> "video"
        type.startsWith("image/") -> "image"
        else -> null
      }
      if (kind != null && uri.scheme == "content") {
        val extension = MimeTypeMap.getSingleton().getExtensionFromMimeType(type) ?: if (kind == "video") "mp4" else "jpg"
        val target = File(Inbox.folder(this), "$id.$extension")
        val copied = runCatching {
          contentResolver.openInputStream(uri)!!.use { input -> target.outputStream().use { input.copyTo(it) } }
        }
        if (copied.isSuccess) {
          entry["media"] = target.name
          entry["mediaKind"] = kind
        } else {
          target.delete()
        }
      }
    }
    if (entry.size == 1) return null
    Inbox.save(applicationContext, entry)
    return entry
  }

  @Suppress("DEPRECATION")
  private fun streamOf(source: Intent): Uri? =
    if (Build.VERSION.SDK_INT >= 33) source.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
    else source.getParcelableExtra(Intent.EXTRA_STREAM)

  private fun forward(entry: Map<String, String>) {
    val link = Uri.Builder().scheme("cineshelf").authority("share").appendQueryParameter("id", entry["id"])
    entry["text"]?.let { link.appendQueryParameter("text", it) }
    startActivity(
      Intent(Intent.ACTION_VIEW, link.build())
        .setPackage(packageName)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    )
  }
}
