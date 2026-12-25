internal import NitroModules
import Foundation
import UIKit
import UniformTypeIdentifiers

/// Share sheet and document picker. Both are presented from the top view
/// controller on the main thread; nothing is stored here beyond the delegate
/// that the picker keeps alive while it is on screen.
final class HybridTransfer: HybridTransferSpec {
  private var pickerDelegate: DocumentPickerDelegate?

  func shareFile(filename: String, content: String, mimeType: String) throws -> Promise<Void> {
    let promise = Promise_void.pending()
    let safeName = filename.replacingOccurrences(of: "/", with: "_")
    let fileURL = FileManager.default.temporaryDirectory.appendingPathComponent(safeName)
    do {
      try content.write(to: fileURL, atomically: true, encoding: .utf8)
    } catch {
      promise.reject(error: error)
      return promise
    }

    DispatchQueue.main.async {
      guard let presenter = Self.topPresenter() else {
        promise.reject(error: NSError(domain: "Transfer", code: 1, userInfo: [NSLocalizedDescriptionKey: "Sem tela para compartilhar"]))
        return
      }
      let sheet = UIActivityViewController(activityItems: [fileURL], applicationActivities: nil)
      if let popover = sheet.popoverPresentationController {
        popover.sourceView = presenter.view
        popover.sourceRect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 0, height: 0)
      }
      presenter.present(sheet, animated: true) {
        promise.resolve(result: ())
      }
    }
    return promise
  }

  func pickTextFile() throws -> Promise<String> {
    let promise = Promise_swift__String.pending()
    DispatchQueue.main.async {
      guard let presenter = Self.topPresenter() else {
        promise.reject(error: NSError(domain: "Transfer", code: 1, userInfo: [NSLocalizedDescriptionKey: "Sem tela para escolher o arquivo"]))
        return
      }
      let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.json, .plainText, .commaSeparatedText], asCopy: true)
      let delegate = DocumentPickerDelegate { result in
        switch result {
        case .success(let url):
          do {
            let text = try String(contentsOf: url, encoding: .utf8)
            promise.resolve(result: text)
          } catch {
            promise.reject(error: error)
          }
        case .failure:
          promise.resolve(result: "")
        }
      }
      self.pickerDelegate = delegate
      picker.delegate = delegate
      presenter.present(picker, animated: true)
    }
    return promise
  }

  private static func topPresenter() -> UIViewController? {
    let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
    var controller = scene?.windows.first(where: { $0.isKeyWindow })?.rootViewController
      ?? scene?.windows.first?.rootViewController
    while let presented = controller?.presentedViewController {
      controller = presented
    }
    return controller
  }
}

private final class DocumentPickerDelegate: NSObject, UIDocumentPickerDelegate {
  private let completion: (Result<URL, Error>) -> Void

  init(completion: @escaping (Result<URL, Error>) -> Void) {
    self.completion = completion
  }

  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    if let url = urls.first {
      completion(.success(url))
    } else {
      completion(.failure(NSError(domain: "Transfer", code: 2, userInfo: [NSLocalizedDescriptionKey: "Nenhum arquivo escolhido"])))
    }
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    completion(.failure(NSError(domain: "Transfer", code: 3, userInfo: [NSLocalizedDescriptionKey: "Cancelado"])))
  }
}
