import Foundation
import FoundationModels
import Speech

@main
struct Disponibilidade {
  static func main() async {
    let model = SystemLanguageModel.default
    print("IA:", model.availability)
    print("idiomas:", model.supportedLanguages.map { $0.maximalIdentifier }.sorted())
    print("pt-BR:", model.supportsLocale(Locale(identifier: "pt_BR")))
    if case .available = model.availability {
      do {
        let session = LanguageModelSession(instructions: "Responda em português, só com o nome do filme recomendado.")
        let start = Date()
        let answer = try await session.respond(to: "Se você gostou de Corra!, precisa assistir a esse filme. O nome é Nós.")
        print("resposta:", answer.content, "em", Date().timeIntervalSince(start), "s")
      } catch { print("erro:", error) }
    }
    let locales = await SpeechTranscriber.supportedLocales
    print("transcrição:", SpeechTranscriber.isAvailable, locales.map { $0.identifier(.bcp47) }.sorted())
    let dictation = await DictationTranscriber.supportedLocales
    print("ditado:", dictation.map { $0.identifier(.bcp47) }.sorted())
  }
}
