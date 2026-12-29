package com.cineshelf.share

import android.content.Context
import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.net.Uri
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/** Leitura de texto com o ML Kit embutido no app: roda no aparelho, sem rede. */
internal object MediaText {
  fun readImage(context: Context, uri: Uri): List<String> =
    TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).use { client ->
      linesOf(Tasks.await(client.process(InputImage.fromFilePath(context, uri))))
    }

  /** Separa os quadros na lista devolvida por `readVideo`, como no iPhone. */
  private const val FRAME_BREAK = "\u000C"

  /**
   * Lê até `limit` quadros espalhados do começo ao fim, pulando os quase iguais ao anterior: o nome costuma
   * aparecer nos últimos segundos. Uma passada só, porque aqui cada busca de quadro é lenta.
   */
  fun readVideo(context: Context, uri: Uri, limit: Int): List<String> {
    val retriever = MediaMetadataRetriever()
    try {
      retriever.setDataSource(context, uri)
      val millis = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0
      if (millis <= 0) return emptyList()
      val samples = max(1, min(limit, (millis / 700).toInt()))
      val found = mutableListOf<String>()
      var last: IntArray? = null
      TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).use { client ->
        for (index in 0 until samples) {
          val time = (millis * 1000 * (index + 0.5) / samples).toLong()
          val frame = retriever.getScaledFrameAtTime(time, MediaMetadataRetriever.OPTION_CLOSEST, 1280, 1280) ?: continue
          val current = signature(frame)
          val same = last?.let { difference(it, current) < 3 } ?: false
          if (same) continue
          if (last != null) found.add(FRAME_BREAK)
          last = current
          found.addAll(linesOf(Tasks.await(client.process(InputImage.fromBitmap(frame, 0)))))
        }
      }
      return found
    } finally {
      retriever.release()
    }
  }

  private fun linesOf(text: com.google.mlkit.vision.text.Text) =
    text.textBlocks.flatMap { it.lines }.map { it.text.trim() }.filter { it.isNotEmpty() }

  private fun signature(frame: Bitmap): IntArray {
    val small = Bitmap.createScaledBitmap(frame, 16, 16, true)
    return IntArray(256) { i ->
      val p = small.getPixel(i % 16, i / 16)
      ((p shr 16 and 255) * 30 + (p shr 8 and 255) * 59 + (p and 255) * 11) / 100
    }
  }

  private fun difference(a: IntArray, b: IntArray) = a.indices.sumOf { abs(a[it] - b[it]) } / a.size
}
