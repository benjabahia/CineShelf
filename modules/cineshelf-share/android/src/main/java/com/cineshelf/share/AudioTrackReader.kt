package com.cineshelf.share

import android.content.Context
import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import java.io.File
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.UUID

/** Extrai o som de um vídeo no formato que o Whisper lê: WAV, 16 kHz, mono, 16 bits. */
internal object AudioTrackReader {
  private const val RATE = 16000

  /** Devolve null se o arquivo não tiver faixa de áudio. */
  fun extract(context: Context, uri: Uri, maxSeconds: Double): File? {
    val extractor = MediaExtractor()
    try {
      extractor.setDataSource(context, uri, null)
      val track = (0 until extractor.trackCount).firstOrNull {
        extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
      } ?: return null
      extractor.selectTrack(track)
      val target = File(context.cacheDir, "${UUID.randomUUID()}.wav")
      try {
        decode(extractor, extractor.getTrackFormat(track), target, (maxSeconds * 1_000_000).toLong())
      } catch (error: Exception) {
        target.delete()
        throw error
      }
      return target
    } finally {
      extractor.release()
    }
  }

  private fun decode(extractor: MediaExtractor, input: MediaFormat, target: File, maxMicros: Long) {
    val codec = MediaCodec.createDecoderByType(input.getString(MediaFormat.KEY_MIME)!!)
    try {
      codec.configure(input, null, null, 0)
      codec.start()
      RandomAccessFile(target, "rw").use { file ->
        file.setLength(44)
        file.seek(44)
        var resampler = Resampler(input.getInteger(MediaFormat.KEY_SAMPLE_RATE), input.getInteger(MediaFormat.KEY_CHANNEL_COUNT), false)
        val info = MediaCodec.BufferInfo()
        var inputDone = false
        while (true) {
          if (!inputDone) {
            val slot = codec.dequeueInputBuffer(10_000)
            if (slot >= 0) {
              val size = extractor.readSampleData(codec.getInputBuffer(slot)!!, 0)
              if (size < 0 || extractor.sampleTime > maxMicros) {
                codec.queueInputBuffer(slot, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                inputDone = true
              } else {
                codec.queueInputBuffer(slot, 0, size, extractor.sampleTime, 0)
                extractor.advance()
              }
            }
          }
          val slot = codec.dequeueOutputBuffer(info, 10_000)
          if (slot == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
            val format = codec.outputFormat
            val isFloat = format.containsKey(MediaFormat.KEY_PCM_ENCODING) &&
              format.getInteger(MediaFormat.KEY_PCM_ENCODING) == AudioFormat.ENCODING_PCM_FLOAT
            resampler = Resampler(format.getInteger(MediaFormat.KEY_SAMPLE_RATE), format.getInteger(MediaFormat.KEY_CHANNEL_COUNT), isFloat)
          } else if (slot >= 0) {
            val buffer = codec.getOutputBuffer(slot)!!
            buffer.position(info.offset).limit(info.offset + info.size)
            file.write(resampler.convert(buffer.order(ByteOrder.nativeOrder())))
            codec.releaseOutputBuffer(slot, false)
            if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
          }
        }
        val size = (file.filePointer - 44).toInt()
        file.seek(0)
        file.write(header(size))
      }
    } finally {
      codec.release()
    }
  }

  /** Mistura os canais e interpola para 16 kHz, mantendo a posição entre blocos. */
  private class Resampler(rate: Int, private val channels: Int, private val isFloat: Boolean) {
    private val step = rate.toDouble() / RATE
    private var position = 0.0
    private var previous = 0f

    fun convert(input: ByteBuffer): ByteArray {
      val frames = input.remaining() / ((if (isFloat) 4 else 2) * channels)
      val mono = FloatArray(frames) {
        var sum = 0f
        repeat(channels) { sum += if (isFloat) input.float * 32767f else input.short.toFloat() }
        sum / channels
      }
      val out = ByteBuffer.allocate(((frames / step).toInt() + 2) * 2).order(ByteOrder.LITTLE_ENDIAN)
      // A posição -1 é a última amostra do bloco anterior.
      while (position < frames) {
        val at = position.toInt()
        val a = if (at == 0) previous else mono[at - 1]
        val value = a + (mono[at] - a) * (position - at).toFloat()
        out.putShort(value.coerceIn(-32768f, 32767f).toInt().toShort())
        position += step
      }
      position -= frames
      if (frames > 0) previous = mono[frames - 1]
      return out.array().copyOf(out.position())
    }
  }

  private fun header(size: Int): ByteArray =
    ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN)
      .put("RIFF".toByteArray()).putInt(36 + size).put("WAVEfmt ".toByteArray())
      .putInt(16).putShort(1).putShort(1).putInt(RATE).putInt(RATE * 2).putShort(2).putShort(16)
      .put("data".toByteArray()).putInt(size).array()
}
