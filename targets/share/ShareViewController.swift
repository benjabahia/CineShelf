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
    guard payload.url != nil || payload.text != nil else {
      await finish("Este conteúdo não tem link nem texto.", after: 1.8)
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
    return payload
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
