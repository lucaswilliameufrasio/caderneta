import Foundation
internal import NitroUIRuntime
internal import UIKit

/// Called by the generated app package before any JavaScript runs.
@_cdecl("appOtaInstallHost")
public func appOtaInstallHost() {
  MainActor.assumeIsolated {
    // The host holds this for the life of the process; a reload keeps the same one.
    if NitroUIAppDelegate.otaBundleProvider == nil {
      NitroUIAppDelegate.otaBundleProvider = OtaHost.shared
    }
  }
}

/// Tells the NitroUI host which bundle to start. Release builds only.
@MainActor
final class OtaHost: OTABundleProvider {
  static let shared = OtaHost()

  let store = OtaStore()
  private var running = false

  func resolveBundle(embeddedFileURL: URL) -> OTABundleDescriptor? {
    #if DEBUG
      return nil
    #else
      let prewarm = ProcessInfo.processInfo.environment["ActivePrewarm"] == "1"
      let file = store.resolve(countAttempt: !prewarm)
      running = file != nil
      guard let file, let source = URL(string: "app:///main.hbc") else { return nil }
      return OTABundleDescriptor(fileURL: file, sourceURL: source, isOTA: true)
    #endif
  }

  func handleLaunchFailure(bundle: OTABundleDescriptor, error: any Error) -> OTABundleDescriptor? {
    NSLog("[Ota] stored bundle failed to start, using the shipped one: \(error)")
    running = false
    store.reject()
    return nil
  }

  func reportUncaughtError(source: String, message: String) {
    guard running, !store.isConfirmed() else { return }
    NSLog("[Ota] stored bundle failed before it was confirmed (\(source)): \(message)")
    running = false
    store.reject()
    reload()
  }

  func confirm() {
    // A bundle stored during this run has not started yet: only the running one is confirmed.
    if running {
      store.confirm()
    }
  }

  func save(_ data: Data, version: String) throws {
    try store.store(data, version: version)
    running = false
  }

  func reload() {
    (UIApplication.shared.delegate as? NitroUIAppDelegate)?.reloadRuntime()
  }
}
