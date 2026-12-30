import Foundation
#if canImport(FoundationModels)
import FoundationModels
#endif

/// IA da Apple que roda no próprio aparelho. Nada sai dele, e não há custo.
/// Este arquivo não depende do Expo: scripts/qa/apple o compila também no Mac.
enum AppleIntelligence {
  struct Failure: LocalizedError {
    let kind: String
    let detail: String
    var errorDescription: String? { "\(kind): \(detail)" }
  }

  static func status() -> String {
    #if canImport(FoundationModels)
    guard #available(iOS 26.0, macOS 26.0, *) else { return "old-system" }
    let model = SystemLanguageModel.default
    switch model.availability {
    case .available:
      return model.supportsLocale(Locale(identifier: "pt_BR")) ? "available" : "no-portuguese"
    case .unavailable(.deviceNotEligible): return "not-eligible"
    case .unavailable(.appleIntelligenceNotEnabled): return "turned-off"
    case .unavailable(.modelNotReady): return "not-ready"
    case .unavailable: return "unavailable"
    }
    #else
    return "old-system"
    #endif
  }

  /// Devolve a leitura em JSON, no formato de AiReading (src/core/identify/ai.ts).
  static func read(instructions: String, prompt: String, seconds: Double = 45) async throws -> String {
    #if canImport(FoundationModels)
    guard #available(iOS 26.0, macOS 26.0, *) else { throw Failure(kind: "failed", detail: "old-system") }
    return try await withThrowingTaskGroup(of: String.self) { group in
      group.addTask { try await respond(instructions: instructions, prompt: prompt) }
      group.addTask {
        try await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
        throw Failure(kind: "timeout", detail: "\(Int(seconds)) s")
      }
      defer { group.cancelAll() }
      return try await group.next()!
    }
    #else
    throw Failure(kind: "failed", detail: "old-system")
    #endif
  }

  #if canImport(FoundationModels)
  @available(iOS 26.0, macOS 26.0, *)
  private static func respond(instructions: String, prompt: String) async throws -> String {
    // Uma sessão por Reel: a conversa anterior não ocupa espaço nem influencia a próxima.
    let session = LanguageModelSession(instructions: instructions)
    do {
      let reading = try await session.respond(to: prompt, generating: ReelReading.self, options: GenerationOptions(sampling: .greedy)).content
      let works = reading.works.map { w -> [String: Any] in
        ["title": w.title, "quote": w.quote, "role": w.role.rawValue, "kind": w.kind.rawValue, "year": w.year, "people": w.people]
      }
      let json: [String: Any] = ["works": works, "isList": reading.isList, "plotGuess": reading.plotGuess]
      return String(decoding: try JSONSerialization.data(withJSONObject: json), as: UTF8.self)
    } catch {
      let text = String(describing: error)
      let lower = text.lowercased()
      let kind = lower.contains("context") ? "context" : lower.contains("refus") || lower.contains("guardrail") ? "refusal" : "failed"
      throw Failure(kind: kind, detail: String(text.prefix(160)))
    }
  }
  #endif
}

#if canImport(FoundationModels)
@available(iOS 26.0, macOS 26.0, *)
@Generable(description: "Filmes e séries presentes nas pistas")
struct ReelReading {
  @Guide(description: "Obras cujo nome aparece nas pistas", .maximumCount(10))
  var works: [ReelWork]
  @Guide(description: "true se o vídeo recomenda várias obras")
  var isList: Bool
  @Guide(description: "Só se nenhum nome aparece: título deduzido pela história, ou vazio")
  var plotGuess: String
}

@available(iOS 26.0, macOS 26.0, *)
@Generable
struct ReelWork {
  @Guide(description: "Nome da obra como está nas pistas")
  var title: String
  @Guide(description: "Trecho exato, com até 15 palavras")
  var quote: String
  var role: ReelRole
  var kind: ReelKind
  @Guide(description: "Ano citado, ou vazio")
  var year: String
  @Guide(description: "Atores, direção e personagens citados junto da obra", .maximumCount(4))
  var people: [String]
}

@available(iOS 26.0, macOS 26.0, *)
@Generable
enum ReelRole: String { case recommended, compared, mentioned }

@available(iOS 26.0, macOS 26.0, *)
@Generable
enum ReelKind: String { case movie, tv, unknown }
#endif
