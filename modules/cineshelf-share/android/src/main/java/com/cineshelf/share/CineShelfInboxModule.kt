package com.cineshelf.share

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** No Android a entrega é sempre imediata, pela ShareReceiverActivity; não há caixa de entrada. */
class CineShelfInboxModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CineShelfInbox")
    Function("drain") { emptyList<Map<String, String>>() }
  }
}
