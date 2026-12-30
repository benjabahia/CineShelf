import AVFoundation
import Foundation

// Testa a parte nativa no Mac do GitHub. As frases são inventadas e lidas por voz sintetizada:
// nenhum áudio, imagem ou texto de Reel sai do computador de desenvolvimento.
@main struct Ensaio {
  static func main() async {
    print("IA:", AppleIntelligence.status())
    do {
      print(try await AppleIntelligence.read(instructions: "Diga quais filmes aparecem.", prompt: "PISTAS\n[FALA]\nO nome do filme é Nós.", seconds: 20))
    } catch { print("IA respondeu com erro, como esperado sem suporte:", error.localizedDescription) }
    print("ditado em português:", await AppleSpeech.supported(language: "pt-BR"))
    let names = ["Nosferatu", "Obsessão", "O Predestinado", "Undertone", "A Hora do Mal", "Vingadores: Doomsday"]
    for path in CommandLine.arguments.dropFirst() {
      for (label, hints) in [("sem nomes", []), ("com nomes", names)] {
        let start = Date()
        do {
          let text = try await AppleSpeech.transcribe(URL(fileURLWithPath: path), language: "pt-BR", names: hints)
          print("[\((path as NSString).lastPathComponent)] \(label) \(String(format: "%.1f", Date().timeIntervalSince(start)))s:", text ?? "sem suporte")
        } catch { print("[\(path)] \(label) erro:", error) }
      }
    }
  }
}
