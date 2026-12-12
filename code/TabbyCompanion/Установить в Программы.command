#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_NAME="TabbyCompanion"
BUNDLE_ID="com.tabbycompanion.widget"
BUILD_TMP="$(mktemp -d)"

cleanup() {
  rm -rf "$BUILD_TMP"
}
trap cleanup EXIT

echo "=== Сборка ${APP_NAME}.app ==="

if ! command -v swiftc >/dev/null 2>&1; then
  echo "Не найден компилятор swiftc. Установите Command Line Tools: xcode-select --install"
  exit 1
fi

APP_BUNDLE="${BUILD_TMP}/${APP_NAME}.app"
mkdir -p "${APP_BUNDLE}/Contents/MacOS" "${APP_BUNDLE}/Contents/Resources"

cp "${SCRIPT_DIR}/Info.plist" "${APP_BUNDLE}/Contents/Info.plist"

echo "1/4 Компиляция Swift-бинарника..."
swiftc -O \
  -framework AppKit \
  -framework CoreGraphics \
  -framework QuartzCore \
  -framework ApplicationServices \
  "${SCRIPT_DIR}/TabbyCompanion.swift" \
  -o "${APP_BUNDLE}/Contents/MacOS/${APP_NAME}"

echo "2/4 Создание иконки приложения..."
ICONSET_DIR="${BUILD_TMP}/AppIcon.iconset"
mkdir -p "${ICONSET_DIR}"

cat > "${BUILD_TMP}/make_icon.swift" << 'ICON_EOF'
import AppKit

let outDir = CommandLine.arguments[1]
let sizes: [(Int, String)] = [
    (16, "icon_16x16.png"),
    (32, "icon_16x16@2x.png"),
    (32, "icon_32x32.png"),
    (64, "icon_32x32@2x.png"),
    (128, "icon_128x128.png"),
    (256, "icon_128x128@2x.png"),
    (256, "icon_256x256.png"),
    (512, "icon_256x256@2x.png"),
    (512, "icon_512x512.png"),
    (1024, "icon_512x512@2x.png")
]

for (px, filename) in sizes {
    let s = CGFloat(px)
    let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil,
        pixelsWide: px,
        pixelsHigh: px,
        bitsPerSample: 8,
        samplesPerPixel: 4,
        hasAlpha: true,
        isPlanar: false,
        colorSpaceName: .deviceRGB,
        bytesPerRow: 0,
        bitsPerPixel: 0
    )!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    let ctx = NSGraphicsContext.current!.cgContext

    // Rounded app tile
    let bgRect = CGRect(x: s * 0.06, y: s * 0.06, width: s * 0.88, height: s * 0.88)
    let bgPath = CGPath(roundedRect: bgRect, cornerWidth: s * 0.22, cornerHeight: s * 0.22, transform: nil)
    ctx.setFillColor(NSColor(calibratedRed: 0.11, green: 0.14, blue: 0.19, alpha: 1).cgColor)
    ctx.addPath(bgPath)
    ctx.fillPath()

    // Cute tabby cat head silhouette
    ctx.setFillColor(NSColor(calibratedRed: 0.56, green: 0.48, blue: 0.40, alpha: 1).cgColor)
    let headRect = CGRect(x: s * 0.22, y: s * 0.20, width: s * 0.56, height: s * 0.46)
    ctx.fillEllipse(in: headRect)

    // Ears
    let earL = CGMutablePath()
    earL.move(to: CGPoint(x: s * 0.26, y: s * 0.54))
    earL.addLine(to: CGPoint(x: s * 0.25, y: s * 0.80))
    earL.addLine(to: CGPoint(x: s * 0.43, y: s * 0.62))
    earL.closeSubpath()
    ctx.addPath(earL)
    ctx.fillPath()

    let earR = CGMutablePath()
    earR.move(to: CGPoint(x: s * 0.74, y: s * 0.54))
    earR.addLine(to: CGPoint(x: s * 0.75, y: s * 0.80))
    earR.addLine(to: CGPoint(x: s * 0.57, y: s * 0.62))
    earR.closeSubpath()
    ctx.addPath(earR)
    ctx.fillPath()

    // Single olive-green left eye
    ctx.setFillColor(NSColor(calibratedRed: 0.46, green: 0.52, blue: 0.21, alpha: 1).cgColor)
    ctx.fillEllipse(in: CGRect(x: s * 0.34, y: s * 0.39, width: s * 0.12, height: s * 0.12))
    ctx.setFillColor(NSColor.black.cgColor)
    ctx.fillEllipse(in: CGRect(x: s * 0.38, y: s * 0.41, width: s * 0.04, height: s * 0.08))

    // Cream muzzle
    ctx.setFillColor(NSColor(calibratedRed: 0.89, green: 0.83, blue: 0.74, alpha: 1).cgColor)
    ctx.fillEllipse(in: CGRect(x: s * 0.41, y: s * 0.24, width: s * 0.18, height: s * 0.13))

    NSGraphicsContext.restoreGraphicsState()
    if let data = rep.representation(using: .png, properties: [:]) {
        try? data.write(to: URL(fileURLWithPath: outDir).appendingPathComponent(filename))
    }
}
ICON_EOF

swift "${BUILD_TMP}/make_icon.swift" "${ICONSET_DIR}" || true
iconutil -c icns "${ICONSET_DIR}" -o "${APP_BUNDLE}/Contents/Resources/AppIcon.icns" 2>/dev/null || true

echo "3/4 Подпись бандла codesign..."
codesign --force --deep --sign - --identifier "${BUNDLE_ID}" "${APP_BUNDLE}"

INSTALL_DIR="/Applications"
if [ ! -w "${INSTALL_DIR}" ]; then
  INSTALL_DIR="${HOME}/Applications"
  mkdir -p "${INSTALL_DIR}"
fi

TARGET_APP="${INSTALL_DIR}/${APP_NAME}.app"
pkill -x "${APP_NAME}" 2>/dev/null || true
rm -rf "${TARGET_APP}"
cp -R "${APP_BUNDLE}" "${TARGET_APP}"
xattr -cr "${TARGET_APP}" 2>/dev/null || true

echo "4/4 Запуск ${TARGET_APP}..."
open "${TARGET_APP}"

echo ""
echo "Готово! ${TARGET_APP} установлен и запущен."
echo "Включите переключатели для TabbyCompanion.app в:"
echo "  1) Системные настройки -> Конфиденциальность и безопасность -> Универсальный доступ"
echo "  2) Системные настройки -> Конфиденциальность и безопасность -> Мониторинг ввода"
echo "После включения нажмите в меню кошки в строке меню -> «Перезапустить виджет»."
