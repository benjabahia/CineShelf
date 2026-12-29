package com.cineshelf.share

import android.content.Context
import android.net.Uri
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class CineShelfInboxModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("CineShelfInbox")

    Function("drain") { Inbox.drain(context) }

    AsyncFunction("readText") { uri: Uri, isVideo: Boolean ->
      if (isVideo) MediaText.readVideo(context, uri, 40) else MediaText.readImage(context, uri)
    }

    AsyncFunction("extractAudio") { uri: Uri, maxSeconds: Double ->
      AudioTrackReader.extract(context, uri, maxSeconds)?.let { Uri.fromFile(it).toString() }
    }

    // O Android mantém o processo vivo por algum tempo sem pedido explícito.
    AsyncFunction("beginWork") { }
    AsyncFunction("endWork") { }
  }
}
