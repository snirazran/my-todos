import UIKit
import WebKit
import Capacitor

@objc(RecapCachePlugin)
public class RecapCachePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RecapCachePlugin"
    public let jsName = "RecapCache"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise)]

    @objc func save(_ call: CAPPluginCall) {
        guard let png = call.getString("png"), png.utf8.count <= 12000000,
              png.hasPrefix("iVBORw0KGgo"), let bytes = Data(base64Encoded: png),
              let dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first
        else { return call.reject("Invalid recap") }
        let image = dir.appendingPathComponent("Frogress-week.png")
        do {
            try bytes.write(to: image, options: .atomic)
            call.resolve(["uri": image.absoluteString])
        } catch {
            call.reject("Could not save recap")
        }
    }
}

// App-local Capacitor plugins aren't auto-discovered the way pod plugins are,
// so the FrogLiveActivity plugin is registered explicitly here (the iOS
// equivalent of Android's registerPlugin(FrogTimerPlugin.class) in MainActivity).
class MainViewController: CAPBridgeViewController, UIScrollViewDelegate {
    private let statusTapCatcher = UIScrollView(frame: CGRect(x: 0, y: 0, width: 1, height: 1))

    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(FrogLiveActivityPlugin())
        bridge?.registerPluginInstance(FrogWidgetPlugin())
        bridge?.registerPluginInstance(FrogMetaPlugin())
        bridge?.registerPluginInstance(RecapCachePlugin())

        // The hosted UI can update independently of the installed app.
        // Only advertise recording when this binary declares both privacy strings.
        let keys = ["NSMicrophoneUsageDescription", "NSSpeechRecognitionUsageDescription"]
        guard keys.allSatisfy({ key in
            guard let value = Bundle.main.object(forInfoDictionaryKey: key) as? String else { return false }
            return !value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        }) else { return }

        let voiceCapability = WKUserScript(
            source: "window.__frogressVoiceReady = true;",
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        )
        webView?.configuration.userContentController.addUserScript(voiceCapability)
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        webView?.scrollView.scrollsToTop = false
        statusTapCatcher.contentSize = CGSize(width: 1, height: 2)
        statusTapCatcher.contentOffset = CGPoint(x: 0, y: 1)
        statusTapCatcher.scrollsToTop = true
        statusTapCatcher.isUserInteractionEnabled = false
        statusTapCatcher.delegate = self
        view.insertSubview(statusTapCatcher, at: 0)
    }

    func scrollViewShouldScrollToTop(_ scrollView: UIScrollView) -> Bool {
        if scrollView === statusTapCatcher {
            bridge?.triggerWindowJSEvent(eventName: "statusTap")
        }
        return false
    }
}
