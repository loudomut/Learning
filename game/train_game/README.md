<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/724425f1-c4f9-4723-894c-2489e155b490

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## macOS app

Игра запускается в отдельном окне Electron и не требует открытого браузера.

1. Установите Node.js 22 или новее.
2. В папке проекта выполните `npm install`.
3. Для отдельного игрового окна во время разработки выполните `npm run dev:app`.
4. Чтобы собрать приложение для Mac с Apple Silicon, выполните `npm run build:mac`.

Архив `.zip` с приложением появится в `build/`; распакуйте его и перетащите «Диспетчер переезда.app» в «Программы». Для создания `.dmg` используйте `npm run build:mac:dmg`. Для Intel Mac доступна команда `npm run build:mac:x64`, для сборки под оба процессора — `npm run build:mac:universal`. Приложение не подписано и не notarized; при первом запуске macOS может попросить подтвердить его открытие в настройках «Конфиденциальность и безопасность».
