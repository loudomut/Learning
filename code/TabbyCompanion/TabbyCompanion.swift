import AppKit
import CoreGraphics
import QuartzCore
import ApplicationServices

// MARK: - App Configuration & Persistence

enum WidgetSizePreset: String, CaseIterable {
    case small = "small"
    case medium = "medium"
    case large = "large"
    case extraLarge = "extraLarge"

    var scale: CGFloat {
        switch self {
        case .small: return 0.78
        case .medium: return 1.0
        case .large: return 1.32
        case .extraLarge: return 1.65
        }
    }

    var menuTitle: String {
        switch self {
        case .small: return "Маленький (187 × 156)"
        case .medium: return "Средний (240 × 200)"
        case .large: return "Большой (317 × 264)"
        case .extraLarge: return "Огромный (396 × 330)"
        }
    }
}

enum CompanionCharacter: String, CaseIterable {
    case myshka = "myshka"
    case temik = "temik"

    var displayName: String {
        switch self {
        case .myshka: return "Мышка (кошка)"
        case .temik: return "Тёмик (собака)"
        }
    }

    var shortName: String {
        switch self {
        case .myshka: return "Мышка"
        case .temik: return "Тёмик"
        }
    }
}

enum CatActivityState: String {
    case active
    case idle
    case sleeping

    func localizedTitle(for character: CompanionCharacter) -> String {
        switch self {
        case .active: return character == .temik ? "Активен" : "Активна"
        case .idle: return "Отдыхает"
        case .sleeping: return "Спит"
        }
    }
}

final class AppSettings {
    static let shared = AppSettings()

    private let defaults = UserDefaults.standard
    private let characterKey = "TabbyCompanion.Character"
    private let sizeKey = "TabbyCompanion.WidgetSize"
    private let clickThroughKey = "TabbyCompanion.ClickThrough"
    private let originXKey = "TabbyCompanion.OriginX"
    private let originYKey = "TabbyCompanion.OriginY"
    private let hasSavedOriginKey = "TabbyCompanion.HasSavedOrigin"

    var character: CompanionCharacter {
        get {
            guard let raw = defaults.string(forKey: characterKey),
                  let selected = CompanionCharacter(rawValue: raw) else {
                return .myshka
            }
            return selected
        }
        set { defaults.set(newValue.rawValue, forKey: characterKey) }
    }

    var sizePreset: WidgetSizePreset {
        get {
            guard let raw = defaults.string(forKey: sizeKey),
                  let preset = WidgetSizePreset(rawValue: raw) else {
                return .medium
            }
            return preset
        }
        set { defaults.set(newValue.rawValue, forKey: sizeKey) }
    }

    var isClickThrough: Bool {
        get { defaults.bool(forKey: clickThroughKey) }
        set { defaults.set(newValue, forKey: clickThroughKey) }
    }

    var savedOrigin: CGPoint? {
        get {
            guard defaults.bool(forKey: hasSavedOriginKey) else { return nil }
            return CGPoint(
                x: defaults.double(forKey: originXKey),
                y: defaults.double(forKey: originYKey)
            )
        }
        set {
            if let point = newValue {
                defaults.set(true, forKey: hasSavedOriginKey)
                defaults.set(Double(point.x), forKey: originXKey)
                defaults.set(Double(point.y), forKey: originYKey)
            } else {
                defaults.set(false, forKey: hasSavedOriginKey)
            }
        }
    }
}

// MARK: - Global Input Monitor (CGEventTap + Input Monitoring + NSEvent Fallback)

enum GlobalInputEvent {
    case keyDown(isLeftHand: Bool, columnFactor: CGFloat, rowFactor: CGFloat, isSpace: Bool)
    case mouseMoved(normalizedX: CGFloat, normalizedY: CGFloat)
    case mouseClick(isRightButton: Bool, normalizedX: CGFloat, normalizedY: CGFloat)
    case scroll(deltaY: CGFloat)
}

struct PermissionStatus: Equatable {
    let accessibilityGranted: Bool
    let inputMonitoringGranted: Bool

    var allGranted: Bool {
        accessibilityGranted && inputMonitoringGranted
    }
}

final class GlobalInputMonitor: @unchecked Sendable {
    var onEvent: ((GlobalInputEvent) -> Void)?
    var onPermissionChanged: ((PermissionStatus) -> Void)?

    private var eventTap: CFMachPort?
    private var runLoopSource: CFRunLoopSource?
    private var fallbackMonitor: Any?
    private var permissionCheckTimer: Timer?
    private var lastMouseEmitTime: CFTimeInterval = 0
    private var nextAlternatingLeft = true
    private var lastStatus = PermissionStatus(accessibilityGranted: false, inputMonitoringGranted: false)

    private let leftHandKeyCodes: Set<CGKeyCode> = [
        0, 1, 2, 3, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15, 17,
        18, 19, 20, 21, 23, 48, 50, 53, 55, 56, 57, 58, 59
    ]

    private let rightHandKeyCodes: Set<CGKeyCode> = [
        4, 16, 22, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35,
        36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 51, 54,
        60, 61, 62, 123, 124, 125, 126
    ]

    var currentPermissions: PermissionStatus {
        PermissionStatus(
            accessibilityGranted: AXIsProcessTrusted(),
            inputMonitoringGranted: CGPreflightListenEventAccess()
        )
    }

    func start(promptIfNeeded: Bool) {
        let status = currentPermissions
        lastStatus = status
        onPermissionChanged?(status)

        if promptIfNeeded {
            if !status.accessibilityGranted {
                let promptKey = kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String
                _ = AXIsProcessTrustedWithOptions([promptKey: true] as CFDictionary)
            }
            if !status.inputMonitoringGranted {
                _ = CGRequestListenEventAccess()
            }
        }

        setupEventTapOrFallback()
        if !status.allGranted {
            startPermissionPolling()
        }
    }

    func stop() {
        permissionCheckTimer?.invalidate()
        permissionCheckTimer = nil
        teardownMonitors()
    }

    private func teardownMonitors() {
        if let source = runLoopSource {
            CFRunLoopRemoveSource(CFRunLoopGetMain(), source, .commonModes)
            runLoopSource = nil
        }
        if let tap = eventTap {
            CGEvent.tapEnable(tap: tap, enable: false)
            eventTap = nil
        }
        if let monitor = fallbackMonitor {
            NSEvent.removeMonitor(monitor)
            fallbackMonitor = nil
        }
    }

    private func startPermissionPolling() {
        permissionCheckTimer?.invalidate()
        permissionCheckTimer = Timer.scheduledTimer(withTimeInterval: 1.5, repeats: true) { [weak self] timer in
            guard let self else {
                timer.invalidate()
                return
            }
            let status = self.currentPermissions
            if status != self.lastStatus {
                self.lastStatus = status
                self.onPermissionChanged?(status)
                self.teardownMonitors()
                self.setupEventTapOrFallback()
            }
            if status.allGranted && self.eventTap != nil {
                timer.invalidate()
                self.permissionCheckTimer = nil
            }
        }
    }

    private func setupEventTapOrFallback() {
        guard eventTap == nil else { return }

        let mask: CGEventMask =
            (1 << CGEventType.keyDown.rawValue) |
            (1 << CGEventType.mouseMoved.rawValue) |
            (1 << CGEventType.leftMouseDown.rawValue) |
            (1 << CGEventType.rightMouseDown.rawValue) |
            (1 << CGEventType.leftMouseDragged.rawValue) |
            (1 << CGEventType.rightMouseDragged.rawValue) |
            (1 << CGEventType.scrollWheel.rawValue)

        let callback: CGEventTapCallBack = { proxy, type, event, userInfo in
            guard let userInfo else {
                return Unmanaged.passUnretained(event)
            }
            let monitor = Unmanaged<GlobalInputMonitor>.fromOpaque(userInfo).takeUnretainedValue()
            return monitor.handleTapEvent(proxy: proxy, type: type, event: event)
        }

        let selfPointer = Unmanaged.passUnretained(self).toOpaque()
        if let tap = CGEvent.tapCreate(
            tap: .cgSessionEventTap,
            place: .headInsertEventTap,
            options: .listenOnly,
            eventsOfInterest: mask,
            callback: callback,
            userInfo: selfPointer
        ) {
            let source = CFMachPortCreateRunLoopSource(kCFAllocatorDefault, tap, 0)
            CFRunLoopAddSource(CFRunLoopGetMain(), source, .commonModes)
            CGEvent.tapEnable(tap: tap, enable: true)
            self.eventTap = tap
            self.runLoopSource = source
            return
        }

        installNSEventFallback()
    }

    private func installNSEventFallback() {
        guard fallbackMonitor == nil else { return }
        let mask: NSEvent.EventTypeMask = [
            .keyDown,
            .mouseMoved,
            .leftMouseDown,
            .rightMouseDown,
            .leftMouseDragged,
            .rightMouseDragged,
            .scrollWheel
        ]

        fallbackMonitor = NSEvent.addGlobalMonitorForEvents(matching: mask) { [weak self] event in
            self?.handleFallbackNSEvent(event)
        }
    }

    private func handleFallbackNSEvent(_ event: NSEvent) {
        switch event.type {
        case .keyDown:
            emitKeyDown(keyCode: CGKeyCode(event.keyCode))
        case .mouseMoved, .leftMouseDragged, .rightMouseDragged:
            let now = CACurrentMediaTime()
            guard now - lastMouseEmitTime >= 0.025 else { return }
            lastMouseEmitTime = now
            let normalized = normalizeCocoaScreenLocation(NSEvent.mouseLocation)
            onEvent?(.mouseMoved(normalizedX: normalized.x, normalizedY: normalized.y))
        case .leftMouseDown, .rightMouseDown:
            let normalized = normalizeCocoaScreenLocation(NSEvent.mouseLocation)
            onEvent?(.mouseClick(isRightButton: event.type == .rightMouseDown, normalizedX: normalized.x, normalizedY: normalized.y))
        case .scrollWheel:
            let now = CACurrentMediaTime()
            guard now - lastMouseEmitTime >= 0.04 else { return }
            lastMouseEmitTime = now
            onEvent?(.scroll(deltaY: event.scrollingDeltaY))
        default:
            break
        }
    }

    private func handleTapEvent(
        proxy: CGEventTapProxy,
        type: CGEventType,
        event: CGEvent
    ) -> Unmanaged<CGEvent>? {
        if type == .tapDisabledByTimeout || type == .tapDisabledByUserInput {
            if let tap = eventTap {
                CGEvent.tapEnable(tap: tap, enable: true)
            }
            return Unmanaged.passUnretained(event)
        }

        switch type {
        case .keyDown:
            let keyCode = CGKeyCode(event.getIntegerValueField(.keyboardEventKeycode))
            DispatchQueue.main.async { [weak self] in
                self?.emitKeyDown(keyCode: keyCode)
            }

        case .mouseMoved, .leftMouseDragged, .rightMouseDragged:
            let now = CACurrentMediaTime()
            guard now - lastMouseEmitTime >= 0.025 else {
                return Unmanaged.passUnretained(event)
            }
            lastMouseEmitTime = now
            let normalized = normalizeCGScreenLocation(event.location)
            DispatchQueue.main.async { [weak self] in
                self?.onEvent?(.mouseMoved(normalizedX: normalized.x, normalizedY: normalized.y))
            }

        case .leftMouseDown, .rightMouseDown:
            let normalized = normalizeCGScreenLocation(event.location)
            let isRight = (type == .rightMouseDown)
            DispatchQueue.main.async { [weak self] in
                self?.onEvent?(.mouseClick(isRightButton: isRight, normalizedX: normalized.x, normalizedY: normalized.y))
            }

        case .scrollWheel:
            let now = CACurrentMediaTime()
            guard now - lastMouseEmitTime >= 0.04 else {
                return Unmanaged.passUnretained(event)
            }
            lastMouseEmitTime = now
            let delta = CGFloat(event.getDoubleValueField(.scrollWheelEventDeltaAxis1))
            DispatchQueue.main.async { [weak self] in
                self?.onEvent?(.scroll(deltaY: delta))
            }

        default:
            break
        }

        return Unmanaged.passUnretained(event)
    }

    private func emitKeyDown(keyCode: CGKeyCode) {
        let isSpace = (keyCode == 49)
        let isLeft: Bool
        if leftHandKeyCodes.contains(keyCode) {
            isLeft = true
            nextAlternatingLeft = false
        } else if rightHandKeyCodes.contains(keyCode) {
            isLeft = false
            nextAlternatingLeft = true
        } else {
            isLeft = nextAlternatingLeft
            nextAlternatingLeft.toggle()
        }
        let columnFactor = CGFloat(Int(keyCode) % 6) / 5.0
        let rowFactor = isSpace ? 0.0 : CGFloat((Int(keyCode) / 6) % 3) / 2.0
        onEvent?(.keyDown(isLeftHand: isLeft, columnFactor: columnFactor, rowFactor: rowFactor, isSpace: isSpace))
    }

    private func normalizeCGScreenLocation(_ location: CGPoint) -> CGPoint {
        let screens = NSScreen.screens
        let primaryHeight = screens.first?.frame.height ?? 900
        let totalBounds = screens.reduce(CGRect.null) { $0.union($1.frame) }
        guard !totalBounds.isEmpty else {
            return CGPoint(x: 0.5, y: 0.5)
        }
        let nx = (location.x - totalBounds.minX) / max(totalBounds.width, 1)
        let ny = location.y / max(primaryHeight, 1)
        return CGPoint(x: min(max(nx, 0), 1), y: min(max(ny, 0), 1))
    }

    private func normalizeCocoaScreenLocation(_ location: CGPoint) -> CGPoint {
        let screens = NSScreen.screens
        let totalBounds = screens.reduce(CGRect.null) { $0.union($1.frame) }
        guard !totalBounds.isEmpty else {
            return CGPoint(x: 0.5, y: 0.5)
        }
        let nx = (location.x - totalBounds.minX) / max(totalBounds.width, 1)
        let ny = 1.0 - ((location.y - totalBounds.minY) / max(totalBounds.height, 1))
        return CGPoint(x: min(max(nx, 0), 1), y: min(max(ny, 0), 1))
    }
}

// MARK: - Seamless Articulated Arm & Paw with Claws

private final class ArticulatedArmLayer {
    let containerLayer = CALayer()
    private let baseFillLayer = CAShapeLayer()
    private let creamMittenLayer = CAShapeLayer()
    private let stripeOneLayer = CAShapeLayer()
    private let stripeTwoLayer = CAShapeLayer()
    private let stripesMaskLayer = CAShapeLayer()
    private let stripesContainer = CALayer()
    private let clawsLayer = CAShapeLayer()
    private let toesLayer = CAShapeLayer()
    private let outerOutlineLayer = CAShapeLayer()

    private let shoulderAnchor: CGPoint
    private let isLeftArm: Bool
    private let isDog: Bool
    private let mittenSize: CGSize

    init(
        size: CGSize,
        shoulderAnchor: CGPoint,
        isLeftArm: Bool,
        isDog: Bool,
        coatColor: CGColor,
        creamColor: CGColor,
        stripeColor: CGColor,
        outlineColor: CGColor,
        hasTabbyStripes: Bool,
        mittenSize: CGSize
    ) {
        self.shoulderAnchor = shoulderAnchor
        self.isLeftArm = isLeftArm
        self.isDog = isDog
        self.mittenSize = mittenSize

        containerLayer.bounds = CGRect(origin: .zero, size: size)
        containerLayer.anchorPoint = .zero
        containerLayer.position = .zero

        baseFillLayer.fillColor = coatColor
        creamMittenLayer.fillColor = creamColor

        stripeOneLayer.fillColor = nil
        stripeOneLayer.strokeColor = stripeColor
        stripeOneLayer.lineWidth = 2.1
        stripeOneLayer.lineCap = .round
        stripeOneLayer.isHidden = !hasTabbyStripes

        stripeTwoLayer.fillColor = nil
        stripeTwoLayer.strokeColor = stripeColor
        stripeTwoLayer.lineWidth = 1.9
        stripeTwoLayer.lineCap = .round
        stripeTwoLayer.isHidden = !hasTabbyStripes

        stripesMaskLayer.fillColor = NSColor.black.cgColor
        stripesContainer.mask = stripesMaskLayer
        stripesContainer.addSublayer(creamMittenLayer)
        stripesContainer.addSublayer(stripeOneLayer)
        stripesContainer.addSublayer(stripeTwoLayer)

        clawsLayer.fillColor = isDog ? NSColor(calibratedRed: 0.067, green: 0.063, blue: 0.071, alpha: 1.0).cgColor : nil
        clawsLayer.strokeColor = outlineColor
        clawsLayer.lineWidth = isDog ? 0.65 : 1.05
        clawsLayer.lineCap = .round
        clawsLayer.lineJoin = .round

        toesLayer.fillColor = nil
        toesLayer.strokeColor = outlineColor
        toesLayer.lineWidth = 1.05
        toesLayer.lineCap = .round

        outerOutlineLayer.fillColor = nil
        outerOutlineLayer.strokeColor = outlineColor
        outerOutlineLayer.lineWidth = 1.75
        outerOutlineLayer.lineCap = .round
        outerOutlineLayer.lineJoin = .round

        containerLayer.addSublayer(baseFillLayer)
        containerLayer.addSublayer(stripesContainer)
        containerLayer.addSublayer(toesLayer)
        containerLayer.addSublayer(outerOutlineLayer)
        containerLayer.addSublayer(clawsLayer)
    }

    func update(pawTip: CGPoint) {
        let sx = shoulderAnchor.x
        let sy = shoulderAnchor.y
        let px = pawTip.x
        let py = pawTip.y

        let dx = px - sx
        let dy = py - sy
        let len = max(hypot(dx, dy), 1.0)
        let ux = dx / len
        let uy = dy / len
        let nx = -uy
        let ny = ux

        let shoulderHalfW: CGFloat = 6.5
        let midHalfW: CGFloat = 6.3
        let pawHalfW: CGFloat = 6.0

        let elbowDir: CGFloat = isLeftArm ? -1.0 : 1.0
        let midX = (sx + px) * 0.5 + elbowDir * 1.6
        let midY = (sy + py) * 0.5

        // Strict perpendicular shoulder anchor so root width stays natural at any angle
        let sL = CGPoint(x: sx - nx * shoulderHalfW, y: sy - ny * shoulderHalfW)
        let sR = CGPoint(x: sx + nx * shoulderHalfW, y: sy + ny * shoulderHalfW)
        let sLRoot = CGPoint(x: sL.x - ux * 3.0, y: sL.y - uy * 3.0)
        let sRRoot = CGPoint(x: sR.x - ux * 3.0, y: sR.y - uy * 3.0)

        let pL = CGPoint(x: px - nx * pawHalfW, y: py - ny * pawHalfW)
        let pR = CGPoint(x: px + nx * pawHalfW, y: py + ny * pawHalfW)

        let c1L = CGPoint(x: midX - nx * midHalfW, y: midY - ny * midHalfW)
        let c1R = CGPoint(x: midX + nx * midHalfW, y: midY + ny * midHalfW)

        let tipPeakOffset: CGFloat = 6.5
        let tipCtrlOffset: CGFloat = 5.5
        let tipPeak = CGPoint(x: px + ux * tipPeakOffset, y: py + uy * tipPeakOffset)
        let tipCtrlL = CGPoint(x: pL.x + ux * tipCtrlOffset, y: pL.y + uy * tipCtrlOffset)
        let tipCtrlR = CGPoint(x: pR.x + ux * tipCtrlOffset, y: pR.y + uy * tipCtrlOffset)

        let fillPath = CGMutablePath()
        fillPath.move(to: sLRoot)
        fillPath.addQuadCurve(to: pL, control: c1L)
        fillPath.addQuadCurve(to: tipPeak, control: tipCtrlL)
        fillPath.addQuadCurve(to: pR, control: tipCtrlR)
        fillPath.addQuadCurve(to: sRRoot, control: c1R)
        fillPath.closeSubpath()

        let strokePath = CGMutablePath()
        strokePath.move(to: sL)
        strokePath.addQuadCurve(to: pL, control: c1L)
        strokePath.addQuadCurve(to: tipPeak, control: tipCtrlL)
        strokePath.addQuadCurve(to: pR, control: tipCtrlR)
        strokePath.addQuadCurve(to: sR, control: c1R)

        let mittenCenter = CGPoint(x: px + ux * 1.0, y: py + uy * 1.0)
        let mittenPath = CGMutablePath()
        mittenPath.addEllipse(in: CGRect(
            x: mittenCenter.x - mittenSize.width * 0.5,
            y: mittenCenter.y - mittenSize.height * 0.5,
            width: mittenSize.width,
            height: mittenSize.height
        ))

        let st1Center = CGPoint(x: sx + dx * 0.36, y: sy + dy * 0.36)
        let st2Center = CGPoint(x: sx + dx * 0.62, y: sy + dy * 0.62)

        let st1Path = CGMutablePath()
        st1Path.move(to: CGPoint(x: st1Center.x - nx * 7.8, y: st1Center.y - ny * 7.8))
        st1Path.addQuadCurve(
            to: CGPoint(x: st1Center.x + nx * 7.8, y: st1Center.y + ny * 7.8),
            control: CGPoint(x: st1Center.x + ux * 1.6, y: st1Center.y + uy * 1.6)
        )

        let st2Path = CGMutablePath()
        st2Path.move(to: CGPoint(x: st2Center.x - nx * 7.8, y: st2Center.y - ny * 7.8))
        st2Path.addQuadCurve(
            to: CGPoint(x: st2Center.x + nx * 7.8, y: st2Center.y + ny * 7.8),
            control: CGPoint(x: st2Center.x + ux * 1.6, y: st2Center.y + uy * 1.6)
        )

        let toesPath = CGMutablePath()
        toesPath.move(to: CGPoint(x: px - nx * 2.2 + ux * 1.6, y: py - ny * 2.2 + uy * 1.6))
        toesPath.addLine(to: CGPoint(x: px - nx * 2.0 + ux * 5.3, y: py - ny * 2.0 + uy * 5.3))
        toesPath.move(to: CGPoint(x: px + nx * 2.2 + ux * 1.6, y: py + ny * 2.2 + uy * 1.6))
        toesPath.addLine(to: CGPoint(x: px + nx * 2.0 + ux * 5.3, y: py + ny * 2.0 + uy * 5.3))

        let clawsPath = CGMutablePath()
        if isDog {
            let dogClaws: [(CGFloat, CGFloat, CGFloat)] = [(-3.5, 4.5, 10.6), (0.0, 5.2, 11.4), (3.5, 4.5, 10.6)]
            let baseHalfW: CGFloat = 1.35
            for (lat, fStart, fEnd) in dogClaws {
                let baseL = CGPoint(x: px + nx * (lat - baseHalfW) + ux * fStart, y: py + ny * (lat - baseHalfW) + uy * fStart)
                let baseR = CGPoint(x: px + nx * (lat + baseHalfW) + ux * fStart, y: py + ny * (lat + baseHalfW) + uy * fStart)
                let tip = CGPoint(x: px + nx * (lat * 1.18) + ux * fEnd, y: py + ny * (lat * 1.18) + uy * fEnd)
                let fMid = fStart + (fEnd - fStart) * 0.56
                let ctrlL = CGPoint(x: px + nx * (lat - 0.55) + ux * fMid, y: py + ny * (lat - 0.55) + uy * fMid)
                let ctrlR = CGPoint(x: px + nx * (lat + 0.55) + ux * fMid, y: py + ny * (lat + 0.55) + uy * fMid)
                clawsPath.move(to: baseL)
                clawsPath.addQuadCurve(to: tip, control: ctrlL)
                clawsPath.addQuadCurve(to: baseR, control: ctrlR)
                clawsPath.closeSubpath()
            }
        } else {
            let clawLines: [(CGFloat, CGFloat, CGFloat)] = [(-3.1, 5.4, 7.9), (0.0, 6.0, 8.6), (3.1, 5.4, 7.9)]
            for (lat, fStart, fEnd) in clawLines {
                clawsPath.move(to: CGPoint(x: px + nx * lat + ux * fStart, y: py + ny * lat + uy * fStart))
                clawsPath.addLine(to: CGPoint(x: px + nx * lat + ux * fEnd, y: py + ny * lat + uy * fEnd))
            }
        }

        baseFillLayer.path = fillPath
        stripesMaskLayer.path = fillPath
        creamMittenLayer.path = mittenPath
        stripeOneLayer.path = st1Path
        stripeTwoLayer.path = st2Path
        toesLayer.path = toesPath
        clawsLayer.path = clawsPath
        outerOutlineLayer.path = strokePath
    }
}

// MARK: - Procedural Vector Slender Female Tabby Cat & 3D Desk Renderer

final class TabbyCatView: NSView {
    static let baseSize = CGSize(width: 240, height: 200)

    var onRequestContextMenu: ((NSEvent) -> Void)?
    var onStateChanged: ((CatActivityState) -> Void)?

    private let sceneLayer = CALayer()
    private let tailLayer = CAShapeLayer()
    private let bodyLayer = CALayer()
    private let armsContainerLayer = CALayer()
    private let headGroupLayer = CALayer()
    private let leftEyeGroupLayer = CALayer()
    private let rightEyeGroupLayer = CALayer()
    private let leftPupilLayer = CAShapeLayer()
    private let rightPupilLayer = CAShapeLayer()
    private let leftEyeClosedLayer = CAShapeLayer()
    private let rightEyeClosedLayer = CAShapeLayer()
    private enum ActiveInputMode {
        case keyboard
        case mouse
    }

    private let dogIdleMouthLayer = CALayer()
    private let dogTongueLayer = CALayer()
    private let dogActiveMouthLayer = CALayer()
    private let dogActiveTongueLayer = CALayer()
    private let dogMouseMouthLayer = CALayer()
    private let dogSleepMouthLayer = CAShapeLayer()
    private let sleepZLayer = CALayer()
    private let drumBurstsContainerLayer = CALayer()

    private let deskLayer = CALayer()
    private let keyboardGroupLayer = CALayer()
    private let keyHighlightLayer = CAShapeLayer()
    private let mouseLayer = CALayer()
    private let mouseLeftHighlightLayer = CAShapeLayer()
    private let mouseRightHighlightLayer = CAShapeLayer()
    private let mouseWheelLayer = CAShapeLayer()

    private var leftArmLayer: ArticulatedArmLayer!
    private var rightArmLayer: ArticulatedArmLayer!

    private var character: CompanionCharacter
    private var activityState: CatActivityState = .idle
    private var activeInputMode: ActiveInputMode = .keyboard
    private var idleTimer: Timer?
    private var sleepTimer: Timer?
    private var blinkTimer: Timer?
    private var armPhysicsTimer: Timer?
    private var keyReturnWorkItem: DispatchWorkItem?
    private var rightReturnWorkItem: DispatchWorkItem?
    private var clickReleaseWorkItem: DispatchWorkItem?

    private var widgetScale: CGFloat = 1.0
    private var isRightPawOnMouse = false
    private var temikAlternateLeft = true

    private let leftPawRestPosition = CGPoint(x: 94, y: 134)
    private let rightPawRestPosition = CGPoint(x: 142, y: 134)
    private var leftPawCurrent = CGPoint(x: 94, y: 134)
    private var leftPawTarget = CGPoint(x: 94, y: 134)
    private var rightPawCurrent = CGPoint(x: 142, y: 134)
    private var rightPawTarget = CGPoint(x: 142, y: 134)

    private let mouseBasePosition = CGPoint(x: 184, y: 159)
    private var mouseCurrentPosition = CGPoint(x: 184, y: 159)
    private var mouseTargetPosition = CGPoint(x: 184, y: 159)
    private let dogDeskScale: CGFloat = 0.74
    private let deskPivot = CGPoint(x: 114, y: 143)

    // Color Palette — Shared Outline & Мышка (Slender Soft Brown/Grey Tabby Female Cat)
    private let outlineColor = NSColor(calibratedRed: 0.16, green: 0.11, blue: 0.09, alpha: 1.0).cgColor
    private let coatBaseColor = NSColor(calibratedRed: 0.56, green: 0.48, blue: 0.40, alpha: 1.0).cgColor
    private let coatShadowColor = NSColor(calibratedRed: 0.45, green: 0.37, blue: 0.30, alpha: 1.0).cgColor
    private let coatHighlightColor = NSColor(calibratedRed: 0.67, green: 0.59, blue: 0.50, alpha: 1.0).cgColor
    private let stripeColor = NSColor(calibratedRed: 0.25, green: 0.19, blue: 0.15, alpha: 1.0).cgColor
    private let creamFurColor = NSColor(calibratedRed: 0.87, green: 0.81, blue: 0.72, alpha: 1.0).cgColor
    private let creamHighlightColor = NSColor(calibratedRed: 0.94, green: 0.90, blue: 0.82, alpha: 1.0).cgColor
    private let earPinkColor = NSColor(calibratedRed: 0.85, green: 0.60, blue: 0.58, alpha: 1.0).cgColor
    private let earHairColor = NSColor(calibratedRed: 0.93, green: 0.87, blue: 0.79, alpha: 0.88).cgColor
    private let nosePinkColor = NSColor(calibratedRed: 0.86, green: 0.54, blue: 0.55, alpha: 1.0).cgColor
    private let whiskerColor = NSColor(calibratedRed: 0.96, green: 0.92, blue: 0.85, alpha: 0.86).cgColor

    // Olive / Swamp-Green ("болотно-зелёный") Eye Palette
    private let irisOliveBase = NSColor(calibratedRed: 0.46, green: 0.52, blue: 0.21, alpha: 1.0).cgColor
    private let irisOliveShadow = NSColor(calibratedRed: 0.33, green: 0.38, blue: 0.14, alpha: 1.0).cgColor
    private let irisOliveHighlight = NSColor(calibratedRed: 0.65, green: 0.71, blue: 0.32, alpha: 1.0).cgColor

    // Color Palette — Тёмик (Golden-Fawn & Cream Husky/Shepherd Dog)
    private let dogGoldColor = NSColor(calibratedRed: 0.827, green: 0.596, blue: 0.318, alpha: 1.0).cgColor
    private let dogGoldShadowColor = NSColor(calibratedRed: 0.698, green: 0.467, blue: 0.231, alpha: 1.0).cgColor
    private let dogGoldHighlightColor = NSColor(calibratedRed: 0.894, green: 0.702, blue: 0.443, alpha: 1.0).cgColor
    private let dogCreamColor = NSColor(calibratedRed: 0.957, green: 0.925, blue: 0.863, alpha: 1.0).cgColor
    private let dogCreamBrightColor = NSColor(calibratedRed: 0.984, green: 0.969, blue: 0.933, alpha: 1.0).cgColor
    private let dogTailTipColor = NSColor(calibratedRed: 0.463, green: 0.384, blue: 0.306, alpha: 0.88).cgColor
    private let dogInnerEarColor = NSColor(calibratedRed: 0.875, green: 0.694, blue: 0.659, alpha: 1.0).cgColor
    private let dogEarHairColor = NSColor(calibratedRed: 0.973, green: 0.941, blue: 0.878, alpha: 0.90).cgColor
    private let dogBlackColor = NSColor(calibratedRed: 0.067, green: 0.063, blue: 0.071, alpha: 1.0).cgColor
    private let dogMouthInteriorColor = NSColor(calibratedRed: 0.231, green: 0.118, blue: 0.118, alpha: 1.0).cgColor
    private let dogTongueColor = NSColor(calibratedRed: 0.886, green: 0.427, blue: 0.494, alpha: 1.0).cgColor
    private let dogTongueGrooveColor = NSColor(calibratedRed: 0.773, green: 0.318, blue: 0.388, alpha: 1.0).cgColor

    init(frame frameRect: NSRect, character: CompanionCharacter) {
        self.character = character
        super.init(frame: frameRect)
        setupLayers()
        transitionToIdle(animate: false, force: true)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    deinit {
        idleTimer?.invalidate()
        sleepTimer?.invalidate()
        blinkTimer?.invalidate()
        armPhysicsTimer?.invalidate()
    }

    func setCharacter(_ nextCharacter: CompanionCharacter) {
        guard nextCharacter != character else { return }
        character = nextCharacter
        let previousState = activityState
        rebuildCharacterLayers()
        updateContentsScale()

        switch previousState {
        case .sleeping:
            transitionToSleeping()
        case .idle:
            transitionToIdle(animate: false, force: true)
        case .active:
            activityState = .idle
            wakeIfNeeded()
        }
    }

    func setWidgetScale(_ scale: CGFloat) {
        widgetScale = scale
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        sceneLayer.transform = CATransform3DMakeScale(scale, scale, 1.0)
        updateContentsScale()
        CATransaction.commit()
    }

    func updateContentsScale() {
        let backingScale = (window?.backingScaleFactor ?? NSScreen.main?.backingScaleFactor ?? 2.0) * max(widgetScale, 1.0)
        applyContentsScale(backingScale, to: sceneLayer)
    }

    private func applyContentsScale(_ scale: CGFloat, to layer: CALayer) {
        layer.contentsScale = scale
        layer.sublayers?.forEach { applyContentsScale(scale, to: $0) }
    }

    // MARK: - Window Drag & Context Menu

    override func mouseDown(with event: NSEvent) {
        handleGlobalInput(.keyDown(isLeftHand: true, columnFactor: 0.5, rowFactor: 0.0, isSpace: true))
        window?.performDrag(with: event)
    }

    override func rightMouseDown(with event: NSEvent) {
        onRequestContextMenu?(event)
    }

    // MARK: - Layer Construction

    private func setupLayers() {
        wantsLayer = true
        let root = CALayer()
        root.backgroundColor = NSColor.clear.cgColor
        self.layer = root

        sceneLayer.bounds = CGRect(origin: .zero, size: Self.baseSize)
        sceneLayer.anchorPoint = .zero
        sceneLayer.position = .zero
        sceneLayer.isGeometryFlipped = true
        root.addSublayer(sceneLayer)

        armsContainerLayer.bounds = CGRect(origin: .zero, size: Self.baseSize)
        armsContainerLayer.anchorPoint = .zero
        armsContainerLayer.position = .zero

        drumBurstsContainerLayer.bounds = CGRect(origin: .zero, size: Self.baseSize)
        drumBurstsContainerLayer.anchorPoint = .zero
        drumBurstsContainerLayer.position = .zero

        sceneLayer.addSublayer(tailLayer)
        sceneLayer.addSublayer(bodyLayer)
        buildDeskLayer()
        // Arms placed BEHIND head layer so sleeping & idle shoulders always grow under the head cleanly
        sceneLayer.addSublayer(armsContainerLayer)
        sceneLayer.addSublayer(drumBurstsContainerLayer)
        sceneLayer.addSublayer(headGroupLayer)
        sceneLayer.addSublayer(sleepZLayer)

        rebuildCharacterLayers()
        updateContentsScale()
    }

    private func mapDeskPoint(_ pt: CGPoint) -> CGPoint {
        guard character == .temik else { return pt }
        return CGPoint(
            x: deskPivot.x + (pt.x - deskPivot.x) * dogDeskScale,
            y: deskPivot.y + (pt.y - deskPivot.y) * dogDeskScale
        )
    }

    private func rebuildCharacterLayers() {
        CATransaction.begin()
        CATransaction.setDisableActions(true)

        [
            tailLayer,
            bodyLayer,
            armsContainerLayer,
            drumBurstsContainerLayer,
            headGroupLayer,
            leftEyeGroupLayer,
            rightEyeGroupLayer,
            dogIdleMouthLayer,
            dogTongueLayer,
            dogActiveMouthLayer,
            dogActiveTongueLayer,
            dogMouseMouthLayer,
            sleepZLayer
        ].forEach { layer in
            layer.removeAllAnimations()
            layer.sublayers?.forEach { $0.removeFromSuperlayer() }
        }
        keyboardGroupLayer.removeAllAnimations()

        headGroupLayer.transform = CATransform3DIdentity
        bodyLayer.transform = CATransform3DIdentity
        tailLayer.transform = CATransform3DIdentity
        leftEyeGroupLayer.transform = CATransform3DIdentity
        rightEyeGroupLayer.transform = CATransform3DIdentity
        dogTongueLayer.transform = CATransform3DIdentity
        dogActiveTongueLayer.transform = CATransform3DIdentity
        deskLayer.transform = (character == .temik)
            ? CATransform3DMakeScale(dogDeskScale, dogDeskScale, 1.0)
            : CATransform3DIdentity

        buildTailLayer()
        buildBodyLayer()
        buildArmsLayer()
        buildHeadLayer()
        buildSleepZLayer()

        CATransaction.commit()
    }

    private func makeShape(
        path: CGPath,
        fill: CGColor? = nil,
        stroke: CGColor? = nil,
        lineWidth: CGFloat = 0,
        lineCap: CAShapeLayerLineCap = .round,
        lineJoin: CAShapeLayerLineJoin = .round
    ) -> CAShapeLayer {
        let shape = CAShapeLayer()
        shape.path = path
        shape.fillColor = fill
        shape.strokeColor = stroke
        shape.lineWidth = lineWidth
        shape.lineCap = lineCap
        shape.lineJoin = lineJoin
        return shape
    }

    private func buildTailLayer() {
        tailLayer.bounds = CGRect(origin: .zero, size: Self.baseSize)
        tailLayer.anchorPoint = CGPoint(x: 147.0 / Self.baseSize.width, y: 134.0 / Self.baseSize.height)
        tailLayer.position = CGPoint(x: 147, y: 134)

        if character == .temik {
            // Wheat-ear (колосок) fluffy plume tail
            let tailPath = CGMutablePath()
            tailPath.move(to: CGPoint(x: 145, y: 135))
            tailPath.addQuadCurve(to: CGPoint(x: 174, y: 131), control: CGPoint(x: 162, y: 137))
            tailPath.addLine(to: CGPoint(x: 169, y: 127))
            tailPath.addQuadCurve(to: CGPoint(x: 190, y: 112), control: CGPoint(x: 183, y: 122))
            tailPath.addLine(to: CGPoint(x: 184, y: 110))
            tailPath.addQuadCurve(to: CGPoint(x: 196, y: 90), control: CGPoint(x: 195, y: 101))
            tailPath.addLine(to: CGPoint(x: 190, y: 90))
            tailPath.addQuadCurve(to: CGPoint(x: 191, y: 69), control: CGPoint(x: 196, y: 79))
            tailPath.addLine(to: CGPoint(x: 186, y: 71))
            tailPath.addQuadCurve(to: CGPoint(x: 181, y: 59), control: CGPoint(x: 186, y: 63))
            tailPath.addQuadCurve(to: CGPoint(x: 175, y: 74), control: CGPoint(x: 176, y: 66))
            tailPath.addLine(to: CGPoint(x: 179, y: 75))
            tailPath.addQuadCurve(to: CGPoint(x: 171, y: 91), control: CGPoint(x: 172, y: 82))
            tailPath.addLine(to: CGPoint(x: 176, y: 92))
            tailPath.addQuadCurve(to: CGPoint(x: 166, y: 109), control: CGPoint(x: 168, y: 100))
            tailPath.addLine(to: CGPoint(x: 171, y: 110))
            tailPath.addQuadCurve(to: CGPoint(x: 145, y: 123), control: CGPoint(x: 161, y: 118))
            tailPath.closeSubpath()

            tailLayer.addSublayer(makeShape(path: tailPath, fill: dogGoldColor))

            let tailMask = makeShape(path: tailPath, fill: NSColor.black.cgColor)
            let tailDetails = CALayer()
            tailDetails.mask = tailMask

            let creamBelly = CGMutablePath()
            creamBelly.move(to: CGPoint(x: 145, y: 123))
            creamBelly.addQuadCurve(to: CGPoint(x: 175, y: 74), control: CGPoint(x: 168, y: 117))
            creamBelly.addLine(to: CGPoint(x: 183, y: 78))
            creamBelly.addQuadCurve(to: CGPoint(x: 145, y: 134), control: CGPoint(x: 178, y: 122))
            creamBelly.closeSubpath()
            tailDetails.addSublayer(makeShape(path: creamBelly, fill: dogCreamColor.copy(alpha: 0.82)))

            let smokyTip = CGMutablePath()
            smokyTip.move(to: CGPoint(x: 172, y: 79))
            smokyTip.addQuadCurve(to: CGPoint(x: 181, y: 58), control: CGPoint(x: 180, y: 61))
            smokyTip.addQuadCurve(to: CGPoint(x: 194, y: 84), control: CGPoint(x: 193, y: 66))
            smokyTip.addQuadCurve(to: CGPoint(x: 172, y: 79), control: CGPoint(x: 182, y: 81))
            smokyTip.closeSubpath()
            tailDetails.addSublayer(makeShape(path: smokyTip, fill: dogTailTipColor.copy(alpha: 0.86)))

            let tuftStrokes = CGMutablePath()
            let tuftDefs: [(CGPoint, CGPoint, CGPoint)] = [
                (CGPoint(x: 167, y: 122), CGPoint(x: 175, y: 117), CGPoint(x: 180, y: 112)),
                (CGPoint(x: 173, y: 108), CGPoint(x: 181, y: 102), CGPoint(x: 187, y: 95)),
                (CGPoint(x: 178, y: 92), CGPoint(x: 184, y: 85), CGPoint(x: 188, y: 77))
            ]
            for (s, c, e) in tuftDefs {
                tuftStrokes.move(to: s)
                tuftStrokes.addQuadCurve(to: e, control: c)
            }
            tailDetails.addSublayer(makeShape(path: tuftStrokes, fill: nil, stroke: dogGoldShadowColor.copy(alpha: 0.52), lineWidth: 1.0))

            tailLayer.addSublayer(tailDetails)
            tailLayer.addSublayer(makeShape(path: tailPath, fill: nil, stroke: outlineColor, lineWidth: 1.8))
            return
        }

        let tailPath = CGMutablePath()
        tailPath.move(to: CGPoint(x: 146, y: 134))
        tailPath.addCurve(
            to: CGPoint(x: 179, y: 81),
            control1: CGPoint(x: 171, y: 134),
            control2: CGPoint(x: 183, y: 111)
        )
        tailPath.addCurve(
            to: CGPoint(x: 175.8, y: 73.5),
            control1: CGPoint(x: 178.4, y: 76),
            control2: CGPoint(x: 177.2, y: 73.5)
        )
        tailPath.addCurve(
            to: CGPoint(x: 174.6, y: 81.5),
            control1: CGPoint(x: 174.4, y: 73.5),
            control2: CGPoint(x: 174.2, y: 76.5)
        )
        tailPath.addCurve(
            to: CGPoint(x: 145, y: 126.5),
            control1: CGPoint(x: 176.2, y: 103),
            control2: CGPoint(x: 165, y: 124.5)
        )
        tailPath.closeSubpath()

        tailLayer.addSublayer(makeShape(path: tailPath, fill: coatBaseColor))

        let stripeMask = makeShape(path: tailPath, fill: NSColor.black.cgColor)
        let stripesContainer = CALayer()
        stripesContainer.mask = stripeMask

        let stripeSegments: [(CGPoint, CGPoint, CGFloat)] = [
            (CGPoint(x: 154, y: 123), CGPoint(x: 160, y: 134), 3.3),
            (CGPoint(x: 166, y: 114), CGPoint(x: 175, y: 122), 3.2),
            (CGPoint(x: 172, y: 102), CGPoint(x: 182, y: 107), 3.0),
            (CGPoint(x: 172, y: 89), CGPoint(x: 182, y: 92), 2.8),
            (CGPoint(x: 171, y: 73), CGPoint(x: 181, y: 79), 6.0)
        ]
        for (p1, p2, width) in stripeSegments {
            let p = CGMutablePath()
            p.move(to: p1)
            p.addLine(to: p2)
            stripesContainer.addSublayer(makeShape(path: p, fill: nil, stroke: stripeColor, lineWidth: width))
        }
        tailLayer.addSublayer(stripesContainer)

        tailLayer.addSublayer(makeShape(path: tailPath, fill: nil, stroke: outlineColor, lineWidth: 1.8))
    }

    private func buildBodyLayer() {
        bodyLayer.bounds = CGRect(origin: .zero, size: Self.baseSize)
        bodyLayer.anchorPoint = CGPoint(x: 0.5, y: 140.0 / Self.baseSize.height)
        bodyLayer.position = CGPoint(x: 118, y: 140)

        if character == .temik {
            let bodyPath = CGMutablePath()
            bodyPath.move(to: CGPoint(x: 84, y: 142))
            bodyPath.addCurve(
                to: CGPoint(x: 93, y: 96),
                control1: CGPoint(x: 83, y: 117),
                control2: CGPoint(x: 87, y: 101)
            )
            bodyPath.addLine(to: CGPoint(x: 143, y: 96))
            bodyPath.addCurve(
                to: CGPoint(x: 152, y: 142),
                control1: CGPoint(x: 149, y: 101),
                control2: CGPoint(x: 153, y: 117)
            )
            bodyPath.closeSubpath()

            bodyLayer.addSublayer(makeShape(path: bodyPath, fill: dogGoldColor))

            let bodyMask = makeShape(path: bodyPath, fill: NSColor.black.cgColor)
            let bodyDetail = CALayer()
            bodyDetail.mask = bodyMask

            let sideShadowL = CGMutablePath()
            sideShadowL.addEllipse(in: CGRect(x: 78.5, y: 98, width: 15, height: 46))
            bodyDetail.addSublayer(makeShape(path: sideShadowL, fill: dogGoldShadowColor))

            let sideShadowR = CGMutablePath()
            sideShadowR.addEllipse(in: CGRect(x: 142.5, y: 98, width: 15, height: 46))
            bodyDetail.addSublayer(makeShape(path: sideShadowR, fill: dogGoldShadowColor))

            let shoulderSaddle = CGMutablePath()
            shoulderSaddle.addEllipse(in: CGRect(x: 89, y: 91.5, width: 58, height: 15))
            bodyDetail.addSublayer(makeShape(path: shoulderSaddle, fill: NSColor(calibratedRed: 0.463, green: 0.384, blue: 0.306, alpha: 0.35).cgColor))

            let chestPath = CGMutablePath()
            chestPath.move(to: CGPoint(x: 102, y: 97))
            chestPath.addLine(to: CGPoint(x: 99, y: 108))
            chestPath.addLine(to: CGPoint(x: 103, y: 113))
            chestPath.addLine(to: CGPoint(x: 98, y: 122))
            chestPath.addLine(to: CGPoint(x: 101, y: 142))
            chestPath.addLine(to: CGPoint(x: 135, y: 142))
            chestPath.addLine(to: CGPoint(x: 138, y: 122))
            chestPath.addLine(to: CGPoint(x: 133, y: 113))
            chestPath.addLine(to: CGPoint(x: 137, y: 108))
            chestPath.addLine(to: CGPoint(x: 134, y: 97))
            chestPath.closeSubpath()
            bodyDetail.addSublayer(makeShape(path: chestPath, fill: dogCreamColor))

            let chestHighlight = CGMutablePath()
            chestHighlight.addEllipse(in: CGRect(x: 107, y: 108, width: 22, height: 26))
            bodyDetail.addSublayer(makeShape(path: chestHighlight, fill: dogCreamBrightColor))

            let neckShadow = CGMutablePath()
            neckShadow.addEllipse(in: CGRect(x: 98, y: 95.5, width: 40, height: 9))
            bodyDetail.addSublayer(makeShape(path: neckShadow, fill: NSColor(calibratedRed: 0.47, green: 0.32, blue: 0.18, alpha: 0.22).cgColor))

            bodyLayer.addSublayer(bodyDetail)
            bodyLayer.addSublayer(makeShape(path: bodyPath, fill: nil, stroke: outlineColor, lineWidth: 1.9))
            return
        }

        let bodyPath = CGMutablePath()
        bodyPath.move(to: CGPoint(x: 87, y: 142))
        bodyPath.addCurve(
            to: CGPoint(x: 95, y: 97),
            control1: CGPoint(x: 86, y: 118),
            control2: CGPoint(x: 90, y: 103)
        )
        bodyPath.addLine(to: CGPoint(x: 141, y: 97))
        bodyPath.addCurve(
            to: CGPoint(x: 149, y: 142),
            control1: CGPoint(x: 146, y: 103),
            control2: CGPoint(x: 150, y: 118)
        )
        bodyPath.closeSubpath()

        bodyLayer.addSublayer(makeShape(path: bodyPath, fill: coatBaseColor))

        let bodyMask = makeShape(path: bodyPath, fill: NSColor.black.cgColor)
        let bodyDetail = CALayer()
        bodyDetail.mask = bodyMask

        let sideShadowL = CGMutablePath()
        sideShadowL.addEllipse(in: CGRect(x: 82.5, y: 99, width: 13, height: 44))
        bodyDetail.addSublayer(makeShape(path: sideShadowL, fill: coatShadowColor))

        let sideShadowR = CGMutablePath()
        sideShadowR.addEllipse(in: CGRect(x: 140.5, y: 99, width: 13, height: 44))
        bodyDetail.addSublayer(makeShape(path: sideShadowR, fill: coatShadowColor))

        let chestPath = CGMutablePath()
        chestPath.move(to: CGPoint(x: 107, y: 101))
        chestPath.addLine(to: CGPoint(x: 105, y: 112))
        chestPath.addLine(to: CGPoint(x: 107, y: 116))
        chestPath.addLine(to: CGPoint(x: 104, y: 124))
        chestPath.addLine(to: CGPoint(x: 106, y: 142))
        chestPath.addLine(to: CGPoint(x: 130, y: 142))
        chestPath.addLine(to: CGPoint(x: 132, y: 124))
        chestPath.addLine(to: CGPoint(x: 129, y: 116))
        chestPath.addLine(to: CGPoint(x: 131, y: 112))
        chestPath.addLine(to: CGPoint(x: 129, y: 101))
        chestPath.closeSubpath()
        bodyDetail.addSublayer(makeShape(path: chestPath, fill: creamFurColor))

        let chestHighlight = CGMutablePath()
        chestHighlight.addEllipse(in: CGRect(x: 109, y: 111, width: 18, height: 22))
        bodyDetail.addSublayer(makeShape(path: chestHighlight, fill: creamHighlightColor))

        let neckShadow = CGMutablePath()
        neckShadow.addEllipse(in: CGRect(x: 100, y: 96.5, width: 36, height: 9))
        bodyDetail.addSublayer(makeShape(path: neckShadow, fill: NSColor(calibratedRed: 0.30, green: 0.22, blue: 0.17, alpha: 0.24).cgColor))

        let stripePaths: [(CGPoint, CGPoint, CGPoint, CGFloat)] = [
            (CGPoint(x: 85, y: 112), CGPoint(x: 93, y: 115), CGPoint(x: 101, y: 118), 3.0),
            (CGPoint(x: 84, y: 124), CGPoint(x: 93, y: 126), CGPoint(x: 102, y: 129), 3.1),
            (CGPoint(x: 85, y: 134), CGPoint(x: 93, y: 136), CGPoint(x: 100, y: 138), 2.8),
            (CGPoint(x: 151, y: 112), CGPoint(x: 143, y: 115), CGPoint(x: 135, y: 118), 3.0),
            (CGPoint(x: 152, y: 124), CGPoint(x: 143, y: 126), CGPoint(x: 134, y: 129), 3.1),
            (CGPoint(x: 151, y: 134), CGPoint(x: 143, y: 136), CGPoint(x: 136, y: 138), 2.8)
        ]
        for (start, ctrl, end, lw) in stripePaths {
            let p = CGMutablePath()
            p.move(to: start)
            p.addQuadCurve(to: end, control: ctrl)
            bodyDetail.addSublayer(makeShape(path: p, fill: nil, stroke: stripeColor, lineWidth: lw))
        }

        bodyLayer.addSublayer(bodyDetail)
        bodyLayer.addSublayer(makeShape(path: bodyPath, fill: nil, stroke: outlineColor, lineWidth: 1.9))
    }

    private func addTaperedWhisker(
        to container: CALayer,
        root: CGPoint,
        control: CGPoint,
        tip: CGPoint,
        rootHalfWidth: CGFloat
    ) {
        let dx = tip.x - root.x
        let dy = tip.y - root.y
        let len = max(hypot(dx, dy), 1.0)
        let nx = -dy / len
        let ny = dx / len

        let p = CGMutablePath()
        p.move(to: CGPoint(x: root.x - nx * rootHalfWidth, y: root.y - ny * rootHalfWidth))
        p.addQuadCurve(
            to: tip,
            control: CGPoint(x: control.x - nx * (rootHalfWidth * 0.45), y: control.y - ny * (rootHalfWidth * 0.45))
        )
        p.addQuadCurve(
            to: CGPoint(x: root.x + nx * rootHalfWidth, y: root.y + ny * rootHalfWidth),
            control: CGPoint(x: control.x + nx * (rootHalfWidth * 0.45), y: control.y + ny * (rootHalfWidth * 0.45))
        )
        p.closeSubpath()
        container.addSublayer(makeShape(path: p, fill: whiskerColor))
    }

    private func buildHeadLayer() {
        headGroupLayer.bounds = CGRect(origin: .zero, size: Self.baseSize)
        headGroupLayer.anchorPoint = CGPoint(x: 0.5, y: 98.0 / Self.baseSize.height)
        headGroupLayer.position = CGPoint(x: 118, y: 98)

        if character == .temik {
            buildDogHeadLayer()
            return
        }

        // Left Ear + fine ear hairs
        let leftEarPath = CGMutablePath()
        leftEarPath.move(to: CGPoint(x: 86, y: 58))
        leftEarPath.addCurve(to: CGPoint(x: 85, y: 26), control1: CGPoint(x: 82, y: 44), control2: CGPoint(x: 82, y: 29))
        leftEarPath.addCurve(to: CGPoint(x: 105, y: 43), control1: CGPoint(x: 90, y: 24), control2: CGPoint(x: 100, y: 32))
        leftEarPath.closeSubpath()
        headGroupLayer.addSublayer(makeShape(path: leftEarPath, fill: coatBaseColor, stroke: outlineColor, lineWidth: 1.9))

        let leftInnerEar = CGMutablePath()
        leftInnerEar.move(to: CGPoint(x: 88.5, y: 52))
        leftInnerEar.addCurve(to: CGPoint(x: 87.5, y: 32.5), control1: CGPoint(x: 86, y: 43), control2: CGPoint(x: 86, y: 35))
        leftInnerEar.addCurve(to: CGPoint(x: 100.5, y: 44), control1: CGPoint(x: 91, y: 31), control2: CGPoint(x: 97.5, y: 37.5))
        leftInnerEar.closeSubpath()
        headGroupLayer.addSublayer(makeShape(path: leftInnerEar, fill: earPinkColor))

        let leftEarHairs: [(CGPoint, CGPoint, CGPoint)] = [
            (CGPoint(x: 88, y: 50), CGPoint(x: 91, y: 46), CGPoint(x: 95, y: 45)),
            (CGPoint(x: 87, y: 46), CGPoint(x: 91, y: 43), CGPoint(x: 96, y: 43)),
            (CGPoint(x: 87, y: 42), CGPoint(x: 90, y: 40), CGPoint(x: 94, y: 41)),
            (CGPoint(x: 91, y: 51), CGPoint(x: 94, y: 48), CGPoint(x: 98, y: 47))
        ]
        for (s, c, e) in leftEarHairs {
            let p = CGMutablePath()
            p.move(to: s)
            p.addQuadCurve(to: e, control: c)
            headGroupLayer.addSublayer(makeShape(path: p, fill: nil, stroke: earHairColor, lineWidth: 0.85))
        }

        // Right Ear + fine ear hairs
        let rightEarPath = CGMutablePath()
        rightEarPath.move(to: CGPoint(x: 150, y: 58))
        rightEarPath.addCurve(to: CGPoint(x: 151, y: 26), control1: CGPoint(x: 154, y: 44), control2: CGPoint(x: 154, y: 29))
        rightEarPath.addCurve(to: CGPoint(x: 131, y: 43), control1: CGPoint(x: 146, y: 24), control2: CGPoint(x: 136, y: 32))
        rightEarPath.closeSubpath()
        headGroupLayer.addSublayer(makeShape(path: rightEarPath, fill: coatBaseColor, stroke: outlineColor, lineWidth: 1.9))

        let rightInnerEar = CGMutablePath()
        rightInnerEar.move(to: CGPoint(x: 147.5, y: 52))
        rightInnerEar.addCurve(to: CGPoint(x: 148.5, y: 32.5), control1: CGPoint(x: 150, y: 43), control2: CGPoint(x: 150, y: 35))
        rightInnerEar.addCurve(to: CGPoint(x: 135.5, y: 44), control1: CGPoint(x: 145, y: 31), control2: CGPoint(x: 138.5, y: 37.5))
        rightInnerEar.closeSubpath()
        headGroupLayer.addSublayer(makeShape(path: rightInnerEar, fill: earPinkColor))

        let rightEarHairs: [(CGPoint, CGPoint, CGPoint)] = [
            (CGPoint(x: 148, y: 50), CGPoint(x: 145, y: 46), CGPoint(x: 141, y: 45)),
            (CGPoint(x: 149, y: 46), CGPoint(x: 145, y: 43), CGPoint(x: 140, y: 43)),
            (CGPoint(x: 149, y: 42), CGPoint(x: 146, y: 40), CGPoint(x: 142, y: 41)),
            (CGPoint(x: 145, y: 51), CGPoint(x: 142, y: 48), CGPoint(x: 138, y: 47))
        ]
        for (s, c, e) in rightEarHairs {
            let p = CGMutablePath()
            p.move(to: s)
            p.addQuadCurve(to: e, control: c)
            headGroupLayer.addSublayer(makeShape(path: p, fill: nil, stroke: earHairColor, lineWidth: 0.85))
        }

        // Slender Petite Head Silhouette
        let headPath = CGMutablePath()
        headPath.move(to: CGPoint(x: 118, y: 40))
        headPath.addCurve(to: CGPoint(x: 150, y: 64), control1: CGPoint(x: 136, y: 40), control2: CGPoint(x: 147, y: 49))
        headPath.addLine(to: CGPoint(x: 154, y: 70.5))
        headPath.addLine(to: CGPoint(x: 150, y: 74))
        headPath.addLine(to: CGPoint(x: 152.5, y: 79.5))
        headPath.addLine(to: CGPoint(x: 149, y: 82.5))
        headPath.addCurve(to: CGPoint(x: 118, y: 99), control1: CGPoint(x: 144, y: 94), control2: CGPoint(x: 133, y: 99))
        headPath.addCurve(to: CGPoint(x: 87, y: 82.5), control1: CGPoint(x: 103, y: 99), control2: CGPoint(x: 92, y: 94))
        headPath.addLine(to: CGPoint(x: 83.5, y: 79.5))
        headPath.addLine(to: CGPoint(x: 86, y: 74))
        headPath.addLine(to: CGPoint(x: 82, y: 70.5))
        headPath.addLine(to: CGPoint(x: 86, y: 64))
        headPath.addCurve(to: CGPoint(x: 118, y: 40), control1: CGPoint(x: 89, y: 49), control2: CGPoint(x: 100, y: 40))
        headPath.closeSubpath()

        headGroupLayer.addSublayer(makeShape(path: headPath, fill: coatBaseColor))

        let headMask = makeShape(path: headPath, fill: NSColor.black.cgColor)
        let headDetail = CALayer()
        headDetail.mask = headMask

        let chinShadow = CGMutablePath()
        chinShadow.addEllipse(in: CGRect(x: 85, y: 84, width: 66, height: 18))
        headDetail.addSublayer(makeShape(path: chinShadow, fill: coatShadowColor))

        let browHighlight = CGMutablePath()
        browHighlight.addEllipse(in: CGRect(x: 96, y: 46, width: 44, height: 30))
        headDetail.addSublayer(makeShape(path: browHighlight, fill: coatHighlightColor))

        // Forehead "M" markings
        let mCenter = CGMutablePath()
        mCenter.move(to: CGPoint(x: 118, y: 41.5))
        mCenter.addLine(to: CGPoint(x: 118, y: 56))
        headDetail.addSublayer(makeShape(path: mCenter, fill: nil, stroke: stripeColor, lineWidth: 2.4))

        let mLeft = CGMutablePath()
        mLeft.move(to: CGPoint(x: 111.5, y: 43))
        mLeft.addQuadCurve(to: CGPoint(x: 107.5, y: 56), control: CGPoint(x: 111.5, y: 50))
        headDetail.addSublayer(makeShape(path: mLeft, fill: nil, stroke: stripeColor, lineWidth: 2.2))

        let mRight = CGMutablePath()
        mRight.move(to: CGPoint(x: 124.5, y: 43))
        mRight.addQuadCurve(to: CGPoint(x: 128.5, y: 56), control: CGPoint(x: 124.5, y: 50))
        headDetail.addSublayer(makeShape(path: mRight, fill: nil, stroke: stripeColor, lineWidth: 2.2))

        let facialStripes: [(CGPoint, CGPoint, CGPoint, CGFloat)] = [
            (CGPoint(x: 90, y: 52), CGPoint(x: 96, y: 54), CGPoint(x: 100, y: 56.5), 2.1),
            (CGPoint(x: 85, y: 73.5), CGPoint(x: 91.5, y: 74.5), CGPoint(x: 97, y: 77), 2.2),
            (CGPoint(x: 87, y: 80.5), CGPoint(x: 93, y: 80.5), CGPoint(x: 98, y: 82), 2.0),
            (CGPoint(x: 146, y: 52), CGPoint(x: 140, y: 54), CGPoint(x: 136, y: 56.5), 2.1),
            (CGPoint(x: 151, y: 73.5), CGPoint(x: 144.5, y: 74.5), CGPoint(x: 139, y: 77), 2.2),
            (CGPoint(x: 149, y: 80.5), CGPoint(x: 143, y: 80.5), CGPoint(x: 138, y: 82), 2.0)
        ]
        for (start, ctrl, end, lw) in facialStripes {
            let p = CGMutablePath()
            p.move(to: start)
            p.addQuadCurve(to: end, control: ctrl)
            headDetail.addSublayer(makeShape(path: p, fill: nil, stroke: stripeColor, lineWidth: lw))
        }
        headGroupLayer.addSublayer(headDetail)

        headGroupLayer.addSublayer(makeShape(path: headPath, fill: nil, stroke: outlineColor, lineWidth: 1.9))

        // Petite Lower Chin + Muzzle Whisker Pads
        let chinPatch = CGMutablePath()
        chinPatch.addEllipse(in: CGRect(x: 111.2, y: 82.4, width: 13.6, height: 7.2))
        headGroupLayer.addSublayer(makeShape(path: chinPatch, fill: creamFurColor))

        let leftPuff = CGMutablePath()
        leftPuff.addEllipse(in: CGRect(x: 104.5, y: 75.7, width: 14.0, height: 9.6))
        headGroupLayer.addSublayer(makeShape(path: leftPuff, fill: creamHighlightColor))

        let rightPuff = CGMutablePath()
        rightPuff.addEllipse(in: CGRect(x: 117.5, y: 75.7, width: 14.0, height: 9.6))
        headGroupLayer.addSublayer(makeShape(path: rightPuff, fill: creamHighlightColor))

        let bridgePath = CGMutablePath()
        bridgePath.move(to: CGPoint(x: 118, y: 64))
        bridgePath.addLine(to: CGPoint(x: 118, y: 74))
        headGroupLayer.addSublayer(makeShape(path: bridgePath, fill: nil, stroke: coatHighlightColor, lineWidth: 3.6))

        // Pink Nose
        let nosePath = CGMutablePath()
        nosePath.move(to: CGPoint(x: 115, y: 76))
        nosePath.addQuadCurve(to: CGPoint(x: 121, y: 76), control: CGPoint(x: 118, y: 74.8))
        nosePath.addQuadCurve(to: CGPoint(x: 118, y: 79.8), control: CGPoint(x: 121, y: 78.6))
        nosePath.addQuadCurve(to: CGPoint(x: 115, y: 76), control: CGPoint(x: 115, y: 78.6))
        nosePath.closeSubpath()
        headGroupLayer.addSublayer(makeShape(path: nosePath, fill: nosePinkColor, stroke: outlineColor, lineWidth: 0.9))

        // Mouth (:3)
        let mouthPath = CGMutablePath()
        mouthPath.move(to: CGPoint(x: 118, y: 79.8))
        mouthPath.addLine(to: CGPoint(x: 118, y: 82.5))
        mouthPath.move(to: CGPoint(x: 111.8, y: 82.5))
        mouthPath.addQuadCurve(to: CGPoint(x: 118, y: 82.5), control: CGPoint(x: 115, y: 86.2))
        mouthPath.addQuadCurve(to: CGPoint(x: 124.2, y: 82.5), control: CGPoint(x: 121, y: 86.2))
        headGroupLayer.addSublayer(makeShape(path: mouthPath, fill: nil, stroke: outlineColor, lineWidth: 1.35))

        // 5 Tapered Downward-Curving Whiskers per side
        let leftWhiskers: [(CGPoint, CGPoint, CGPoint, CGFloat)] = [
            (CGPoint(x: 106.0, y: 77.0), CGPoint(x: 90, y: 74.0), CGPoint(x: 74, y: 80.0), 0.52),
            (CGPoint(x: 105.0, y: 78.5), CGPoint(x: 86, y: 77.0), CGPoint(x: 66, y: 85.0), 0.56),
            (CGPoint(x: 104.5, y: 80.0), CGPoint(x: 85, y: 81.0), CGPoint(x: 66, y: 90.5), 0.56),
            (CGPoint(x: 105.0, y: 81.5), CGPoint(x: 88, y: 84.5), CGPoint(x: 71, y: 95.0), 0.50),
            (CGPoint(x: 106.5, y: 83.0), CGPoint(x: 93, y: 87.5), CGPoint(x: 79, y: 98.0), 0.46)
        ]
        for (root, ctrl, tip, hw) in leftWhiskers {
            addTaperedWhisker(to: headGroupLayer, root: root, control: ctrl, tip: tip, rootHalfWidth: hw)
        }

        let rightWhiskers: [(CGPoint, CGPoint, CGPoint, CGFloat)] = [
            (CGPoint(x: 130.0, y: 77.0), CGPoint(x: 146, y: 74.0), CGPoint(x: 162, y: 80.0), 0.52),
            (CGPoint(x: 131.0, y: 78.5), CGPoint(x: 150, y: 77.0), CGPoint(x: 170, y: 85.0), 0.56),
            (CGPoint(x: 131.5, y: 80.0), CGPoint(x: 151, y: 81.0), CGPoint(x: 170, y: 90.5), 0.56),
            (CGPoint(x: 131.0, y: 81.5), CGPoint(x: 148, y: 84.5), CGPoint(x: 165, y: 95.0), 0.50),
            (CGPoint(x: 129.5, y: 83.0), CGPoint(x: 143, y: 87.5), CGPoint(x: 157, y: 98.0), 0.46)
        ]
        for (root, ctrl, tip, hw) in rightWhiskers {
            addTaperedWhisker(to: headGroupLayer, root: root, control: ctrl, tip: tip, rootHalfWidth: hw)
        }

        buildSingleLeftEye()
        buildRemovedRightEyeSoftShadow()
    }

    private func buildDogHeadLayer() {
        // Balanced Upright Left Ear: Gentle Concave Upper Sweep & Subtle Lower Cartilage Curve
        let leftEarPath = CGMutablePath()
        leftEarPath.move(to: CGPoint(x: 81.5, y: 59))
        leftEarPath.addCurve(to: CGPoint(x: 75.5, y: 15.0), control1: CGPoint(x: 77.5, y: 41), control2: CGPoint(x: 75.0, y: 23))
        leftEarPath.addQuadCurve(to: CGPoint(x: 79.8, y: 14.8), control: CGPoint(x: 77.2, y: 12.5))
        leftEarPath.addCurve(to: CGPoint(x: 92.5, y: 30.5), control1: CGPoint(x: 83.2, y: 21.5), control2: CGPoint(x: 87.2, y: 27.8))
        leftEarPath.addCurve(to: CGPoint(x: 103.5, y: 41.5), control1: CGPoint(x: 97.2, y: 32.0), control2: CGPoint(x: 101.2, y: 35.8))
        leftEarPath.addCurve(to: CGPoint(x: 89.5, y: 55), control1: CGPoint(x: 96.5, y: 44), control2: CGPoint(x: 92, y: 49))
        leftEarPath.closeSubpath()
        headGroupLayer.addSublayer(makeShape(path: leftEarPath, fill: dogGoldColor, stroke: outlineColor, lineWidth: 1.9))

        let leftInnerEar = CGMutablePath()
        leftInnerEar.move(to: CGPoint(x: 81.5, y: 52.8))
        leftInnerEar.addCurve(to: CGPoint(x: 77.6, y: 20.5), control1: CGPoint(x: 78.5, y: 42.0), control2: CGPoint(x: 76.8, y: 26.5))
        leftInnerEar.addCurve(to: CGPoint(x: 86.2, y: 33.8), control1: CGPoint(x: 80.5, y: 23.0), control2: CGPoint(x: 83.5, y: 28.5))
        leftInnerEar.addCurve(to: CGPoint(x: 88.2, y: 42.2), control1: CGPoint(x: 87.8, y: 37.2), control2: CGPoint(x: 87.0, y: 39.8))
        leftInnerEar.addCurve(to: CGPoint(x: 88.8, y: 51.0), control1: CGPoint(x: 89.6, y: 45.8), control2: CGPoint(x: 89.8, y: 48.8))
        leftInnerEar.addCurve(to: CGPoint(x: 81.5, y: 52.8), control1: CGPoint(x: 86.6, y: 53.5), control2: CGPoint(x: 83.4, y: 53.8))
        leftInnerEar.closeSubpath()
        headGroupLayer.addSublayer(makeShape(path: leftInnerEar, fill: dogInnerEarColor))

        let leftCartilageFill = CGMutablePath()
        leftCartilageFill.move(to: CGPoint(x: 90.8, y: 42.8))
        leftCartilageFill.addCurve(to: CGPoint(x: 87.8, y: 51.0), control1: CGPoint(x: 87.0, y: 43.4), control2: CGPoint(x: 85.8, y: 47.0))
        leftCartilageFill.addLine(to: CGPoint(x: 92.0, y: 48.6))
        leftCartilageFill.closeSubpath()
        headGroupLayer.addSublayer(makeShape(path: leftCartilageFill, fill: dogGoldColor))

        let leftCartilageLine = CGMutablePath()
        leftCartilageLine.move(to: CGPoint(x: 90.4, y: 42.7))
        leftCartilageLine.addQuadCurve(to: CGPoint(x: 87.8, y: 50.8), control: CGPoint(x: 86.0, y: 45.4))
        headGroupLayer.addSublayer(makeShape(path: leftCartilageLine, fill: nil, stroke: outlineColor, lineWidth: 1.1))

        let leftEarHairs: [(CGPoint, CGPoint, CGPoint)] = [
            (CGPoint(x: 88.0, y: 44.8), CGPoint(x: 83.8, y: 42.5), CGPoint(x: 79.6, y: 42.0)),
            (CGPoint(x: 86.8, y: 40.6), CGPoint(x: 82.8, y: 38.6), CGPoint(x: 79.0, y: 38.3)),
            (CGPoint(x: 85.4, y: 36.6), CGPoint(x: 81.8, y: 34.6), CGPoint(x: 78.6, y: 34.6)),
            (CGPoint(x: 89.0, y: 48.5), CGPoint(x: 84.8, y: 47.0), CGPoint(x: 81.0, y: 47.5))
        ]
        for (s, c, e) in leftEarHairs {
            let p = CGMutablePath()
            p.move(to: s)
            p.addQuadCurve(to: e, control: c)
            headGroupLayer.addSublayer(makeShape(path: p, fill: nil, stroke: dogEarHairColor, lineWidth: 0.9))
        }

        // Balanced Upright Right Ear: Gentle Concave Upper Sweep & Subtle Lower Cartilage Curve
        let rightEarPath = CGMutablePath()
        rightEarPath.move(to: CGPoint(x: 154.5, y: 59))
        rightEarPath.addCurve(to: CGPoint(x: 160.5, y: 15.0), control1: CGPoint(x: 158.5, y: 41), control2: CGPoint(x: 161.0, y: 23))
        rightEarPath.addQuadCurve(to: CGPoint(x: 156.2, y: 14.8), control: CGPoint(x: 158.8, y: 12.5))
        rightEarPath.addCurve(to: CGPoint(x: 143.5, y: 30.5), control1: CGPoint(x: 152.8, y: 21.5), control2: CGPoint(x: 148.8, y: 27.8))
        rightEarPath.addCurve(to: CGPoint(x: 132.5, y: 41.5), control1: CGPoint(x: 138.8, y: 32.0), control2: CGPoint(x: 134.8, y: 35.8))
        rightEarPath.addCurve(to: CGPoint(x: 146.5, y: 55), control1: CGPoint(x: 139.5, y: 44), control2: CGPoint(x: 144, y: 49))
        rightEarPath.closeSubpath()
        headGroupLayer.addSublayer(makeShape(path: rightEarPath, fill: dogGoldColor, stroke: outlineColor, lineWidth: 1.9))

        let rightInnerEar = CGMutablePath()
        rightInnerEar.move(to: CGPoint(x: 154.5, y: 52.8))
        rightInnerEar.addCurve(to: CGPoint(x: 158.4, y: 20.5), control1: CGPoint(x: 157.5, y: 42.0), control2: CGPoint(x: 159.2, y: 26.5))
        rightInnerEar.addCurve(to: CGPoint(x: 149.8, y: 33.8), control1: CGPoint(x: 155.5, y: 23.0), control2: CGPoint(x: 152.5, y: 28.5))
        rightInnerEar.addCurve(to: CGPoint(x: 147.8, y: 42.2), control1: CGPoint(x: 148.2, y: 37.2), control2: CGPoint(x: 149.0, y: 39.8))
        rightInnerEar.addCurve(to: CGPoint(x: 147.2, y: 51.0), control1: CGPoint(x: 146.4, y: 45.8), control2: CGPoint(x: 146.2, y: 48.8))
        rightInnerEar.addCurve(to: CGPoint(x: 154.5, y: 52.8), control1: CGPoint(x: 149.4, y: 53.5), control2: CGPoint(x: 152.6, y: 53.8))
        rightInnerEar.closeSubpath()
        headGroupLayer.addSublayer(makeShape(path: rightInnerEar, fill: dogInnerEarColor))

        let rightCartilageFill = CGMutablePath()
        rightCartilageFill.move(to: CGPoint(x: 145.2, y: 42.8))
        rightCartilageFill.addCurve(to: CGPoint(x: 148.2, y: 51.0), control1: CGPoint(x: 149.0, y: 43.4), control2: CGPoint(x: 150.2, y: 47.0))
        rightCartilageFill.addLine(to: CGPoint(x: 144.0, y: 48.6))
        rightCartilageFill.closeSubpath()
        headGroupLayer.addSublayer(makeShape(path: rightCartilageFill, fill: dogGoldColor))

        let rightCartilageLine = CGMutablePath()
        rightCartilageLine.move(to: CGPoint(x: 145.6, y: 42.7))
        rightCartilageLine.addQuadCurve(to: CGPoint(x: 148.2, y: 50.8), control: CGPoint(x: 150.0, y: 45.4))
        headGroupLayer.addSublayer(makeShape(path: rightCartilageLine, fill: nil, stroke: outlineColor, lineWidth: 1.1))

        let rightEarHairs: [(CGPoint, CGPoint, CGPoint)] = [
            (CGPoint(x: 148.0, y: 44.8), CGPoint(x: 152.2, y: 42.5), CGPoint(x: 156.4, y: 42.0)),
            (CGPoint(x: 149.2, y: 40.6), CGPoint(x: 153.2, y: 38.6), CGPoint(x: 157.0, y: 38.3)),
            (CGPoint(x: 150.6, y: 36.6), CGPoint(x: 154.2, y: 34.6), CGPoint(x: 157.4, y: 34.6)),
            (CGPoint(x: 147.0, y: 48.5), CGPoint(x: 151.2, y: 47.0), CGPoint(x: 155.0, y: 47.5))
        ]
        for (s, c, e) in rightEarHairs {
            let p = CGMutablePath()
            p.move(to: s)
            p.addQuadCurve(to: e, control: c)
            headGroupLayer.addSublayer(makeShape(path: p, fill: nil, stroke: dogEarHairColor, lineWidth: 0.9))
        }

        // Тёмик Head Silhouette
        let headPath = CGMutablePath()
        headPath.move(to: CGPoint(x: 118, y: 37))
        headPath.addCurve(to: CGPoint(x: 153, y: 62), control1: CGPoint(x: 137, y: 37), control2: CGPoint(x: 149, y: 46))
        headPath.addLine(to: CGPoint(x: 157.5, y: 70))
        headPath.addLine(to: CGPoint(x: 153, y: 74.5))
        headPath.addLine(to: CGPoint(x: 156, y: 80))
        headPath.addLine(to: CGPoint(x: 151.5, y: 84.5))
        headPath.addCurve(to: CGPoint(x: 118, y: 101.5), control1: CGPoint(x: 145.5, y: 96.5), control2: CGPoint(x: 134, y: 101.5))
        headPath.addCurve(to: CGPoint(x: 84.5, y: 84.5), control1: CGPoint(x: 102, y: 101.5), control2: CGPoint(x: 90.5, y: 96.5))
        headPath.addLine(to: CGPoint(x: 80, y: 80))
        headPath.addLine(to: CGPoint(x: 83, y: 74.5))
        headPath.addLine(to: CGPoint(x: 78.5, y: 70))
        headPath.addLine(to: CGPoint(x: 83, y: 62))
        headPath.addCurve(to: CGPoint(x: 118, y: 37), control1: CGPoint(x: 87, y: 46), control2: CGPoint(x: 99, y: 37))
        headPath.closeSubpath()

        headGroupLayer.addSublayer(makeShape(path: headPath, fill: dogGoldColor))

        let headMask = makeShape(path: headPath, fill: NSColor.black.cgColor)
        let headDetail = CALayer()
        headDetail.mask = headMask

        let foreheadGlow = CGMutablePath()
        foreheadGlow.addEllipse(in: CGRect(x: 96, y: 38, width: 44, height: 22))
        headDetail.addSublayer(makeShape(path: foreheadGlow, fill: dogGoldHighlightColor))

        // Cream facial mask sweeping up the nose bridge
        let facialMask = CGMutablePath()
        facialMask.move(to: CGPoint(x: 82, y: 76))
        facialMask.addCurve(to: CGPoint(x: 110, y: 70), control1: CGPoint(x: 88, y: 68), control2: CGPoint(x: 99, y: 67))
        facialMask.addCurve(to: CGPoint(x: 118, y: 53), control1: CGPoint(x: 113, y: 61), control2: CGPoint(x: 115, y: 53))
        facialMask.addCurve(to: CGPoint(x: 126, y: 70), control1: CGPoint(x: 121, y: 53), control2: CGPoint(x: 123, y: 61))
        facialMask.addCurve(to: CGPoint(x: 154, y: 76), control1: CGPoint(x: 137, y: 67), control2: CGPoint(x: 148, y: 68))
        facialMask.addLine(to: CGPoint(x: 154, y: 103))
        facialMask.addLine(to: CGPoint(x: 82, y: 103))
        facialMask.closeSubpath()
        headDetail.addSublayer(makeShape(path: facialMask, fill: dogCreamColor))

        // Two cream eyebrow blazes
        let leftBrowShape = makeShape(
            path: CGPath(ellipseIn: CGRect(x: -4.6, y: -2.5, width: 9.2, height: 5.0), transform: nil),
            fill: dogCreamColor
        )
        leftBrowShape.position = CGPoint(x: 103, y: 54.2)
        leftBrowShape.transform = CATransform3DMakeRotation(-14.0 * .pi / 180.0, 0, 0, 1)
        headDetail.addSublayer(leftBrowShape)

        let rightBrowShape = makeShape(
            path: CGPath(ellipseIn: CGRect(x: -4.6, y: -2.5, width: 9.2, height: 5.0), transform: nil),
            fill: dogCreamColor
        )
        rightBrowShape.position = CGPoint(x: 133, y: 54.2)
        rightBrowShape.transform = CATransform3DMakeRotation(14.0 * .pi / 180.0, 0, 0, 1)
        headDetail.addSublayer(rightBrowShape)

        // Subtle soft dark eye-rim shading
        let eyeRimColor = NSColor(calibratedRed: 0.463, green: 0.384, blue: 0.306, alpha: 0.32).cgColor
        headDetail.addSublayer(makeShape(
            path: CGPath(ellipseIn: CGRect(x: 94.8, y: 57.3, width: 16.4, height: 12.4), transform: nil),
            fill: eyeRimColor
        ))
        headDetail.addSublayer(makeShape(
            path: CGPath(ellipseIn: CGRect(x: 124.8, y: 57.3, width: 16.4, height: 12.4), transform: nil),
            fill: eyeRimColor
        ))

        headDetail.addSublayer(makeShape(
            path: CGPath(ellipseIn: CGRect(x: 85, y: 92, width: 66, height: 12), transform: nil),
            fill: NSColor(calibratedRed: 0.698, green: 0.467, blue: 0.231, alpha: 0.25).cgColor
        ))

        headGroupLayer.addSublayer(headDetail)
        headGroupLayer.addSublayer(makeShape(path: headPath, fill: nil, stroke: outlineColor, lineWidth: 1.9))

        // Bright Snout Cushion + tiny whisker dots
        headGroupLayer.addSublayer(makeShape(
            path: CGPath(ellipseIn: CGRect(x: 103.8, y: 70.0, width: 28.4, height: 20.4), transform: nil),
            fill: dogCreamBrightColor
        ))
        let dotColor = NSColor(calibratedRed: 0.51, green: 0.40, blue: 0.29, alpha: 0.45).cgColor
        for (dx, dy) in [(107.8, 78.2), (106.4, 80.5), (108.5, 81.8), (128.2, 78.2), (129.6, 80.5), (127.5, 81.8)] {
            headGroupLayer.addSublayer(makeShape(
                path: CGPath(ellipseIn: CGRect(x: dx - 0.7, y: dy - 0.7, width: 1.4, height: 1.4), transform: nil),
                fill: dotColor
            ))
        }

        // 3 Small Delicate Black Whiskers per side
        let dogWhiskerColor = NSColor(calibratedRed: 0.094, green: 0.075, blue: 0.067, alpha: 0.88).cgColor
        let dogWhiskers: [(CGPoint, CGPoint, CGPoint)] = [
            (CGPoint(x: 106.2, y: 78.0), CGPoint(x: 98.0, y: 76.5), CGPoint(x: 91.0, y: 78.8)),
            (CGPoint(x: 105.5, y: 80.1), CGPoint(x: 96.6, y: 79.8), CGPoint(x: 88.8, y: 83.0)),
            (CGPoint(x: 106.6, y: 82.2), CGPoint(x: 98.5, y: 83.2), CGPoint(x: 91.8, y: 87.0)),
            (CGPoint(x: 129.8, y: 78.0), CGPoint(x: 138.0, y: 76.5), CGPoint(x: 145.0, y: 78.8)),
            (CGPoint(x: 130.5, y: 80.1), CGPoint(x: 139.4, y: 79.8), CGPoint(x: 147.2, y: 83.0)),
            (CGPoint(x: 129.4, y: 82.2), CGPoint(x: 137.5, y: 83.2), CGPoint(x: 144.2, y: 87.0))
        ]
        for (s, c, e) in dogWhiskers {
            let p = CGMutablePath()
            p.move(to: s)
            p.addQuadCurve(to: e, control: c)
            headGroupLayer.addSublayer(makeShape(path: p, fill: nil, stroke: dogWhiskerColor, lineWidth: 0.9))
        }

        // Both Solid Black Eyes
        buildDogEyes()

        // 1.5x Larger Black Dog Nose
        let nosePath = CGMutablePath()
        nosePath.move(to: CGPoint(x: 110.5, y: 71.5))
        nosePath.addQuadCurve(to: CGPoint(x: 125.5, y: 71.5), control: CGPoint(x: 118, y: 68.8))
        nosePath.addQuadCurve(to: CGPoint(x: 118, y: 80.2), control: CGPoint(x: 127.0, y: 77.6))
        nosePath.addQuadCurve(to: CGPoint(x: 110.5, y: 71.5), control: CGPoint(x: 109.0, y: 77.6))
        nosePath.closeSubpath()
        headGroupLayer.addSublayer(makeShape(path: nosePath, fill: dogBlackColor, stroke: outlineColor, lineWidth: 1.05))

        headGroupLayer.addSublayer(makeShape(
            path: CGPath(ellipseIn: CGRect(x: 113.1, y: 71.25, width: 4.2, height: 2.3), transform: nil),
            fill: NSColor.white.withAlphaComponent(0.42).cgColor
        ))

        let philtrum = CGMutablePath()
        philtrum.move(to: CGPoint(x: 118, y: 80.2))
        philtrum.addLine(to: CGPoint(x: 118, y: 82.4))
        headGroupLayer.addSublayer(makeShape(path: philtrum, fill: nil, stroke: outlineColor, lineWidth: 1.4))

        // Dog Mouth States (Idle Panting, Active Keyboard Drum, Active Mouse Focused, Sleep Smile)
        buildDogMouthLayers()
    }

    private func buildDogEyes() {
        let eyeConfigs: [(CALayer, CAShapeLayer, CAShapeLayer, CGPoint)] = [
            (leftEyeGroupLayer, leftPupilLayer, leftEyeClosedLayer, CGPoint(x: 103, y: 63.5)),
            (rightEyeGroupLayer, rightPupilLayer, rightEyeClosedLayer, CGPoint(x: 133, y: 63.5))
        ]

        for (group, catchlight, closedLayer, center) in eyeConfigs {
            group.bounds = CGRect(x: 0, y: 0, width: 16, height: 16)
            group.anchorPoint = CGPoint(x: 0.5, y: 0.5)
            group.position = center

            let irisPath = CGPath(ellipseIn: CGRect(x: 8 - 5.3, y: 8 - 5.3, width: 10.6, height: 10.6), transform: nil)
            group.addSublayer(makeShape(path: irisPath, fill: dogBlackColor))

            catchlight.bounds = CGRect(x: 0, y: 0, width: 3.0, height: 3.0)
            catchlight.position = CGPoint(x: 6.4, y: 6.3)
            catchlight.path = CGPath(ellipseIn: CGRect(x: 0, y: 0, width: 3.0, height: 3.0), transform: nil)
            catchlight.fillColor = NSColor.white.cgColor
            group.addSublayer(catchlight)

            let miniCatch = CGPath(ellipseIn: CGRect(x: 9.05, y: 9.05, width: 1.3, height: 1.3), transform: nil)
            group.addSublayer(makeShape(path: miniCatch, fill: NSColor.white.withAlphaComponent(0.85).cgColor))

            headGroupLayer.addSublayer(group)

            let closedPath = CGMutablePath()
            closedPath.move(to: CGPoint(x: center.x - 5.5, y: 64))
            closedPath.addQuadCurve(to: CGPoint(x: center.x + 5.5, y: 64), control: CGPoint(x: center.x, y: 68.5))
            closedLayer.path = closedPath
            closedLayer.fillColor = nil
            closedLayer.strokeColor = outlineColor
            closedLayer.lineWidth = 1.9
            closedLayer.lineCap = .round
            closedLayer.isHidden = true
            headGroupLayer.addSublayer(closedLayer)
        }
    }

    private func buildDogMouthLayers() {
        // 1) Idle: Open panting mouth + sharp upper canine fangs + animated tongue
        dogIdleMouthLayer.bounds = CGRect(origin: .zero, size: Self.baseSize)
        dogIdleMouthLayer.anchorPoint = .zero
        dogIdleMouthLayer.position = .zero

        let mouthInterior = CGMutablePath()
        mouthInterior.move(to: CGPoint(x: 109.5, y: 82.2))
        mouthInterior.addQuadCurve(to: CGPoint(x: 126.5, y: 82.2), control: CGPoint(x: 118, y: 83.8))
        mouthInterior.addQuadCurve(to: CGPoint(x: 118, y: 92.6), control: CGPoint(x: 125, y: 92.6))
        mouthInterior.addQuadCurve(to: CGPoint(x: 109.5, y: 82.2), control: CGPoint(x: 111, y: 92.6))
        mouthInterior.closeSubpath()
        dogIdleMouthLayer.addSublayer(makeShape(path: mouthInterior, fill: dogMouthInteriorColor, stroke: outlineColor, lineWidth: 1.3))

        let teethPath = CGMutablePath()
        teethPath.move(to: CGPoint(x: 115.0, y: 83.0))
        teethPath.addQuadCurve(to: CGPoint(x: 121.0, y: 83.0), control: CGPoint(x: 118, y: 83.7))
        dogIdleMouthLayer.addSublayer(makeShape(path: teethPath, fill: nil, stroke: NSColor.white.cgColor, lineWidth: 1.05))

        let idleFangL = CGMutablePath()
        idleFangL.move(to: CGPoint(x: 111.5, y: 82.4))
        idleFangL.addLine(to: CGPoint(x: 113.1, y: 86.8))
        idleFangL.addLine(to: CGPoint(x: 114.7, y: 82.8))
        idleFangL.closeSubpath()
        dogIdleMouthLayer.addSublayer(makeShape(path: idleFangL, fill: NSColor.white.cgColor, stroke: outlineColor, lineWidth: 0.75))

        let idleFangR = CGMutablePath()
        idleFangR.move(to: CGPoint(x: 121.3, y: 82.8))
        idleFangR.addLine(to: CGPoint(x: 122.9, y: 86.8))
        idleFangR.addLine(to: CGPoint(x: 124.5, y: 82.4))
        idleFangR.closeSubpath()
        dogIdleMouthLayer.addSublayer(makeShape(path: idleFangR, fill: NSColor.white.cgColor, stroke: outlineColor, lineWidth: 0.75))

        dogTongueLayer.bounds = CGRect(x: 0, y: 0, width: 12, height: 14)
        dogTongueLayer.anchorPoint = CGPoint(x: 0.5, y: 0.0)
        dogTongueLayer.position = CGPoint(x: 118, y: 84.8)
        let tonguePath = CGMutablePath()
        tonguePath.move(to: CGPoint(x: 1.8, y: 0.0))
        tonguePath.addLine(to: CGPoint(x: 10.2, y: 0.0))
        tonguePath.addLine(to: CGPoint(x: 10.0, y: 7.6))
        tonguePath.addQuadCurve(to: CGPoint(x: 2.0, y: 7.6), control: CGPoint(x: 6.0, y: 12.4))
        tonguePath.closeSubpath()
        dogTongueLayer.addSublayer(makeShape(path: tonguePath, fill: dogTongueColor, stroke: outlineColor, lineWidth: 1.1))

        let tongueGroove = CGMutablePath()
        tongueGroove.move(to: CGPoint(x: 6.0, y: 1.4))
        tongueGroove.addLine(to: CGPoint(x: 6.0, y: 7.6))
        dogTongueLayer.addSublayer(makeShape(path: tongueGroove, fill: nil, stroke: dogTongueGrooveColor, lineWidth: 1.0))
        dogIdleMouthLayer.addSublayer(dogTongueLayer)

        headGroupLayer.addSublayer(dogIdleMouthLayer)

        // 2) Active Keyboard Drum: Wide open mouth + sharp pointed fangs + tongue sticking out sideways
        dogActiveMouthLayer.bounds = CGRect(origin: .zero, size: Self.baseSize)
        dogActiveMouthLayer.anchorPoint = .zero
        dogActiveMouthLayer.position = .zero

        let activeInterior = CGMutablePath()
        activeInterior.move(to: CGPoint(x: 107.5, y: 81.8))
        activeInterior.addQuadCurve(to: CGPoint(x: 128.5, y: 81.8), control: CGPoint(x: 118, y: 83.8))
        activeInterior.addQuadCurve(to: CGPoint(x: 118, y: 93.0), control: CGPoint(x: 127, y: 93.0))
        activeInterior.addQuadCurve(to: CGPoint(x: 107.5, y: 81.8), control: CGPoint(x: 109, y: 93.0))
        activeInterior.closeSubpath()
        dogActiveMouthLayer.addSublayer(makeShape(path: activeInterior, fill: dogMouthInteriorColor, stroke: outlineColor, lineWidth: 1.35))

        let activeTeeth = CGMutablePath()
        activeTeeth.move(to: CGPoint(x: 114.6, y: 82.8))
        activeTeeth.addQuadCurve(to: CGPoint(x: 121.4, y: 82.8), control: CGPoint(x: 118, y: 83.6))
        dogActiveMouthLayer.addSublayer(makeShape(path: activeTeeth, fill: nil, stroke: NSColor.white.cgColor, lineWidth: 1.1))

        let activeFangL = CGMutablePath()
        activeFangL.move(to: CGPoint(x: 110.5, y: 82.2))
        activeFangL.addLine(to: CGPoint(x: 112.4, y: 87.2))
        activeFangL.addLine(to: CGPoint(x: 114.3, y: 82.6))
        activeFangL.closeSubpath()
        dogActiveMouthLayer.addSublayer(makeShape(path: activeFangL, fill: NSColor.white.cgColor, stroke: outlineColor, lineWidth: 0.8))

        let activeFangR = CGMutablePath()
        activeFangR.move(to: CGPoint(x: 121.7, y: 82.6))
        activeFangR.addLine(to: CGPoint(x: 123.6, y: 87.2))
        activeFangR.addLine(to: CGPoint(x: 125.5, y: 82.2))
        activeFangR.closeSubpath()
        dogActiveMouthLayer.addSublayer(makeShape(path: activeFangR, fill: NSColor.white.cgColor, stroke: outlineColor, lineWidth: 0.8))

        let activeLowerFang = CGMutablePath()
        activeLowerFang.move(to: CGPoint(x: 112.4, y: 91.0))
        activeLowerFang.addLine(to: CGPoint(x: 113.6, y: 88.2))
        activeLowerFang.addLine(to: CGPoint(x: 114.8, y: 91.6))
        activeLowerFang.closeSubpath()
        dogActiveMouthLayer.addSublayer(makeShape(path: activeLowerFang, fill: NSColor.white.cgColor, stroke: outlineColor, lineWidth: 0.7))

        dogActiveTongueLayer.bounds = CGRect(origin: .zero, size: Self.baseSize)
        dogActiveTongueLayer.anchorPoint = .zero
        dogActiveTongueLayer.position = .zero
        let sidewaysTongue = CGMutablePath()
        sidewaysTongue.move(to: CGPoint(x: 117.5, y: 85.8))
        sidewaysTongue.addCurve(
            to: CGPoint(x: 132.2, y: 88.0),
            control1: CGPoint(x: 122.5, y: 85.0),
            control2: CGPoint(x: 128.8, y: 84.8)
        )
        sidewaysTongue.addCurve(
            to: CGPoint(x: 129.6, y: 95.4),
            control1: CGPoint(x: 134.8, y: 90.4),
            control2: CGPoint(x: 133.5, y: 94.8)
        )
        sidewaysTongue.addCurve(
            to: CGPoint(x: 117.8, y: 90.6),
            control1: CGPoint(x: 125.6, y: 96.0),
            control2: CGPoint(x: 121.2, y: 93.2)
        )
        sidewaysTongue.closeSubpath()
        dogActiveTongueLayer.addSublayer(makeShape(path: sidewaysTongue, fill: dogTongueColor, stroke: outlineColor, lineWidth: 1.15))

        let sidewaysGroove = CGMutablePath()
        sidewaysGroove.move(to: CGPoint(x: 120.2, y: 87.6))
        sidewaysGroove.addQuadCurve(to: CGPoint(x: 130.5, y: 91.8), control: CGPoint(x: 126.5, y: 88.3))
        dogActiveTongueLayer.addSublayer(makeShape(path: sidewaysGroove, fill: nil, stroke: dogTongueGrooveColor, lineWidth: 1.0))
        dogActiveMouthLayer.addSublayer(dogActiveTongueLayer)

        dogActiveMouthLayer.isHidden = true
        headGroupLayer.addSublayer(dogActiveMouthLayer)

        // 2b) Active Mouse Only: Cheerful happy puppy smile
        dogMouseMouthLayer.bounds = CGRect(origin: .zero, size: Self.baseSize)
        dogMouseMouthLayer.anchorPoint = .zero
        dogMouseMouthLayer.position = .zero
        let focusedSmile = CGMutablePath()
        focusedSmile.move(to: CGPoint(x: 110.8, y: 82.5))
        focusedSmile.addQuadCurve(to: CGPoint(x: 118, y: 82.5), control: CGPoint(x: 114.5, y: 86.8))
        focusedSmile.addQuadCurve(to: CGPoint(x: 125.2, y: 82.5), control: CGPoint(x: 121.5, y: 86.8))
        dogMouseMouthLayer.addSublayer(makeShape(path: focusedSmile, fill: nil, stroke: outlineColor, lineWidth: 1.45))

        dogMouseMouthLayer.isHidden = true
        headGroupLayer.addSublayer(dogMouseMouthLayer)

        // 3) Sleeping: Calm closed smile
        let sleepSmile = CGMutablePath()
        sleepSmile.move(to: CGPoint(x: 111.5, y: 82.6))
        sleepSmile.addQuadCurve(to: CGPoint(x: 118, y: 82.6), control: CGPoint(x: 115, y: 85.8))
        sleepSmile.addQuadCurve(to: CGPoint(x: 124.5, y: 82.6), control: CGPoint(x: 121, y: 85.8))
        dogSleepMouthLayer.path = sleepSmile
        dogSleepMouthLayer.fillColor = nil
        dogSleepMouthLayer.strokeColor = outlineColor
        dogSleepMouthLayer.lineWidth = 1.35
        dogSleepMouthLayer.lineCap = .round
        dogSleepMouthLayer.isHidden = true
        headGroupLayer.addSublayer(dogSleepMouthLayer)
    }

    private func buildSingleLeftEye() {
        let eyeCenter = CGPoint(x: 102.5, y: 66.5)
        leftEyeGroupLayer.bounds = CGRect(x: 0, y: 0, width: 22, height: 22)
        leftEyeGroupLayer.anchorPoint = CGPoint(x: 0.5, y: 0.5)
        leftEyeGroupLayer.position = eyeCenter

        let irisRect = CGRect(x: 3.6, y: 3.6, width: 14.8, height: 14.8)
        let irisPath = CGMutablePath()
        irisPath.addEllipse(in: irisRect)
        leftEyeGroupLayer.addSublayer(makeShape(path: irisPath, fill: irisOliveBase))

        let irisMask = makeShape(path: irisPath, fill: NSColor.black.cgColor)
        let irisShading = CALayer()
        irisShading.mask = irisMask

        let topShadow = CGMutablePath()
        topShadow.addRect(CGRect(x: 2, y: 2, width: 18, height: 5.8))
        irisShading.addSublayer(makeShape(path: topShadow, fill: irisOliveShadow))

        let glowPath = CGMutablePath()
        glowPath.addEllipse(in: CGRect(x: 6.0, y: 13.4, width: 10.0, height: 5.2))
        irisShading.addSublayer(makeShape(path: glowPath, fill: irisOliveHighlight))
        leftEyeGroupLayer.addSublayer(irisShading)

        leftPupilLayer.bounds = CGRect(x: 0, y: 0, width: 8, height: 11)
        leftPupilLayer.position = CGPoint(x: 11, y: 11.3)
        let pupilPath = CGMutablePath()
        pupilPath.addEllipse(in: CGRect(x: 1.6, y: 1.3, width: 4.8, height: 8.4))
        leftPupilLayer.path = pupilPath
        leftPupilLayer.fillColor = NSColor(calibratedRed: 0.06, green: 0.06, blue: 0.07, alpha: 1.0).cgColor
        leftEyeGroupLayer.addSublayer(leftPupilLayer)

        let mainCatch = CGMutablePath()
        mainCatch.addEllipse(in: CGRect(x: 6.2, y: 6.2, width: 3.3, height: 3.3))
        leftEyeGroupLayer.addSublayer(makeShape(path: mainCatch, fill: NSColor.white.cgColor))

        let miniCatch = CGMutablePath()
        miniCatch.addEllipse(in: CGRect(x: 13.2, y: 13.5, width: 1.6, height: 1.6))
        leftEyeGroupLayer.addSublayer(makeShape(path: miniCatch, fill: NSColor.white.withAlphaComponent(0.9).cgColor))

        leftEyeGroupLayer.addSublayer(makeShape(path: irisPath, fill: nil, stroke: outlineColor, lineWidth: 1.25))

        let eyelidPath = CGMutablePath()
        eyelidPath.move(to: CGPoint(x: 3.3, y: 8.3))
        eyelidPath.addQuadCurve(to: CGPoint(x: 18.7, y: 8.3), control: CGPoint(x: 11.0, y: 5.7))
        eyelidPath.addQuadCurve(to: CGPoint(x: 3.3, y: 8.3), control: CGPoint(x: 11.0, y: 1.0))
        eyelidPath.closeSubpath()
        leftEyeGroupLayer.addSublayer(makeShape(path: eyelidPath, fill: coatBaseColor))

        let lidEdge = CGMutablePath()
        lidEdge.move(to: CGPoint(x: 3.5, y: 8.2))
        lidEdge.addQuadCurve(to: CGPoint(x: 18.5, y: 8.2), control: CGPoint(x: 11.0, y: 5.7))
        leftEyeGroupLayer.addSublayer(makeShape(path: lidEdge, fill: nil, stroke: coatShadowColor, lineWidth: 1.15))

        headGroupLayer.addSublayer(leftEyeGroupLayer)

        let closedPath = CGMutablePath()
        closedPath.move(to: CGPoint(x: 95.5, y: 67))
        closedPath.addQuadCurve(to: CGPoint(x: 109.5, y: 67), control: CGPoint(x: 102.5, y: 71.5))
        leftEyeClosedLayer.path = closedPath
        leftEyeClosedLayer.fillColor = nil
        leftEyeClosedLayer.strokeColor = outlineColor
        leftEyeClosedLayer.lineWidth = 1.9
        leftEyeClosedLayer.lineCap = .round
        leftEyeClosedLayer.isHidden = true
        headGroupLayer.addSublayer(leftEyeClosedLayer)
    }

    private func buildRemovedRightEyeSoftShadow() {
        let spotLayer = CAGradientLayer()
        spotLayer.type = .radial
        spotLayer.bounds = CGRect(x: 0, y: 0, width: 19, height: 13.6)
        spotLayer.position = CGPoint(x: 133.5, y: 67)
        spotLayer.startPoint = CGPoint(x: 0.5, y: 0.5)
        spotLayer.endPoint = CGPoint(x: 1.0, y: 1.0)
        spotLayer.colors = [
            NSColor(calibratedRed: 0.125, green: 0.086, blue: 0.063, alpha: 0.94).cgColor,
            NSColor(calibratedRed: 0.200, green: 0.137, blue: 0.098, alpha: 0.74).cgColor,
            NSColor(calibratedRed: 0.322, green: 0.239, blue: 0.184, alpha: 0.36).cgColor,
            NSColor(calibratedRed: 0.450, green: 0.370, blue: 0.300, alpha: 0.0).cgColor
        ]
        spotLayer.locations = [0.0, 0.32, 0.66, 1.0]

        let ovalMask = CAShapeLayer()
        let ovalPath = CGMutablePath()
        ovalPath.addEllipse(in: spotLayer.bounds)
        ovalMask.path = ovalPath
        ovalMask.fillColor = NSColor.black.cgColor
        spotLayer.mask = ovalMask

        headGroupLayer.addSublayer(spotLayer)
    }

    // Symmetrical 3D perspective helper for angled keyboard
    private func add3DKeycap(
        to basePaths: CGMutablePath,
        topPaths: CGMutablePath,
        rect: CGRect
    ) {
        // Raised 3D keycap skirt (bottom/side depth)
        let skirt = CGRect(x: rect.minX - 0.3, y: rect.minY + 1.8, width: rect.width + 0.6, height: rect.height)
        basePaths.addRoundedRect(in: skirt, cornerWidth: 1.5, cornerHeight: 1.5)
        // Bright beveled top face
        topPaths.addRoundedRect(in: rect, cornerWidth: 1.3, cornerHeight: 1.3)
    }

    private func buildDeskLayer() {
        deskLayer.bounds = CGRect(origin: .zero, size: Self.baseSize)
        deskLayer.anchorPoint = CGPoint(x: deskPivot.x / Self.baseSize.width, y: deskPivot.y / Self.baseSize.height)
        deskLayer.position = deskPivot

        keyboardGroupLayer.bounds = CGRect(origin: .zero, size: Self.baseSize)
        keyboardGroupLayer.anchorPoint = CGPoint(x: 90.0 / Self.baseSize.width, y: 163.0 / Self.baseSize.height)
        keyboardGroupLayer.position = CGPoint(x: 90, y: 163)

        // Standalone 3D Tilted Black Keyboard (No outer rectangular desk border or trackpad!)
        let kbExtrusion = CGMutablePath()
        kbExtrusion.move(to: CGPoint(x: 27, y: 142))
        kbExtrusion.addLine(to: CGPoint(x: 153, y: 142))
        kbExtrusion.addQuadCurve(to: CGPoint(x: 162, y: 181), control: CGPoint(x: 158, y: 159))
        kbExtrusion.addQuadCurve(to: CGPoint(x: 154, y: 189), control: CGPoint(x: 163, y: 189))
        kbExtrusion.addLine(to: CGPoint(x: 26, y: 189))
        kbExtrusion.addQuadCurve(to: CGPoint(x: 18, y: 181), control: CGPoint(x: 17, y: 189))
        kbExtrusion.addQuadCurve(to: CGPoint(x: 27, y: 142), control: CGPoint(x: 22, y: 159))
        kbExtrusion.closeSubpath()

        let kbDeck = CGMutablePath()
        kbDeck.move(to: CGPoint(x: 29, y: 138))
        kbDeck.addLine(to: CGPoint(x: 151, y: 138))
        kbDeck.addQuadCurve(to: CGPoint(x: 161, y: 177), control: CGPoint(x: 157, y: 156))
        kbDeck.addQuadCurve(to: CGPoint(x: 155, y: 182), control: CGPoint(x: 161, y: 182))
        kbDeck.addLine(to: CGPoint(x: 25, y: 182))
        kbDeck.addQuadCurve(to: CGPoint(x: 19, y: 177), control: CGPoint(x: 19, y: 182))
        kbDeck.addQuadCurve(to: CGPoint(x: 29, y: 138), control: CGPoint(x: 23, y: 156))
        kbDeck.closeSubpath()

        keyboardGroupLayer.addSublayer(makeShape(
            path: kbExtrusion,
            fill: NSColor(calibratedRed: 0.085, green: 0.095, blue: 0.118, alpha: 1.0).cgColor,
            stroke: outlineColor,
            lineWidth: 1.7
        ))
        keyboardGroupLayer.addSublayer(makeShape(
            path: kbDeck,
            fill: NSColor(calibratedRed: 0.168, green: 0.184, blue: 0.220, alpha: 1.0).cgColor,
            stroke: NSColor(calibratedRed: 0.11, green: 0.10, blue: 0.09, alpha: 1.0).cgColor,
            lineWidth: 1.4
        ))

        let topRim = CGMutablePath()
        topRim.move(to: CGPoint(x: 31, y: 139.2))
        topRim.addLine(to: CGPoint(x: 149, y: 139.2))
        keyboardGroupLayer.addSublayer(makeShape(
            path: topRim,
            fill: nil,
            stroke: NSColor.white.withAlphaComponent(0.08).cgColor,
            lineWidth: 1.0
        ))

        // Symmetrical 4-Row 3D Volume Keycaps (Spacebar on TOP row closest to cat!)
        let keySkirtPaths = CGMutablePath()
        let keyTopPaths = CGMutablePath()

        let rowDefs: [(y: CGFloat, h: CGFloat, inset: CGFloat, weights: [CGFloat])] = [
            (141.5, 6.5, 34.0, [1.15, 1.15, 1.35, 5.2, 1.35, 1.15, 1.15]),
            (150.0, 6.5, 31.2, [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5]),
            (158.5, 6.5, 28.4, [1.35, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.35]),
            (167.0, 6.8, 25.6, [1.2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.2])
        ]

        let kbCenterX: CGFloat = 90.0
        for row in rowDefs {
            let rowLeft = row.inset
            let rowRight = kbCenterX * 2.0 - row.inset
            let gap: CGFloat = 1.6
            let totalGaps = CGFloat(row.weights.count - 1) * gap
            let availWidth = (rowRight - rowLeft) - totalGaps
            let weightSum = row.weights.reduce(0, +)

            var curX = rowLeft
            for w in row.weights {
                let keyW = availWidth * (w / weightSum)
                add3DKeycap(
                    to: keySkirtPaths,
                    topPaths: keyTopPaths,
                    rect: CGRect(x: curX, y: row.y, width: keyW, height: row.h)
                )
                curX += keyW + gap
            }
        }

        keyboardGroupLayer.addSublayer(makeShape(path: keySkirtPaths, fill: NSColor(calibratedRed: 0.72, green: 0.74, blue: 0.78, alpha: 1.0).cgColor))
        keyboardGroupLayer.addSublayer(makeShape(path: keyTopPaths, fill: NSColor(calibratedRed: 0.96, green: 0.97, blue: 0.98, alpha: 1.0).cgColor))

        keyHighlightLayer.fillColor = irisOliveBase.copy(alpha: 0.6)
        keyHighlightLayer.opacity = 0
        keyboardGroupLayer.addSublayer(keyHighlightLayer)
        deskLayer.addSublayer(keyboardGroupLayer)

        // Compact 3D Wireless Computer Mouse (1.5x smaller)
        mouseLayer.bounds = CGRect(x: -14, y: -18, width: 28, height: 36)
        mouseLayer.anchorPoint = CGPoint(x: 0.5, y: 0.5)
        mouseLayer.position = mouseBasePosition
        mouseLayer.transform = CATransform3DMakeRotation(-8.0 * .pi / 180.0, 0, 0, 1)

        let shadowPath = CGMutablePath()
        shadowPath.addEllipse(in: CGRect(x: -10.2, y: -10.3, width: 20.4, height: 27.0))
        mouseLayer.addSublayer(makeShape(path: shadowPath, fill: NSColor.black.withAlphaComponent(0.22).cgColor))

        let mouseSkirtPath = CGMutablePath()
        mouseSkirtPath.addEllipse(in: CGRect(x: -9.7, y: -10.8, width: 19.4, height: 26.0))
        mouseLayer.addSublayer(makeShape(
            path: mouseSkirtPath,
            fill: NSColor(calibratedRed: 0.68, green: 0.71, blue: 0.75, alpha: 1.0).cgColor,
            stroke: outlineColor,
            lineWidth: 1.4
        ))

        let mouseShellPath = CGMutablePath()
        mouseShellPath.addEllipse(in: CGRect(x: -9.7, y: -13.0, width: 19.4, height: 26.0))
        mouseLayer.addSublayer(makeShape(
            path: mouseShellPath,
            fill: NSColor(calibratedRed: 0.96, green: 0.95, blue: 0.93, alpha: 1.0).cgColor
        ))

        let mouseClipMask = makeShape(path: mouseShellPath, fill: NSColor.black.cgColor)
        let mouseDetailContainer = CALayer()
        mouseDetailContainer.mask = mouseClipMask

        let palmHighlight = CGMutablePath()
        palmHighlight.addEllipse(in: CGRect(x: -6.3, y: -9.7, width: 12.6, height: 10.0))
        mouseDetailContainer.addSublayer(makeShape(path: palmHighlight, fill: NSColor.white.withAlphaComponent(0.65).cgColor))

        let leftBtnRect = CGMutablePath()
        leftBtnRect.addRect(CGRect(x: -10, y: 0.8, width: 10, height: 14))
        mouseLeftHighlightLayer.path = leftBtnRect
        mouseLeftHighlightLayer.fillColor = irisOliveHighlight.copy(alpha: 0.55)
        mouseLeftHighlightLayer.opacity = 0
        mouseDetailContainer.addSublayer(mouseLeftHighlightLayer)

        let rightBtnRect = CGMutablePath()
        rightBtnRect.addRect(CGRect(x: 0, y: 0.8, width: 10, height: 14))
        mouseRightHighlightLayer.path = rightBtnRect
        mouseRightHighlightLayer.fillColor = irisOliveHighlight.copy(alpha: 0.55)
        mouseRightHighlightLayer.opacity = 0
        mouseDetailContainer.addSublayer(mouseRightHighlightLayer)

        mouseLayer.addSublayer(mouseDetailContainer)
        mouseLayer.addSublayer(makeShape(path: mouseShellPath, fill: nil, stroke: outlineColor, lineWidth: 1.4))

        // 2-Button split seam
        let seamPath = CGMutablePath()
        seamPath.move(to: CGPoint(x: -9.2, y: 0.8))
        seamPath.addQuadCurve(to: CGPoint(x: 9.2, y: 0.8), control: CGPoint(x: 0, y: 2.0))
        seamPath.move(to: CGPoint(x: 0, y: 1.4))
        seamPath.addLine(to: CGPoint(x: 0, y: 12.8))
        mouseLayer.addSublayer(makeShape(path: seamPath, fill: nil, stroke: outlineColor, lineWidth: 1.0))

        // Scroll Wheel
        let wheelPath = CGMutablePath()
        wheelPath.addRoundedRect(in: CGRect(x: -1.6, y: 3.2, width: 3.2, height: 5.5), cornerWidth: 1.6, cornerHeight: 1.6)
        mouseWheelLayer.path = wheelPath
        mouseWheelLayer.fillColor = NSColor(calibratedRed: 0.20, green: 0.22, blue: 0.25, alpha: 1.0).cgColor
        mouseWheelLayer.strokeColor = outlineColor
        mouseWheelLayer.lineWidth = 0.9
        mouseLayer.addSublayer(mouseWheelLayer)

        let wheelNotches = CGMutablePath()
        for ry in [4.8, 6.0, 7.2] {
            wheelNotches.move(to: CGPoint(x: -0.7, y: ry))
            wheelNotches.addLine(to: CGPoint(x: 0.7, y: ry))
        }
        mouseLayer.addSublayer(makeShape(
            path: wheelNotches,
            fill: nil,
            stroke: NSColor.white.withAlphaComponent(0.4).cgColor,
            lineWidth: 0.7
        ))

        deskLayer.addSublayer(mouseLayer)
        sceneLayer.addSublayer(deskLayer)
    }

    private func buildArmsLayer() {
        let isDog = (character == .temik)
        let shoulderLeft = CGPoint(x: isDog ? 94 : 95, y: 112)
        let shoulderRight = CGPoint(x: isDog ? 142 : 141, y: 112)
        let coat = isDog ? dogGoldColor : coatBaseColor
        let cream = isDog ? dogCreamColor : creamFurColor
        let mittenSize = isDog ? CGSize(width: 17, height: 16) : CGSize(width: 15, height: 13)

        leftArmLayer = ArticulatedArmLayer(
            size: Self.baseSize,
            shoulderAnchor: shoulderLeft,
            isLeftArm: true,
            isDog: isDog,
            coatColor: coat,
            creamColor: cream,
            stripeColor: stripeColor,
            outlineColor: outlineColor,
            hasTabbyStripes: !isDog,
            mittenSize: mittenSize
        )
        rightArmLayer = ArticulatedArmLayer(
            size: Self.baseSize,
            shoulderAnchor: shoulderRight,
            isLeftArm: false,
            isDog: isDog,
            coatColor: coat,
            creamColor: cream,
            stripeColor: stripeColor,
            outlineColor: outlineColor,
            hasTabbyStripes: !isDog,
            mittenSize: mittenSize
        )

        leftArmLayer.update(pawTip: leftPawCurrent)
        rightArmLayer.update(pawTip: rightPawCurrent)

        armsContainerLayer.addSublayer(leftArmLayer.containerLayer)
        armsContainerLayer.addSublayer(rightArmLayer.containerLayer)
    }

    private func makeBoneLayer(scale: CGFloat, angleDeg: CGFloat) -> CALayer {
        let boneWrapper = CALayer()
        boneWrapper.bounds = CGRect(x: 0, y: 0, width: 22, height: 10)
        boneWrapper.anchorPoint = CGPoint(x: 0.5, y: 0.5)

        let p = CGMutablePath()
        p.move(to: CGPoint(x: 5, y: 2.8))
        p.addCurve(to: CGPoint(x: 1.2, y: 4.2), control1: CGPoint(x: 3.5, y: 1.4), control2: CGPoint(x: 1.2, y: 2.2))
        p.addCurve(to: CGPoint(x: 2.2, y: 5.0), control1: CGPoint(x: 1.2, y: 5.3), control2: CGPoint(x: 2.0, y: 5.8))
        p.addCurve(to: CGPoint(x: 1.2, y: 5.8), control1: CGPoint(x: 2.0, y: 4.2), control2: CGPoint(x: 1.2, y: 4.7))
        p.addCurve(to: CGPoint(x: 5, y: 7.2), control1: CGPoint(x: 1.2, y: 7.8), control2: CGPoint(x: 3.5, y: 8.6))
        p.addLine(to: CGPoint(x: 17, y: 7.2))
        p.addCurve(to: CGPoint(x: 20.8, y: 5.8), control1: CGPoint(x: 18.5, y: 8.6), control2: CGPoint(x: 20.8, y: 7.8))
        p.addCurve(to: CGPoint(x: 19.8, y: 5.0), control1: CGPoint(x: 20.8, y: 4.7), control2: CGPoint(x: 20.0, y: 4.2))
        p.addCurve(to: CGPoint(x: 20.8, y: 4.2), control1: CGPoint(x: 20.0, y: 5.8), control2: CGPoint(x: 20.8, y: 5.3))
        p.addCurve(to: CGPoint(x: 17, y: 2.8), control1: CGPoint(x: 20.8, y: 2.2), control2: CGPoint(x: 18.5, y: 1.4))
        p.closeSubpath()

        let boneFill = NSColor(calibratedRed: 0.969, green: 0.945, blue: 0.890, alpha: 1.0).cgColor
        boneWrapper.addSublayer(makeShape(path: p, fill: boneFill, stroke: outlineColor, lineWidth: 1.15))

        var t = CATransform3DMakeRotation(angleDeg * .pi / 180.0, 0, 0, 1)
        t = CATransform3DScale(t, scale, scale, 1.0)
        boneWrapper.transform = t
        return boneWrapper
    }

    private func makeSteakLayer(scale: CGFloat, angleDeg: CGFloat) -> CALayer {
        let steakWrapper = CALayer()
        steakWrapper.bounds = CGRect(x: 0, y: 0, width: 20, height: 14)
        steakWrapper.anchorPoint = CGPoint(x: 0.5, y: 0.5)

        // Outer fat rim
        let outerPath = CGMutablePath()
        outerPath.move(to: CGPoint(x: 3.0, y: 3.5))
        outerPath.addCurve(to: CGPoint(x: 17.5, y: 5.5), control1: CGPoint(x: 7.0, y: 0.5), control2: CGPoint(x: 15.5, y: 1.0))
        outerPath.addCurve(to: CGPoint(x: 11.0, y: 12.6), control1: CGPoint(x: 19.2, y: 9.5), control2: CGPoint(x: 16.2, y: 13.0))
        outerPath.addCurve(to: CGPoint(x: 3.0, y: 3.5), control1: CGPoint(x: 6.5, y: 12.2), control2: CGPoint(x: 1.0, y: 9.0))
        outerPath.closeSubpath()

        let fatRimColor = NSColor(calibratedRed: 0.969, green: 0.910, blue: 0.816, alpha: 1.0).cgColor
        steakWrapper.addSublayer(makeShape(path: outerPath, fill: fatRimColor, stroke: outlineColor, lineWidth: 1.2))

        // Red meat interior
        let meatPath = CGMutablePath()
        meatPath.move(to: CGPoint(x: 4.8, y: 4.6))
        meatPath.addCurve(to: CGPoint(x: 15.8, y: 6.0), control1: CGPoint(x: 7.8, y: 2.4), control2: CGPoint(x: 14.2, y: 2.8))
        meatPath.addCurve(to: CGPoint(x: 10.8, y: 11.0), control1: CGPoint(x: 17.0, y: 8.8), control2: CGPoint(x: 14.6, y: 11.2))
        meatPath.addCurve(to: CGPoint(x: 4.8, y: 4.6), control1: CGPoint(x: 7.4, y: 10.7), control2: CGPoint(x: 3.4, y: 8.4))
        meatPath.closeSubpath()

        let meatColor = NSColor(calibratedRed: 0.784, green: 0.294, blue: 0.271, alpha: 1.0).cgColor
        steakWrapper.addSublayer(makeShape(path: meatPath, fill: meatColor))

        // Marrow bone circle
        let marrowPath = CGPath(ellipseIn: CGRect(x: 6.3, y: 4.9, width: 3.4, height: 3.4), transform: nil)
        let marrowColor = NSColor(calibratedRed: 1.0, green: 0.992, blue: 0.973, alpha: 1.0).cgColor
        steakWrapper.addSublayer(makeShape(path: marrowPath, fill: marrowColor, stroke: outlineColor, lineWidth: 0.7))

        // Marbling highlight
        let marblePath = CGMutablePath()
        marblePath.move(to: CGPoint(x: 11.2, y: 5.8))
        marblePath.addLine(to: CGPoint(x: 14.2, y: 8.2))
        steakWrapper.addSublayer(makeShape(path: marblePath, fill: nil, stroke: NSColor(calibratedRed: 1.0, green: 0.96, blue: 0.92, alpha: 0.65).cgColor, lineWidth: 0.9))

        var t = CATransform3DMakeRotation(angleDeg * .pi / 180.0, 0, 0, 1)
        t = CATransform3DScale(t, scale, scale, 1.0)
        steakWrapper.transform = t
        return steakWrapper
    }

    private func buildSleepZLayer() {
        sleepZLayer.isHidden = (activityState != .sleeping)

        if character == .temik {
            sleepZLayer.bounds = CGRect(x: 0, y: 0, width: 64, height: 64)
            sleepZLayer.position = CGPoint(x: 184, y: 34)

            let treatItems: [(layer: CALayer, pos: CGPoint, delay: Double)] = [
                (makeBoneLayer(scale: 1.0, angleDeg: -20), CGPoint(x: 17, y: 47), 0.0),
                (makeSteakLayer(scale: 1.0, angleDeg: 12), CGPoint(x: 37, y: 32), 0.68),
                (makeBoneLayer(scale: 0.9, angleDeg: 18), CGPoint(x: 22, y: 15), 1.36),
                (makeSteakLayer(scale: 0.85, angleDeg: -14), CGPoint(x: 46, y: 10), 2.02)
            ]

            for (contentLayer, origin, delay) in treatItems {
                let floatWrapper = CALayer()
                floatWrapper.bounds = contentLayer.bounds
                floatWrapper.position = origin
                contentLayer.position = CGPoint(x: contentLayer.bounds.width * 0.5, y: contentLayer.bounds.height * 0.5)
                floatWrapper.addSublayer(contentLayer)

                let floatAnim = CAKeyframeAnimation(keyPath: "transform.translation.y")
                floatAnim.values = [0, -8, -14]
                floatAnim.keyTimes = [0, 0.5, 1.0]
                floatAnim.duration = 2.7
                floatAnim.beginTime = CACurrentMediaTime() + delay
                floatAnim.repeatCount = .infinity
                floatWrapper.add(floatAnim, forKey: "treatFloat")

                let fadeAnim = CAKeyframeAnimation(keyPath: "opacity")
                fadeAnim.values = [0.0, 0.95, 0.0]
                fadeAnim.keyTimes = [0, 0.35, 1.0]
                fadeAnim.duration = 2.7
                fadeAnim.beginTime = CACurrentMediaTime() + delay
                fadeAnim.repeatCount = .infinity
                floatWrapper.add(fadeAnim, forKey: "treatFade")

                sleepZLayer.addSublayer(floatWrapper)
            }
            return
        }

        sleepZLayer.bounds = CGRect(x: 0, y: 0, width: 50, height: 60)
        sleepZLayer.position = CGPoint(x: 179, y: 36)

        let sizes: [(CGPoint, CGFloat)] = [
            (CGPoint(x: 10, y: 40), 9),
            (CGPoint(x: 24, y: 24), 12),
            (CGPoint(x: 38, y: 8), 15)
        ]

        for (index, (origin, s)) in sizes.enumerated() {
            let zp = CGMutablePath()
            zp.move(to: CGPoint(x: 0, y: 0))
            zp.addLine(to: CGPoint(x: s, y: 0))
            zp.addLine(to: CGPoint(x: 0, y: s * 1.15))
            zp.addLine(to: CGPoint(x: s, y: s * 1.15))

            let zShape = makeShape(path: zp, fill: nil, stroke: NSColor.white.withAlphaComponent(0.92).cgColor, lineWidth: 2.2)
            zShape.bounds = CGRect(x: 0, y: 0, width: s, height: s * 1.15)
            zShape.position = origin

            let shadow = makeShape(path: zp, fill: nil, stroke: outlineColor, lineWidth: 4.0)
            shadow.bounds = zShape.bounds
            shadow.position = origin
            shadow.opacity = 0.6

            let zWrapper = CALayer()
            zWrapper.bounds = zShape.bounds
            zWrapper.position = origin
            zShape.position = CGPoint(x: s * 0.5, y: s * 0.575)
            shadow.position = zShape.position
            zWrapper.addSublayer(shadow)
            zWrapper.addSublayer(zShape)

            let floatAnim = CAKeyframeAnimation(keyPath: "transform.translation.y")
            floatAnim.values = [0, -8, -14]
            floatAnim.keyTimes = [0, 0.5, 1.0]
            floatAnim.duration = 2.6
            floatAnim.beginTime = CACurrentMediaTime() + Double(index) * 0.55
            floatAnim.repeatCount = .infinity
            zWrapper.add(floatAnim, forKey: "zFloat")

            let fadeAnim = CAKeyframeAnimation(keyPath: "opacity")
            fadeAnim.values = [0.0, 0.95, 0.0]
            fadeAnim.keyTimes = [0, 0.35, 1.0]
            fadeAnim.duration = 2.6
            fadeAnim.beginTime = CACurrentMediaTime() + Double(index) * 0.55
            fadeAnim.repeatCount = .infinity
            zWrapper.add(fadeAnim, forKey: "zFade")

            sleepZLayer.addSublayer(zWrapper)
        }
    }

    // MARK: - On-Demand Arm Physics Loop

    private func ensureArmPhysicsRunning() {
        guard armPhysicsTimer == nil else { return }
        armPhysicsTimer = Timer.scheduledTimer(withTimeInterval: 1.0 / 60.0, repeats: true) { [weak self] _ in
            self?.stepArmPhysics()
        }
    }

    private func stepArmPhysics() {
        let factor: CGFloat = (character == .temik) ? 0.56 : 0.42
        let dlx = leftPawTarget.x - leftPawCurrent.x
        let dly = leftPawTarget.y - leftPawCurrent.y
        let drx = rightPawTarget.x - rightPawCurrent.x
        let dry = rightPawTarget.y - rightPawCurrent.y
        let dmx = mouseTargetPosition.x - mouseCurrentPosition.x
        let dmy = mouseTargetPosition.y - mouseCurrentPosition.y

        let leftDone = abs(dlx) < 0.25 && abs(dly) < 0.25
        let rightDone = abs(drx) < 0.25 && abs(dry) < 0.25
        let mouseDone = abs(dmx) < 0.2 && abs(dmy) < 0.2

        CATransaction.begin()
        CATransaction.setDisableActions(true)
        if !leftDone {
            leftPawCurrent.x += dlx * factor
            leftPawCurrent.y += dly * factor
        } else {
            leftPawCurrent = leftPawTarget
        }
        leftArmLayer.update(pawTip: leftPawCurrent)

        if !rightDone {
            rightPawCurrent.x += drx * factor
            rightPawCurrent.y += dry * factor
        } else {
            rightPawCurrent = rightPawTarget
        }
        rightArmLayer.update(pawTip: rightPawCurrent)

        if !mouseDone {
            mouseCurrentPosition.x += dmx * factor
            mouseCurrentPosition.y += dmy * factor
        } else {
            mouseCurrentPosition = mouseTargetPosition
        }
        mouseLayer.position = mouseCurrentPosition
        CATransaction.commit()

        if leftDone && rightDone && mouseDone {
            armPhysicsTimer?.invalidate()
            armPhysicsTimer = nil
        }
    }

    // MARK: - Input Reaction & Animation State Machine

    func handleGlobalInput(_ event: GlobalInputEvent) {
        wakeIfNeeded()
        resetInactivityTimers()

        switch event {
        case .keyDown(let isLeftHand, let columnFactor, let rowFactor, let isSpace):
            animateKeyboardTap(isLeftHand: isLeftHand, columnFactor: columnFactor, rowFactor: rowFactor, isSpace: isSpace)
        case .mouseMoved(let nx, let ny):
            animateMouseMove(normalizedX: nx, normalizedY: ny)
        case .mouseClick(let isRightButton, let nx, let ny):
            animateMouseClick(isRightButton: isRightButton, normalizedX: nx, normalizedY: ny)
        case .scroll(let deltaY):
            animateMouseScroll(deltaY: deltaY)
        }
    }

    private func updateDogActiveExpression() {
        guard character == .temik, activityState == .active else { return }
        let isKeyboard = (activeInputMode == .keyboard)
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        dogIdleMouthLayer.isHidden = true
        dogSleepMouthLayer.isHidden = true
        dogActiveMouthLayer.isHidden = !isKeyboard
        dogMouseMouthLayer.isHidden = isKeyboard
        CATransaction.commit()
    }

    private func wakeIfNeeded() {
        guard activityState != .active else { return }
        activityState = .active
        onStateChanged?(.active)

        blinkTimer?.invalidate()
        blinkTimer = nil

        CATransaction.begin()
        CATransaction.setAnimationDuration(0.16)
        headGroupLayer.removeAnimation(forKey: "idleBreath")
        bodyLayer.removeAnimation(forKey: "idleBodyBreath")
        tailLayer.removeAnimation(forKey: "idleTailSway")
        dogTongueLayer.removeAnimation(forKey: "dogPant")
        headGroupLayer.transform = CATransform3DIdentity
        bodyLayer.transform = CATransform3DIdentity
        leftEyeGroupLayer.isHidden = false
        leftEyeClosedLayer.isHidden = true
        if character == .temik {
            rightEyeGroupLayer.isHidden = false
            rightEyeClosedLayer.isHidden = true
            let isKeyboard = (activeInputMode == .keyboard)
            dogIdleMouthLayer.isHidden = true
            dogActiveMouthLayer.isHidden = !isKeyboard
            dogMouseMouthLayer.isHidden = isKeyboard
            dogSleepMouthLayer.isHidden = true
        }
        sleepZLayer.isHidden = true
        CATransaction.commit()
    }

    private func resetInactivityTimers() {
        idleTimer?.invalidate()
        sleepTimer?.invalidate()

        idleTimer = Timer.scheduledTimer(withTimeInterval: 4.0, repeats: false) { [weak self] _ in
            self?.transitionToIdle(animate: true)
        }
        sleepTimer = Timer.scheduledTimer(withTimeInterval: 60.0, repeats: false) { [weak self] _ in
            self?.transitionToSleeping()
        }
    }

    private func transitionToIdle(animate: Bool, force: Bool = false) {
        if !force {
            guard activityState != .sleeping else { return }
        }
        activityState = .idle
        onStateChanged?(.idle)
        isRightPawOnMouse = false

        leftPawTarget = leftPawRestPosition
        rightPawTarget = rightPawRestPosition
        mouseTargetPosition = mouseBasePosition
        if animate {
            ensureArmPhysicsRunning()
        } else {
            leftPawCurrent = leftPawRestPosition
            rightPawCurrent = rightPawRestPosition
            mouseCurrentPosition = mouseBasePosition
            CATransaction.begin()
            CATransaction.setDisableActions(true)
            leftArmLayer.update(pawTip: leftPawCurrent)
            rightArmLayer.update(pawTip: rightPawCurrent)
            mouseLayer.position = mouseCurrentPosition
            CATransaction.commit()
        }

        CATransaction.begin()
        CATransaction.setAnimationDuration(animate ? 0.25 : 0.0)
        if character == .temik {
            leftPupilLayer.position = CGPoint(x: 6.4, y: 6.3)
            rightPupilLayer.position = CGPoint(x: 6.4, y: 6.3)
            rightEyeGroupLayer.isHidden = false
            rightEyeClosedLayer.isHidden = true
            dogIdleMouthLayer.isHidden = false
            dogActiveMouthLayer.isHidden = true
            dogMouseMouthLayer.isHidden = true
            dogSleepMouthLayer.isHidden = true
        } else {
            leftPupilLayer.position = CGPoint(x: 11, y: 11.3)
        }
        leftEyeGroupLayer.isHidden = false
        leftEyeClosedLayer.isHidden = true
        sleepZLayer.isHidden = true
        CATransaction.commit()

        startIdleAnimations()
        scheduleNextBlink()
    }

    private func transitionToSleeping() {
        activityState = .sleeping
        onStateChanged?(.sleeping)
        isRightPawOnMouse = false
        blinkTimer?.invalidate()
        blinkTimer = nil

        headGroupLayer.removeAnimation(forKey: "idleBreath")
        bodyLayer.removeAnimation(forKey: "idleBodyBreath")
        tailLayer.removeAnimation(forKey: "idleTailSway")
        dogTongueLayer.removeAnimation(forKey: "dogPant")

        leftPawTarget = CGPoint(x: 106, y: 134)
        rightPawTarget = CGPoint(x: 130, y: 134)
        mouseTargetPosition = mouseBasePosition
        ensureArmPhysicsRunning()

        CATransaction.begin()
        CATransaction.setAnimationDuration(0.55)
        CATransaction.setAnimationTimingFunction(CAMediaTimingFunction(name: .easeInEaseOut))

        var headTransform = CATransform3DMakeTranslation(0, 6, 0)
        headTransform = CATransform3DRotate(headTransform, -0.04, 0, 0, 1)
        headGroupLayer.transform = headTransform
        bodyLayer.transform = CATransform3DMakeScale(1.02, 0.94, 1.0)

        leftEyeGroupLayer.isHidden = true
        leftEyeClosedLayer.isHidden = false
        if character == .temik {
            rightEyeGroupLayer.isHidden = true
            rightEyeClosedLayer.isHidden = false
            dogIdleMouthLayer.isHidden = true
            dogActiveMouthLayer.isHidden = true
            dogMouseMouthLayer.isHidden = true
            dogSleepMouthLayer.isHidden = false
        }
        sleepZLayer.isHidden = false
        CATransaction.commit()

        let sleepBreath = CABasicAnimation(keyPath: "transform.translation.y")
        sleepBreath.fromValue = 6.0
        sleepBreath.toValue = 8.0
        sleepBreath.duration = 2.4
        sleepBreath.autoreverses = true
        sleepBreath.repeatCount = .infinity
        sleepBreath.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
        headGroupLayer.add(sleepBreath, forKey: "idleBreath")
    }

    private func startIdleAnimations() {
        let headBreath = CABasicAnimation(keyPath: "transform.translation.y")
        headBreath.fromValue = 0.0
        headBreath.toValue = 1.8
        headBreath.duration = 1.9
        headBreath.autoreverses = true
        headBreath.repeatCount = .infinity
        headBreath.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
        headGroupLayer.add(headBreath, forKey: "idleBreath")

        let bodyBreath = CABasicAnimation(keyPath: "transform.scale.y")
        bodyBreath.fromValue = 1.0
        bodyBreath.toValue = 0.975
        bodyBreath.duration = 1.9
        bodyBreath.autoreverses = true
        bodyBreath.repeatCount = .infinity
        bodyBreath.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
        bodyLayer.add(bodyBreath, forKey: "idleBodyBreath")

        let tailSway = CABasicAnimation(keyPath: "transform.rotation.z")
        tailSway.fromValue = -0.04
        tailSway.toValue = 0.06
        tailSway.duration = 2.8
        tailSway.autoreverses = true
        tailSway.repeatCount = .infinity
        tailSway.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
        tailLayer.add(tailSway, forKey: "idleTailSway")

        if character == .temik {
            let pant = CABasicAnimation(keyPath: "transform.translation.y")
            pant.fromValue = 0.0
            pant.toValue = 1.6
            pant.duration = 0.225
            pant.autoreverses = true
            pant.repeatCount = .infinity
            pant.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
            dogTongueLayer.add(pant, forKey: "dogPant")
        }
    }

    private func scheduleNextBlink() {
        blinkTimer?.invalidate()
        guard activityState == .idle else { return }

        let delay = TimeInterval.random(in: 3.2...5.8)
        blinkTimer = Timer.scheduledTimer(withTimeInterval: delay, repeats: false) { [weak self] _ in
            guard let self, self.activityState == .idle else { return }
            let blink = CAKeyframeAnimation(keyPath: "transform.scale.y")
            blink.values = [1.0, 0.08, 1.0]
            blink.keyTimes = [0.0, 0.45, 1.0]
            blink.duration = 0.16
            self.leftEyeGroupLayer.add(blink, forKey: "blink")
            if self.character == .temik {
                self.rightEyeGroupLayer.add(blink, forKey: "blink")
            }
            self.scheduleNextBlink()
        }
    }

    private func animateKeyboardTap(isLeftHand: Bool, columnFactor: CGFloat, rowFactor: CGFloat, isSpace: Bool) {
        activeInputMode = .keyboard
        updateDogActiveExpression()

        let dogMode = (character == .temik)
        let activeLeft: Bool
        if dogMode {
            activeLeft = temikAlternateLeft
            temikAlternateLeft.toggle()
        } else {
            activeLeft = isLeftHand
        }

        if !activeLeft {
            isRightPawOnMouse = false
            mouseTargetPosition = mouseBasePosition
        }

        let localHitX: CGFloat
        let localHitY: CGFloat
        if dogMode {
            localHitX = activeLeft ? (58 + columnFactor * 26) : (102 + columnFactor * 26)
            localHitY = isSpace ? 150 : (152 + rowFactor * 14)
        } else if isSpace {
            localHitX = activeLeft ? 78 : 102
            localHitY = 144
        } else {
            localHitX = activeLeft ? (36 + columnFactor * 46) : (96 + columnFactor * 46)
            localHitY = 150 + rowFactor * 18
        }

        let pawTarget = mapDeskPoint(CGPoint(x: localHitX, y: localHitY))
        let resetDelay = dogMode ? 0.095 : 0.085

        if activeLeft {
            keyReturnWorkItem?.cancel()
            leftPawTarget = pawTarget
            ensureArmPhysicsRunning()

            let work = DispatchWorkItem { [weak self] in
                guard let self else { return }
                self.leftPawTarget = self.leftPawRestPosition
                self.ensureArmPhysicsRunning()
            }
            keyReturnWorkItem = work
            DispatchQueue.main.asyncAfter(deadline: .now() + resetDelay, execute: work)

            if dogMode && !isRightPawOnMouse {
                rightReturnWorkItem?.cancel()
                rightPawTarget = CGPoint(x: rightPawRestPosition.x, y: 124)
                let offWork = DispatchWorkItem { [weak self] in
                    guard let self, !self.isRightPawOnMouse else { return }
                    self.rightPawTarget = self.rightPawRestPosition
                    self.ensureArmPhysicsRunning()
                }
                rightReturnWorkItem = offWork
                DispatchQueue.main.asyncAfter(deadline: .now() + resetDelay, execute: offWork)
            }
        } else {
            rightReturnWorkItem?.cancel()
            rightPawTarget = pawTarget
            ensureArmPhysicsRunning()

            let work = DispatchWorkItem { [weak self] in
                guard let self, !self.isRightPawOnMouse else { return }
                self.rightPawTarget = self.rightPawRestPosition
                self.ensureArmPhysicsRunning()
            }
            rightReturnWorkItem = work
            DispatchQueue.main.asyncAfter(deadline: .now() + resetDelay, execute: work)

            if dogMode {
                keyReturnWorkItem?.cancel()
                leftPawTarget = CGPoint(x: leftPawRestPosition.x, y: 124)
                let offWork = DispatchWorkItem { [weak self] in
                    guard let self else { return }
                    self.leftPawTarget = self.leftPawRestPosition
                    self.ensureArmPhysicsRunning()
                }
                keyReturnWorkItem = offWork
                DispatchQueue.main.asyncAfter(deadline: .now() + resetDelay, execute: offWork)
            }
        }

        let bob = CAKeyframeAnimation(keyPath: "transform.translation.y")
        bob.values = [0.0, dogMode ? 2.2 : 1.4, 0.0]
        bob.keyTimes = [0.0, 0.4, 1.0]
        bob.duration = 0.13
        headGroupLayer.add(bob, forKey: "typeBob")

        if dogMode {
            let tongueBob = CAKeyframeAnimation(keyPath: "transform.translation.y")
            tongueBob.values = [0.0, 1.0, 0.0]
            tongueBob.keyTimes = [0.0, 0.4, 1.0]
            tongueBob.duration = 0.13
            dogActiveTongueLayer.add(tongueBob, forKey: "tongueBob")

            animateKeyboardDrumShake(isLeft: activeLeft)
            spawnDrumAirBurst(at: CGPoint(x: pawTarget.x, y: pawTarget.y - 2))
        }

        let flashRect = (isSpace && !dogMode)
            ? CGRect(x: 70, y: 141.5, width: 40, height: 6.5)
            : CGRect(x: localHitX - 4.5, y: localHitY - 3.2, width: 9, height: 6.5)
        let flashPath = CGMutablePath()
        flashPath.addRoundedRect(in: flashRect, cornerWidth: 1.5, cornerHeight: 1.5)
        keyHighlightLayer.path = flashPath

        let flashAnim = CAKeyframeAnimation(keyPath: "opacity")
        flashAnim.values = [0.85, 0.0]
        flashAnim.duration = 0.16
        keyHighlightLayer.add(flashAnim, forKey: "keyFlash")

        CATransaction.begin()
        CATransaction.setAnimationDuration(0.09)
        if dogMode {
            let dogPt = CGPoint(x: activeLeft ? 6.01 : 6.79, y: 6.88)
            leftPupilLayer.position = dogPt
            rightPupilLayer.position = dogPt
        } else {
            leftPupilLayer.position = CGPoint(x: activeLeft ? 10.4 : 11.6, y: 12.2)
        }
        CATransaction.commit()
    }

    private func animateKeyboardDrumShake(isLeft: Bool) {
        let dir: CGFloat = isLeft ? -1.0 : 1.0

        let yAnim = CAKeyframeAnimation(keyPath: "transform.translation.y")
        yAnim.values = [0.0, 2.4, -0.6, 0.0]
        yAnim.keyTimes = [0.0, 0.25, 0.65, 1.0]
        yAnim.duration = 0.135

        let rotAnim = CAKeyframeAnimation(keyPath: "transform.rotation.z")
        rotAnim.values = [0.0, dir * 0.026, -dir * 0.008, 0.0]
        rotAnim.keyTimes = [0.0, 0.25, 0.65, 1.0]
        rotAnim.duration = 0.135

        let group = CAAnimationGroup()
        group.animations = [yAnim, rotAnim]
        group.duration = 0.135
        keyboardGroupLayer.add(group, forKey: "drumShake")
    }

    private func spawnDrumAirBurst(at point: CGPoint) {
        let burstLayer = CAShapeLayer()
        burstLayer.bounds = CGRect(x: -24, y: -20, width: 48, height: 32)
        burstLayer.anchorPoint = CGPoint(x: 0.5, y: 0.625)
        burstLayer.position = point

        let path = CGMutablePath()
        let curves: [(CGPoint, CGPoint, CGPoint)] = [
            (CGPoint(x: -8, y: -3), CGPoint(x: -14, y: -7), CGPoint(x: -18, y: -13)),
            (CGPoint(x: 8, y: -3), CGPoint(x: 14, y: -7), CGPoint(x: 18, y: -13))
        ]
        for (s, c, e) in curves {
            path.move(to: s)
            path.addQuadCurve(to: e, control: c)
        }
        let lines: [(CGPoint, CGPoint)] = [
            (CGPoint(x: -12, y: 2), CGPoint(x: -20, y: 0)),
            (CGPoint(x: 12, y: 2), CGPoint(x: 20, y: 0)),
            (CGPoint(x: -4, y: -6), CGPoint(x: -6, y: -14)),
            (CGPoint(x: 4, y: -6), CGPoint(x: 6, y: -14))
        ]
        for (s, e) in lines {
            path.move(to: s)
            path.addLine(to: e)
        }

        burstLayer.path = path
        burstLayer.fillColor = nil
        burstLayer.strokeColor = NSColor.white.cgColor
        burstLayer.lineWidth = 1.55
        burstLayer.lineCap = .round
        burstLayer.contentsScale = drumBurstsContainerLayer.contentsScale
        burstLayer.opacity = 0

        drumBurstsContainerLayer.addSublayer(burstLayer)

        let scaleAnim = CAKeyframeAnimation(keyPath: "transform.scale")
        scaleAnim.values = [0.6, 1.15, 1.38]
        scaleAnim.keyTimes = [0.0, 0.5, 1.0]

        let yAnim = CAKeyframeAnimation(keyPath: "transform.translation.y")
        yAnim.values = [0.0, -6.0, -10.0]
        yAnim.keyTimes = [0.0, 0.5, 1.0]

        let opacityAnim = CAKeyframeAnimation(keyPath: "opacity")
        opacityAnim.values = [0.98, 0.88, 0.0]
        opacityAnim.keyTimes = [0.0, 0.45, 1.0]

        let group = CAAnimationGroup()
        group.animations = [scaleAnim, yAnim, opacityAnim]
        group.duration = 0.235
        group.timingFunction = CAMediaTimingFunction(name: .easeOut)
        burstLayer.add(group, forKey: "airBurst")

        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { [weak burstLayer] in
            burstLayer?.removeFromSuperlayer()
        }
    }

    private func animateMouseMove(normalizedX: CGFloat, normalizedY: CGFloat) {
        activeInputMode = .mouse
        updateDogActiveExpression()
        isRightPawOnMouse = true
        rightReturnWorkItem?.cancel()

        let mx = mouseBasePosition.x + (normalizedX - 0.5) * 12.0
        let my = mouseBasePosition.y + (normalizedY - 0.5) * 7.0

        mouseTargetPosition = CGPoint(x: mx, y: my)
        rightPawTarget = mapDeskPoint(CGPoint(x: mx - 1.0, y: my - 3.0))
        ensureArmPhysicsRunning()

        CATransaction.begin()
        CATransaction.setAnimationDuration(0.06)
        if character == .temik {
            let dogPt = CGPoint(
                x: 6.4 + (-1.2 + normalizedX * 2.4) * 0.65,
                y: 6.3 + (-0.8 + normalizedY * 1.9) * 0.65
            )
            leftPupilLayer.position = dogPt
            rightPupilLayer.position = dogPt
        } else {
            leftPupilLayer.position = CGPoint(
                x: 9.8 + normalizedX * 2.4,
                y: 10.4 + normalizedY * 2.0
            )
        }
        CATransaction.commit()
    }

    private func animateMouseClick(isRightButton: Bool, normalizedX: CGFloat, normalizedY: CGFloat) {
        activeInputMode = .mouse
        updateDogActiveExpression()
        isRightPawOnMouse = true
        clickReleaseWorkItem?.cancel()

        let mx = mouseBasePosition.x + (normalizedX - 0.5) * 12.0
        let my = mouseBasePosition.y + (normalizedY - 0.5) * 7.0

        mouseTargetPosition = CGPoint(x: mx, y: my)
        rightPawTarget = mapDeskPoint(CGPoint(x: mx + (isRightButton ? 1.8 : -2.4), y: my - 1.0))
        ensureArmPhysicsRunning()

        let flashAnim = CAKeyframeAnimation(keyPath: "opacity")
        flashAnim.values = [1.0, 0.0]
        flashAnim.duration = 0.16
        if isRightButton {
            mouseRightHighlightLayer.add(flashAnim, forKey: "btnFlash")
        } else {
            mouseLeftHighlightLayer.add(flashAnim, forKey: "btnFlash")
        }

        let release = DispatchWorkItem { [weak self] in
            guard let self, self.isRightPawOnMouse else { return }
            self.rightPawTarget = self.mapDeskPoint(CGPoint(x: mx - 1.0, y: my - 3.0))
            self.ensureArmPhysicsRunning()
        }
        clickReleaseWorkItem = release
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.09, execute: release)
    }

    private func animateMouseScroll(deltaY: CGFloat) {
        activeInputMode = .mouse
        updateDogActiveExpression()
        isRightPawOnMouse = true
        let nudge = min(max(deltaY * 0.6, -1.8), 1.8)
        let anchorX = mouseTargetPosition.x
        let anchorY = mouseTargetPosition.y

        rightPawTarget = mapDeskPoint(CGPoint(x: anchorX - 0.8, y: anchorY - 2.4 + nudge))
        ensureArmPhysicsRunning()

        CATransaction.begin()
        CATransaction.setDisableActions(true)
        mouseWheelLayer.fillColor = irisOliveHighlight
        CATransaction.commit()

        clickReleaseWorkItem?.cancel()
        let release = DispatchWorkItem { [weak self] in
            guard let self else { return }
            CATransaction.begin()
            CATransaction.setDisableActions(true)
            self.mouseWheelLayer.fillColor = NSColor(calibratedRed: 0.20, green: 0.22, blue: 0.25, alpha: 1.0).cgColor
            CATransaction.commit()
            if self.isRightPawOnMouse {
                self.rightPawTarget = self.mapDeskPoint(CGPoint(x: anchorX - 1.0, y: anchorY - 3.0))
                self.ensureArmPhysicsRunning()
            }
        }
        clickReleaseWorkItem = release
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.11, execute: release)
    }
}

// MARK: - Floating Transparent Window

final class FloatingWidgetWindow: NSWindow {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }

    init(contentRect: NSRect) {
        super.init(
            contentRect: contentRect,
            styleMask: [.borderless],
            backing: .buffered,
            defer: false
        )
        isOpaque = false
        backgroundColor = .clear
        hasShadow = false
        level = .floating
        isMovableByWindowBackground = true
        ignoresMouseEvents = AppSettings.shared.isClickThrough
        collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
    }
}

// MARK: - Application Delegate & Menu Bar Controller

final class AppDelegate: NSObject, NSApplicationDelegate {
    private var widgetWindow: FloatingWidgetWindow!
    private var catView: TabbyCatView!
    private var statusItem: NSStatusItem!
    private let inputMonitor = GlobalInputMonitor()

    private var currentState: CatActivityState = .idle
    private var permissions = PermissionStatus(accessibilityGranted: false, inputMonitoringGranted: false)

    private weak var statusMenuLabel: NSMenuItem?
    private weak var accessibilityMenuItem: NSMenuItem?
    private weak var inputMonitoringMenuItem: NSMenuItem?
    private weak var clickThroughMenuItem: NSMenuItem?
    private var characterMenuItems: [CompanionCharacter: NSMenuItem] = [:]
    private var sizeMenuItems: [WidgetSizePreset: NSMenuItem] = [:]

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)

        setupWidgetWindow()
        setupStatusBarMenu()
        setupInputMonitoring()

        NotificationCenter.default.addObserver(
            self,
            selector: #selector(windowDidMove),
            name: NSWindow.didMoveNotification,
            object: widgetWindow
        )
    }

    func applicationWillTerminate(_ notification: Notification) {
        inputMonitor.stop()
    }

    private func setupWidgetWindow() {
        let preset = AppSettings.shared.sizePreset
        let character = AppSettings.shared.character
        let size = scaledWindowSize(for: preset)
        let origin = AppSettings.shared.savedOrigin ?? defaultCornerOrigin(for: size)

        widgetWindow = FloatingWidgetWindow(contentRect: NSRect(origin: origin, size: size))
        catView = TabbyCatView(frame: NSRect(origin: .zero, size: size), character: character)
        catView.setWidgetScale(preset.scale)

        catView.onRequestContextMenu = { [weak self] event in
            guard let self else { return }
            let menu = self.buildPopupMenu()
            NSMenu.popUpContextMenu(menu, with: event, for: self.catView)
        }

        catView.onStateChanged = { [weak self] state in
            self?.currentState = state
            self?.refreshMenuState()
        }

        widgetWindow.contentView = catView
        widgetWindow.orderFrontRegardless()
        catView.updateContentsScale()
    }

    private func scaledWindowSize(for preset: WidgetSizePreset) -> CGSize {
        CGSize(
            width: round(TabbyCatView.baseSize.width * preset.scale),
            height: round(TabbyCatView.baseSize.height * preset.scale)
        )
    }

    private func defaultCornerOrigin(for size: CGSize) -> CGPoint {
        let visibleFrame = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        return CGPoint(
            x: visibleFrame.maxX - size.width - 24,
            y: visibleFrame.minY + 20
        )
    }

    private func setupInputMonitoring() {
        inputMonitor.onEvent = { [weak self] event in
            self?.catView.handleGlobalInput(event)
        }
        inputMonitor.onPermissionChanged = { [weak self] status in
            self?.permissions = status
            self?.refreshMenuState()
        }

        permissions = inputMonitor.currentPermissions
        inputMonitor.start(promptIfNeeded: false)

        if !permissions.allGranted {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [weak self] in
                self?.presentPermissionGuideIfNeeded()
            }
        }
    }

    private func presentPermissionGuideIfNeeded() {
        let status = inputMonitor.currentPermissions
        guard !status.allGranted else { return }

        NSApp.activate(ignoringOtherApps: true)
        let alert = NSAlert()
        alert.messageText = "Нужны права для отслеживания ввода"
        alert.informativeText = """
        Чтобы кошка реагировала на клавиатуру, мышку и трекпад поверх всех окон, добавьте TabbyCompanion.app в два раздела:
        1) Универсальный доступ: \(status.accessibilityGranted ? "Выдано" : "Требуется")
        2) Мониторинг ввода: \(status.inputMonitoringGranted ? "Выдано" : "Требуется")

        После включения переключателей нажмите в меню кошки «Перезапустить виджет».
        """
        alert.alertStyle = .informational
        alert.addButton(withTitle: status.inputMonitoringGranted ? "Открыть Универсальный доступ" : "Открыть Мониторинг ввода")
        alert.addButton(withTitle: "Запросить системный доступ")
        alert.addButton(withTitle: "Позже")

        let response = alert.runModal()
        if response == .alertFirstButtonReturn {
            let anchor = status.inputMonitoringGranted ? "Privacy_Accessibility" : "Privacy_ListenEvent"
            if let url = URL(string: "x-apple.systempreferences:com.apple.preference.security?\(anchor)") {
                NSWorkspace.shared.open(url)
            }
        } else if response == .alertSecondButtonReturn {
            inputMonitor.start(promptIfNeeded: true)
        }
    }

    // MARK: - Menu Bar & Context Menu

    private func setupStatusBarMenu() {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        updateStatusBarIcon()
        statusItem.menu = buildMenu(assignStatusRefs: true)
        refreshMenuState()
    }

    private func updateStatusBarIcon() {
        guard let button = statusItem?.button else { return }
        let character = AppSettings.shared.character
        let symbolName = (character == .temik) ? "dog.fill" : "cat.fill"
        if let symbol = NSImage(systemSymbolName: symbolName, accessibilityDescription: "Tabby Companion")
            ?? NSImage(systemSymbolName: "pawprint.fill", accessibilityDescription: "Tabby Companion") {
            symbol.isTemplate = true
            button.image = symbol
            button.title = ""
        } else {
            button.image = nil
            button.title = (character == .temik) ? "🐶" : "🐱"
        }
    }

    private func buildPopupMenu() -> NSMenu {
        return buildMenu(assignStatusRefs: false)
    }

    private func buildMenu(assignStatusRefs: Bool) -> NSMenu {
        let menu = NSMenu()
        let currentCharacter = AppSettings.shared.character

        let stateItem = NSMenuItem(
            title: "\(currentCharacter.shortName): \(currentState.localizedTitle(for: currentCharacter))",
            action: nil,
            keyEquivalent: ""
        )
        stateItem.isEnabled = false
        menu.addItem(stateItem)

        let axTitle = permissions.accessibilityGranted
            ? "Универсальный доступ: Выдан"
            : "Открыть Универсальный доступ..."
        let axItem = NSMenuItem(
            title: axTitle,
            action: permissions.accessibilityGranted ? nil : #selector(openAccessibilitySettings),
            keyEquivalent: ""
        )
        axItem.target = self
        axItem.isEnabled = !permissions.accessibilityGranted
        menu.addItem(axItem)

        let inputTitle = permissions.inputMonitoringGranted
            ? "Мониторинг ввода: Выдан"
            : "Открыть Мониторинг ввода..."
        let inputItem = NSMenuItem(
            title: inputTitle,
            action: permissions.inputMonitoringGranted ? nil : #selector(openInputMonitoringSettings),
            keyEquivalent: ""
        )
        inputItem.target = self
        inputItem.isEnabled = !permissions.inputMonitoringGranted
        menu.addItem(inputItem)

        menu.addItem(.separator())

        let charParent = NSMenuItem(title: "Персонаж", action: nil, keyEquivalent: "")
        let charSubmenu = NSMenu()
        for charOption in CompanionCharacter.allCases {
            let item = NSMenuItem(title: charOption.displayName, action: #selector(selectCharacter(_:)), keyEquivalent: "")
            item.target = self
            item.representedObject = charOption.rawValue
            item.state = (charOption == currentCharacter) ? .on : .off
            charSubmenu.addItem(item)
            if assignStatusRefs {
                characterMenuItems[charOption] = item
            }
        }
        charParent.submenu = charSubmenu
        menu.addItem(charParent)

        let sizeParent = NSMenuItem(title: "Размер виджета", action: nil, keyEquivalent: "")
        let sizeSubmenu = NSMenu()
        let currentPreset = AppSettings.shared.sizePreset
        for preset in WidgetSizePreset.allCases {
            let item = NSMenuItem(title: preset.menuTitle, action: #selector(selectWidgetSize(_:)), keyEquivalent: "")
            item.target = self
            item.representedObject = preset.rawValue
            item.state = (preset == currentPreset) ? .on : .off
            sizeSubmenu.addItem(item)
            if assignStatusRefs {
                sizeMenuItems[preset] = item
            }
        }
        sizeParent.submenu = sizeSubmenu
        menu.addItem(sizeParent)

        let lockItem = NSMenuItem(
            title: "Закрепить позицию (пропуск кликов)",
            action: #selector(toggleClickThrough),
            keyEquivalent: "l"
        )
        lockItem.target = self
        lockItem.state = AppSettings.shared.isClickThrough ? .on : .off
        menu.addItem(lockItem)

        let resetItem = NSMenuItem(title: "Вернуть в угол экрана", action: #selector(resetPosition), keyEquivalent: "")
        resetItem.target = self
        menu.addItem(resetItem)

        menu.addItem(.separator())

        let restartItem = NSMenuItem(title: "Перезапустить виджет", action: #selector(restartApp), keyEquivalent: "r")
        restartItem.target = self
        menu.addItem(restartItem)

        let quitItem = NSMenuItem(title: "Выход", action: #selector(quitApp), keyEquivalent: "q")
        quitItem.target = self
        menu.addItem(quitItem)

        if assignStatusRefs {
            self.statusMenuLabel = stateItem
            self.accessibilityMenuItem = axItem
            self.inputMonitoringMenuItem = inputItem
            self.clickThroughMenuItem = lockItem
        }

        return menu
    }

    private func refreshMenuState() {
        let currentCharacter = AppSettings.shared.character
        statusMenuLabel?.title = "\(currentCharacter.shortName): \(currentState.localizedTitle(for: currentCharacter))"
        if let axItem = accessibilityMenuItem {
            axItem.title = permissions.accessibilityGranted
                ? "Универсальный доступ: Выдан"
                : "Открыть Универсальный доступ..."
            axItem.action = permissions.accessibilityGranted ? nil : #selector(openAccessibilitySettings)
            axItem.isEnabled = !permissions.accessibilityGranted
        }
        if let inputItem = inputMonitoringMenuItem {
            inputItem.title = permissions.inputMonitoringGranted
                ? "Мониторинг ввода: Выдан"
                : "Открыть Мониторинг ввода..."
            inputItem.action = permissions.inputMonitoringGranted ? nil : #selector(openInputMonitoringSettings)
            inputItem.isEnabled = !permissions.inputMonitoringGranted
        }
        clickThroughMenuItem?.state = AppSettings.shared.isClickThrough ? .on : .off
        for (charOption, item) in characterMenuItems {
            item.state = (charOption == currentCharacter) ? .on : .off
        }
        let currentPreset = AppSettings.shared.sizePreset
        for (preset, item) in sizeMenuItems {
            item.state = (preset == currentPreset) ? .on : .off
        }
        updateStatusBarIcon()
    }

    // MARK: - Actions

    @objc private func selectCharacter(_ sender: NSMenuItem) {
        guard let raw = sender.representedObject as? String,
              let nextCharacter = CompanionCharacter(rawValue: raw) else { return }

        AppSettings.shared.character = nextCharacter
        catView.setCharacter(nextCharacter)
        refreshMenuState()
    }

    @objc private func selectWidgetSize(_ sender: NSMenuItem) {
        guard let raw = sender.representedObject as? String,
              let preset = WidgetSizePreset(rawValue: raw) else { return }

        AppSettings.shared.sizePreset = preset
        let newSize = scaledWindowSize(for: preset)

        var frame = widgetWindow.frame
        let oldMaxX = frame.maxX
        let oldMinY = frame.minY
        frame.size = newSize
        frame.origin.x = oldMaxX - newSize.width
        frame.origin.y = oldMinY

        widgetWindow.setFrame(frame, display: true, animate: false)
        catView.frame = NSRect(origin: .zero, size: newSize)
        catView.setWidgetScale(preset.scale)
        AppSettings.shared.savedOrigin = frame.origin
        refreshMenuState()
    }

    @objc private func toggleClickThrough() {
        let next = !AppSettings.shared.isClickThrough
        AppSettings.shared.isClickThrough = next
        widgetWindow.ignoresMouseEvents = next
        refreshMenuState()
    }

    @objc private func resetPosition() {
        let size = widgetWindow.frame.size
        let origin = defaultCornerOrigin(for: size)
        widgetWindow.setFrameOrigin(origin)
        AppSettings.shared.savedOrigin = origin
    }

    @objc private func openAccessibilitySettings() {
        let promptKey = kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String
        _ = AXIsProcessTrustedWithOptions([promptKey: true] as CFDictionary)
        if let url = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility") {
            NSWorkspace.shared.open(url)
        }
    }

    @objc private func openInputMonitoringSettings() {
        _ = CGRequestListenEventAccess()
        if let url = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_ListenEvent") {
            NSWorkspace.shared.open(url)
        }
    }

    @objc private func restartApp() {
        let bundleURL = Bundle.main.bundleURL
        let config = NSWorkspace.OpenConfiguration()
        config.createsNewApplicationInstance = true
        NSWorkspace.shared.openApplication(at: bundleURL, configuration: config) { _, _ in
            DispatchQueue.main.async {
                NSApp.terminate(nil)
            }
        }
    }

    @objc private func windowDidMove(_ notification: Notification) {
        AppSettings.shared.savedOrigin = widgetWindow.frame.origin
    }

    @objc private func quitApp() {
        NSApp.terminate(nil)
    }
}

// MARK: - Entry Point

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.run()
