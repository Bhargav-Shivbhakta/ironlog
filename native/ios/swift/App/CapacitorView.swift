// Replaces the template's CapacitorView.swift (same name, so App.swift keeps working).
// Registers our two plugins and injects the bridge script into the live web app's main frame.
import SwiftUI
import Capacitor
import WebKit

final class HomeHubBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(HHHealthPlugin())
        bridge?.registerPluginInstance(HHRemindersPlugin())
        let script = WKUserScript(source: BridgeScript.source, injectionTime: .atDocumentEnd, forMainFrameOnly: true)
        webView?.configuration.userContentController.addUserScript(script)
    }
}

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        HomeHubBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}
