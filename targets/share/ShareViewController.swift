import UIKit
import UniformTypeIdentifiers

/// Recebe o link do Instagram, guarda uma cópia e abre o CineShelf.
final class ShareViewController: UIViewController {
  private let card = UIView()
  private let message = UILabel()
  private let spinner = UIActivityIndicatorView(style: .medium)
  private var started = false

  override func viewDidLoad() {
    super.viewDidLoad()
    buildInterface()
  }

  override func viewDidAppear(_ animated: Bool) {
    super.viewDidAppear(animated)
    guard !started else { return }
    started = true
    Task { @MainActor in await receive() }
  }

  @MainActor
  private func receive() async {
    let payload = await readPayload()
    guard !payload.isEmpty else {
      await finish("Não encontrei link, texto ou imagem legível neste conteúdo.", after: 2.2)
      return
    }
    let stored = ShareInbox.save(payload, groups: appGroups())
    if let link = payload.deepLink(), await openHostApp(link) {
      await finish(nil, after: 0.3)
    } else if stored {
      await finish("Reel guardado. Abra o CineShelf para concluir.", after: 1.8)
    } else {
      await finish("Não foi possível abrir o CineShelf. Copie o link do Reel e cole no app.", after: 3)
    }
  }

  // MARK: - Leitura

  @MainActor
  private func readPayload() async -> SharedPayload {
    var payload = SharedPayload(id: UUID().uuidString)
    let items = (extensionContext?.inputItems as? [NSExtensionItem]) ?? []
    var texts: [String] = []

    for item in items {
      for provider in item.attachments ?? [] {
        if payload.url == nil, provider.hasItemConformingToTypeIdentifier(UTType.url.identifier) {
          let value = await load(provider, UTType.url.identifier)
          if let url = value as? URL, !url.isFileURL {
            payload.url = url.absoluteString
          } else if let data = value as? Data {
            payload.url = String(data: data, encoding: .utf8)
          }
        } else if provider.hasItemConformingToTypeIdentifier(UTType.movie.identifier) {
          await readVideo(provider, into: &payload)
        } else if provider.hasItemConformingToTypeIdentifier(UTType.image.identifier) {
          message.text = "Lendo a imagem…"
          if let data = await loadData(provider, UTType.image.identifier) {
            let lines = await Task.detached { (try? MediaText.readImage(data: data)) ?? [] }.value
            payload.ocr = lines.joined(separator: "\n")
          }
        } else if provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) {
          let value = await load(provider, UTType.plainText.identifier)
          if let text = value as? String {
            texts.append(text)
          } else if let data = value as? Data, let text = String(data: data, encoding: .utf8) {
            texts.append(text)
          }
        }
      }
      if let text = item.attributedContentText?.string { texts.append(text) }
      if let title = item.attributedTitle?.string { texts.append(title) }
    }

    var seen = Set<String>()
    let unique = texts
      .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
      .filter { !$0.isEmpty && seen.insert($0).inserted }
    if !unique.isEmpty { payload.text = unique.joined(separator: "\n") }
    if payload.ocr?.isEmpty == true, payload.url == nil, payload.text == nil { payload.ocr = nil }
    return payload
  }

  /// Com App Group, o vídeo segue inteiro para o app. Sem ele, só o texto da tela é lido aqui.
  @MainActor
  private func readVideo(_ provider: NSItemProvider, into payload: inout SharedPayload) async {
    message.text = "Preparando o vídeo…"
    let id = payload.id
    let groups = appGroups()
    let (name, copy): (String?, URL?) = await withCheckedContinuation { continuation in
      // O arquivo só existe dentro deste bloco, por isso é copiado antes de sair.
      _ = provider.loadFileRepresentation(forTypeIdentifier: UTType.movie.identifier) { url, _ in
        guard let url else { return continuation.resume(returning: (nil, nil)) }
        if let name = ShareInbox.store(video: url, id: id, groups: groups) {
          return continuation.resume(returning: (name, nil))
        }
        let target = FileManager.default.temporaryDirectory.appendingPathComponent("\(id).\(url.pathExtension)")
        let copied = (try? FileManager.default.copyItem(at: url, to: target)) != nil
        continuation.resume(returning: (nil, copied ? target : nil))
      }
    }
    payload.media = name
    if let copy {
      let lines = await Task.detached { (try? await MediaText.readVideo(at: copy, limit: 6)) ?? [] }.value
      payload.ocr = lines.joined(separator: "\n")
      try? FileManager.default.removeItem(at: copy)
    }
  }

  @MainActor
  private func loadData(_ provider: NSItemProvider, _ type: String) async -> Data? {
    let data: Data? = await withCheckedContinuation { continuation in
      _ = provider.loadDataRepresentation(forTypeIdentifier: type) { data, _ in continuation.resume(returning: data) }
    }
    if let data { return data }
    // A tela de captura do iOS entrega a imagem já aberta, sem arquivo.
    return (await load(provider, type) as? UIImage)?.pngData()
  }

  @MainActor
  private func load(_ provider: NSItemProvider, _ type: String) async -> NSSecureCoding? {
    await withCheckedContinuation { continuation in
      provider.loadItem(forTypeIdentifier: type, options: nil) { value, _ in
        // Volta à thread principal, a única que usa o valor.
        DispatchQueue.main.async { continuation.resume(returning: value) }
      }
    }
  }

  /// Ferramentas de sideload podem renomear o grupo ao reassinar o app.
  private func appGroups() -> [String] {
    let info = Bundle.main.infoDictionary ?? [:]
    let renamed = info["ALTAppGroups"] as? [String] ?? []
    let declared = info["CineShelfAppGroup"] as? String
    return renamed + [declared].compactMap { $0 }
  }

  // MARK: - Abrir o app

  /// Extensões não têm UIApplication.shared; o objeto é alcançado pela cadeia de resposta.
  /// A Apple não documenta esse caminho para Share Extensions, por isso existe a caixa de entrada.
  @MainActor
  private func openHostApp(_ url: URL) async -> Bool {
    var responder: UIResponder? = self
    while let current = responder {
      if let application = current as? UIApplication {
        return await withCheckedContinuation { continuation in
          application.open(url, options: [:]) { continuation.resume(returning: $0) }
        }
      }
      responder = current.next
    }
    return false
  }

  @MainActor
  private func finish(_ text: String?, after seconds: Double) async {
    if let text {
      spinner.stopAnimating()
      spinner.isHidden = true
      message.text = text
      UIAccessibility.post(notification: .announcement, argument: text)
    }
    try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
    extensionContext?.completeRequest(returningItems: nil)
  }

  // MARK: - Interface

  private func buildInterface() {
    view.backgroundColor = UIColor.black.withAlphaComponent(0.45)
    overrideUserInterfaceStyle = .dark

    card.backgroundColor = UIColor(red: 0.09, green: 0.09, blue: 0.10, alpha: 1)
    card.layer.cornerRadius = 22
    card.layer.cornerCurve = .continuous

    message.text = "Enviando para o CineShelf…"
    message.font = .preferredFont(forTextStyle: .headline)
    message.adjustsFontForContentSizeCategory = true
    message.textColor = UIColor(red: 0.96, green: 0.94, blue: 0.90, alpha: 1)
    message.numberOfLines = 0
    message.textAlignment = .center
    spinner.color = message.textColor
    spinner.startAnimating()

    let stack = UIStackView(arrangedSubviews: [spinner, message])
    stack.axis = .vertical
    stack.spacing = 14
    stack.translatesAutoresizingMaskIntoConstraints = false
    card.translatesAutoresizingMaskIntoConstraints = false
    card.addSubview(stack)
    view.addSubview(card)

    NSLayoutConstraint.activate([
      card.centerXAnchor.constraint(equalTo: view.centerXAnchor),
      card.centerYAnchor.constraint(equalTo: view.centerYAnchor),
      card.widthAnchor.constraint(lessThanOrEqualToConstant: 320),
      card.leadingAnchor.constraint(greaterThanOrEqualTo: view.leadingAnchor, constant: 32),
      stack.topAnchor.constraint(equalTo: card.topAnchor, constant: 26),
      stack.bottomAnchor.constraint(equalTo: card.bottomAnchor, constant: -26),
      stack.leadingAnchor.constraint(equalTo: card.leadingAnchor, constant: 24),
      stack.trailingAnchor.constraint(equalTo: card.trailingAnchor, constant: -24),
    ])
  }
}
