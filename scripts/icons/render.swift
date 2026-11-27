// Renders an SVG to a PNG with WebKit (the engine Safari uses), keeping transparency.
//
//   render <input.svg> <output.png>
//
// The PNG comes out at the screen's backing scale (1024px on a Retina Mac); make-icons.sh resizes it.
import AppKit
import WebKit

let args = CommandLine.arguments
guard args.count == 3 else {
    FileHandle.standardError.write("usage: render <input.svg> <output.png>\n".data(using: .utf8)!)
    exit(2)
}
let svg = URL(fileURLWithPath: args[1]).standardizedFileURL
let output = URL(fileURLWithPath: args[2])
let points: CGFloat = 512

let html = """
<!DOCTYPE html><html><body style="margin:0;background:transparent">
<img src="\(svg.lastPathComponent)" width="\(Int(points))" height="\(Int(points))" style="display:block">
</body></html>
"""
let page = svg.deletingLastPathComponent().appendingPathComponent(".render-\(ProcessInfo.processInfo.processIdentifier).html")
try! html.write(to: page, atomically: true, encoding: .utf8)

final class Delegate: NSObject, WKNavigationDelegate {
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // Give the <img> a moment to decode.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
            webView.takeSnapshot(with: WKSnapshotConfiguration()) { image, error in
                try? FileManager.default.removeItem(at: page)
                guard let cg = image?.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
                    FileHandle.standardError.write("render failed: \(String(describing: error))\n".data(using: .utf8)!)
                    exit(1)
                }
                let png = NSBitmapImageRep(cgImage: cg).representation(using: .png, properties: [:])!
                try! png.write(to: output)
                exit(0)
            }
        }
    }
}

let app = NSApplication.shared
let delegate = Delegate()
let frame = NSRect(x: 0, y: 0, width: points, height: points)
let window = NSWindow(contentRect: frame, styleMask: [.borderless], backing: .buffered, defer: false)
let webView = WKWebView(frame: frame)
webView.setValue(false, forKey: "drawsBackground")
window.contentView = webView
webView.navigationDelegate = delegate
webView.loadFileURL(page, allowingReadAccessTo: svg.deletingLastPathComponent())
DispatchQueue.main.asyncAfter(deadline: .now() + 20) {
    FileHandle.standardError.write("render timed out\n".data(using: .utf8)!)
    exit(1)
}
app.run()
