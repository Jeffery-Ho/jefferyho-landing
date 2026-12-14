// Renders share images and icons into public/.
// Usage: swift scripts/og.swift
import AppKit

let root = URL(fileURLWithPath: CommandLine.arguments[0]).deletingLastPathComponent().deletingLastPathComponent()
let pub = root.appendingPathComponent("public")

let bg = NSColor(srgbRed: 0x08 / 255, green: 0x09 / 255, blue: 0x0a / 255, alpha: 1)
let fg = NSColor(srgbRed: 0xf7 / 255, green: 0xf8 / 255, blue: 0xf8 / 255, alpha: 1)
let muted = NSColor(srgbRed: 0x8a / 255, green: 0x8f / 255, blue: 0x98 / 255, alpha: 1)
let line = NSColor(srgbRed: 0x1f / 255, green: 0x21 / 255, blue: 0x25 / 255, alpha: 1)

func render(width: Int, height: Int, to url: URL, draw: (CGContext) -> Void) {
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: width, pixelsHigh: height,
                               bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                               colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    draw(NSGraphicsContext.current!.cgContext)
    NSGraphicsContext.restoreGraphicsState()
    try! rep.representation(using: .png, properties: [:])!.write(to: url)
    print("wrote", url.path)
}

func text(_ s: String, _ font: NSFont, _ color: NSColor, at p: CGPoint, kern: CGFloat = 0) {
    NSAttributedString(string: s, attributes: [.font: font, .foregroundColor: color, .kern: kern]).draw(at: p)
}

func font(_ size: CGFloat, _ weight: NSFont.Weight) -> NSFont { NSFont.systemFont(ofSize: size, weight: weight) }

let avatar = NSImage(contentsOf: pub.appendingPathComponent("avatar.png"))!
// Head-and-shoulders crop of the 496x496 avatar, in image coordinates (origin bottom-left).
let headCrop = CGRect(x: 110, y: 176, width: 280, height: 280)

/// Avatar on a white plate (the line art is black, so it needs a light background on dark surfaces).
func avatarPlate(in rect: CGRect, radius: CGFloat, crop: CGRect? = nil) {
    NSGraphicsContext.saveGraphicsState()
    let path = NSBezierPath(roundedRect: rect, xRadius: radius, yRadius: radius)
    NSColor.white.setFill(); path.fill(); path.addClip()
    avatar.draw(in: rect, from: crop ?? .zero, operation: .sourceOver, fraction: 1)
    NSGraphicsContext.restoreGraphicsState()
}

func wrappedText(_ s: String, _ font: NSFont, _ color: NSColor, in rect: CGRect, lineSpacing: CGFloat = 8) {
    let style = NSMutableParagraphStyle()
    style.lineSpacing = lineSpacing
    style.lineBreakMode = .byWordWrapping
    NSAttributedString(string: s, attributes: [
        .font: font,
        .foregroundColor: color,
        .paragraphStyle: style,
    ]).draw(with: rect, options: [.usesLineFragmentOrigin, .truncatesLastVisibleLine])
}

struct OG { let file: String; let pathLabel: String; let title: String; let titleSize: CGFloat; let role: String; let tagline: String; let lang: String }
let ogs = [
    OG(file: "og.png", pathLabel: "jefferyho.com", title: "Jeffery Ho", titleSize: 128, role: "产品设计师与独立开发者 · 深圳", tagline: "智能硬件软件体验 · Polaris & Recap 开发者", lang: "中文 / EN"),
    OG(file: "og-en.png", pathLabel: "jefferyho.com/en/", title: "Jeffery Ho", titleSize: 128, role: "Product Designer & Indie Maker · Shenzhen", tagline: "Smart hardware UX · Creator of Polaris & Recap", lang: "EN / 中文"),
    OG(file: "og/projects.png", pathLabel: "jefferyho.com/projects/", title: "项目", titleSize: 96, role: "独立产品、个人研究，以及过往负责的智能硬件、B 端平台与社区设计案例。", tagline: "Jeffery Ho · 产品设计师与独立开发者", lang: "中文 / EN"),
    OG(file: "og/projects-en.png", pathLabel: "jefferyho.com/en/projects/", title: "Projects", titleSize: 96, role: "Independent products, personal research, and past work across smart hardware, B2B platforms, and community design.", tagline: "Jeffery Ho · Product Designer & Indie Maker", lang: "EN / 中文"),
    OG(file: "og/writing.png", pathLabel: "jefferyho.com/writing/", title: "写作", titleSize: 96, role: "围绕产品设计、工具体验与日常思考的记录与公开分享。", tagline: "Jeffery Ho · 产品设计师与独立开发者", lang: "中文 / EN"),
    OG(file: "og/writing-en.png", pathLabel: "jefferyho.com/en/writing/", title: "Writing", titleSize: 96, role: "Notes, essays, and public shares on product design, tool experiences, and everyday thinking.", tagline: "Jeffery Ho · Product Designer & Indie Maker", lang: "EN / 中文"),
    OG(file: "og/photography.png", pathLabel: "jefferyho.com/photography/", title: "摄影", titleSize: 96, role: "日常随手拍、产品静物与城市空间记录。", tagline: "Jeffery Ho · 产品设计师与独立开发者", lang: "中文 / EN"),
    OG(file: "og/photography-en.png", pathLabel: "jefferyho.com/en/photography/", title: "Photography", titleSize: 96, role: "Everyday frames, product still life, and architectural spaces.", tagline: "Jeffery Ho · Product Designer & Indie Maker", lang: "EN / 中文"),
    OG(file: "og/tools.png", pathLabel: "jefferyho.com/tools/", title: "工具", titleSize: 96, role: "日常高频使用的设计、开发、灵感整理与效率工具。", tagline: "Jeffery Ho · 产品设计师与独立开发者", lang: "中文 / EN"),
    OG(file: "og/tools-en.png", pathLabel: "jefferyho.com/en/tools/", title: "Tools", titleSize: 96, role: "The design, development, visual reference, and workflow tools I reach for every day.", tagline: "Jeffery Ho · Product Designer & Indie Maker", lang: "EN / 中文"),
    OG(file: "og/map.png", pathLabel: "jefferyho.com/map/", title: "地图", titleSize: 96, role: "常住深圳，记录走过的城市与地区足迹。", tagline: "Jeffery Ho · 产品设计师与独立开发者", lang: "中文 / EN"),
    OG(file: "og/map-en.png", pathLabel: "jefferyho.com/en/map/", title: "Map", titleSize: 96, role: "Based in Shenzhen — cities and regions visited along the way.", tagline: "Jeffery Ho · Product Designer & Indie Maker", lang: "EN / 中文"),
    OG(file: "og/music.png", pathLabel: "jefferyho.com/music/", title: "Jeffery's POP", titleSize: 84, role: "近期在 Spotify 常听的歌手与专辑，支持站内查看专辑列表与曲目试听。", tagline: "Jeffery Ho · 产品设计师与独立开发者", lang: "中文 / EN"),
    OG(file: "og/music-en.png", pathLabel: "jefferyho.com/en/music/", title: "Jeffery's POP", titleSize: 84, role: "My most-listened artists and top albums on Spotify, with in-page discographies and track previews.", tagline: "Jeffery Ho · Product Designer & Indie Maker", lang: "EN / 中文"),
]

try! FileManager.default.createDirectory(at: pub.appendingPathComponent("og"), withIntermediateDirectories: true)

for og in ogs {
    render(width: 1200, height: 630, to: pub.appendingPathComponent(og.file)) { ctx in
        bg.setFill(); CGRect(x: 0, y: 0, width: 1200, height: 630).fill()
        // soft glow
        let space = CGColorSpaceCreateDeviceRGB()
        let grad = CGGradient(colorsSpace: space, colors: [NSColor(srgbRed: 0x3f / 255, green: 0x7a / 255, blue: 0x5c / 255, alpha: 0.24).cgColor, NSColor.clear.cgColor] as CFArray, locations: [0, 1])!
        ctx.drawRadialGradient(grad, startCenter: CGPoint(x: 1050, y: 620), startRadius: 0, endCenter: CGPoint(x: 1050, y: 620), endRadius: 620, options: [])
        text(og.pathLabel, font(26, .medium), muted, at: CGPoint(x: 80, y: 508))
        avatarPlate(in: CGRect(x: 820, y: 210, width: 300, height: 300), radius: 150)
        let isHome = og.file == "og.png" || og.file == "og-en.png"
        if isHome {
            text(og.title, font(og.titleSize, .semibold), fg, at: CGPoint(x: 72, y: 250), kern: -4)
            text(og.role, font(34, .regular), fg, at: CGPoint(x: 80, y: 190))
        } else {
            text(og.title, font(og.titleSize, .semibold), fg, at: CGPoint(x: 76, y: 315), kern: -2)
            wrappedText(og.role, font(30, .regular), fg.withAlphaComponent(0.9), in: CGRect(x: 80, y: 158, width: 690, height: 130), lineSpacing: 10)
        }
        line.setFill(); CGRect(x: 80, y: 130, width: 1040, height: 2).fill()
        text(og.tagline, font(28, .regular), muted, at: CGPoint(x: 80, y: 72))
        let l = NSAttributedString(string: og.lang, attributes: [.font: font(24, .medium), .foregroundColor: muted])
        l.draw(at: CGPoint(x: 1120 - l.size().width, y: 74))
    }
}

render(width: 180, height: 180, to: pub.appendingPathComponent("apple-touch-icon.png")) { _ in
    avatarPlate(in: CGRect(x: 0, y: 0, width: 180, height: 180), radius: 0, crop: headCrop)
}

render(width: 64, height: 64, to: pub.appendingPathComponent("favicon.png")) { _ in
    avatarPlate(in: CGRect(x: 0, y: 0, width: 64, height: 64), radius: 32, crop: headCrop)
}
