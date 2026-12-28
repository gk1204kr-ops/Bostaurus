import Flutter
import UIKit

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate,
  UIDocumentInteractionControllerDelegate
{
  private var reportDocumentController: UIDocumentInteractionController?
  private weak var reportPreviewPresenter: UIViewController?

  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    let channel = FlutterMethodChannel(
      name: "bostaurus/reports",
      binaryMessenger: engineBridge.applicationRegistrar.messenger()
    )
    channel.setMethodCallHandler { [weak self] call, result in
      guard call.method == "openPdf" else {
        result(FlutterMethodNotImplemented)
        return
      }
      guard
        let arguments = call.arguments as? [String: Any],
        let path = arguments["path"] as? String
      else {
        result(FlutterError(code: "INVALID_PATH", message: "The report file path is missing.", details: nil))
        return
      }
      self?.openReport(path: path, result: result)
    }
  }

  private func openReport(path: String, result: @escaping FlutterResult) {
    let fileURL = URL(fileURLWithPath: path).standardizedFileURL
    let temporaryRoot = URL(fileURLWithPath: NSTemporaryDirectory()).standardizedFileURL
    let temporaryPrefix = temporaryRoot.path.hasSuffix("/")
      ? temporaryRoot.path
      : temporaryRoot.path + "/"
    guard
      fileURL.path.hasPrefix(temporaryPrefix),
      FileManager.default.fileExists(atPath: fileURL.path)
    else {
      result(FlutterError(code: "INVALID_PATH", message: "The report file is unavailable.", details: nil))
      return
    }
    guard let presenter = activePresenter() else {
      result(FlutterError(code: "OPEN_FAILED", message: "The report preview is unavailable.", details: nil))
      return
    }
    let controller = UIDocumentInteractionController(url: fileURL)
    controller.delegate = self
    reportDocumentController = controller
    reportPreviewPresenter = presenter
    if controller.presentPreview(animated: true) {
      result(nil)
    } else {
      reportDocumentController = nil
      reportPreviewPresenter = nil
      result(FlutterError(code: "OPEN_FAILED", message: "The report could not be opened.", details: nil))
    }
  }

  private func activePresenter() -> UIViewController? {
    let foregroundScenes = UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .filter { $0.activationState == .foregroundActive }
    let activeWindow = foregroundScenes
      .flatMap(\.windows)
      .first(where: \.isKeyWindow)
      ?? foregroundScenes.flatMap(\.windows).first
      ?? window
    var presenter = activeWindow?.rootViewController
    while let presented = presenter?.presentedViewController {
      presenter = presented
    }
    if let navigation = presenter as? UINavigationController {
      presenter = navigation.visibleViewController ?? navigation
    } else if let tabs = presenter as? UITabBarController {
      presenter = tabs.selectedViewController ?? tabs
    }
    return presenter
  }

  func documentInteractionControllerViewControllerForPreview(
    _ controller: UIDocumentInteractionController
  ) -> UIViewController {
    return reportPreviewPresenter!
  }

  func documentInteractionControllerDidEndPreview(
    _ controller: UIDocumentInteractionController
  ) {
    reportDocumentController = nil
    reportPreviewPresenter = nil
  }
}
