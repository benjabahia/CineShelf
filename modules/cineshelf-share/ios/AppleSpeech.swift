import AVFoundation
import Foundation
#if canImport(Speech)
import Speech
#endif

/// Transcrição do sistema (iOS 26+), feita no aparelho. Aceita nomes prováveis para acertar a grafia.
enum AppleSpeech {
  static func supported(language: String) async -> Bool {
    guard #available(iOS 26.0, macOS 26.0, *) else { return false }
    return await DictationTranscriber.supportedLocale(equivalentTo: Locale(identifier: language)) != nil
  }

  /// nil = este aparelho ou idioma não tem o recurso.
  static func transcribe(_ url: URL, language: String, names: [String]) async throws -> String? {
    guard #available(iOS 26.0, macOS 26.0, *) else { return nil }
    guard let locale = await DictationTranscriber.supportedLocale(equivalentTo: Locale(identifier: language)) else { return nil }
    let transcriber = DictationTranscriber(locale: locale, preset: .longDictation)
    // O pacote do idioma é da Apple, gratuito e compartilhado entre os apps.
    if let request = try await AssetInventory.assetInstallationRequest(supporting: [transcriber]) {
      try await request.downloadAndInstall()
    }
    let analyzer = SpeechAnalyzer(modules: [transcriber])
    if !names.isEmpty {
      let context = AnalysisContext()
      context.contextualStrings = [.general: names]
      try await analyzer.setContext(context)
    }
    let collected = Task { () throws -> String in
      var text = ""
      for try await result in transcriber.results where result.isFinal { text += String(result.text.characters) + " " }
      return text
    }
    do {
      try await analyzer.start(inputAudioFile: AVAudioFile(forReading: url), finishAfterFile: true)
      return try await collected.value.trimmingCharacters(in: .whitespacesAndNewlines)
    } catch {
      collected.cancel()
      await analyzer.cancelAndFinishNow()
      throw error
    }
  }
}
