<img width="1470" height="956" alt="Pasted 2026-12-02 at 6 04 39 PM" src="https://github.com/user-attachments/assets/e4f71a88-dabf-459a-b6be-539d9bc02540" />

<img width="1470" height="956" alt="Pasted 2026-12-02 at 6 06 20 PM" src="https://github.com/user-attachments/assets/e8637969-ba6e-4ce7-a313-000272343938" />


# Cat Simulator 3D — Escape & Story

A first-person retro PS1-style 3D cat adventure built with Three.js, TypeScript, and procedural Web Audio API — running locally in your browser on macOS and Windows with zero external assets.

[Читать на русском](#симулятор-кошки-3d--побег-и-история)

## Story & Gameplay

1. **Apartment Escape**: Dig an escape tunnel under the bathroom litter box (`0% -> 100%`) without getting caught by your owner. If locked in the cage, leave a "surprise" (`E`) so the owner opens the door, then slip out to your bride waiting in the yard.
2. **Dark Street & Mice Hunt**: Sneak through the night neighborhood, avoid guard dogs and the stalking witch, catch 5 scurrying mice for your kittens, and eat scraps along the way.
3. **Foggy Forest & Witch Chase**: Follow the trails into the mist, meow (`F`) to locate all 3 lost kittens by their squeaks, and sprint back to the barn jumping over fallen logs while the witch chases you.
4. **Barn Choice & Mountain Pass**: Decide whether to wait until morning or flee immediately into the stormy night, cross the mountain cave pass, and reach the meadow picnic finale.

## Controls

- `W A S D` — move
- `Mouse` — look around (Pointer Lock)
- `Shift` — sprint
- `Space` — high cat jump / climb out of underground tunnel
- `C` or `Ctrl` — crouch / crawl under bed and sofa
- `LMB` (hold at litter box) / `R` — dig tunnel (Level 1)
- `LMB` — knock items off furniture, scratch, or swat mice
- `E` — interact (open/close doors, eat, use/bury litter box, leave "surprise" in cage, sleep, catch mice, rescue kittens)
- `F` — meow (hold to wake the owner; meow in the forest to hear lost kittens answer)
- `P` or `Esc` — pause & settings (language, sensitivity, retro resolution, brightness)

## Local Setup (macOS & Windows)

1. Install **Node.js 18+**.
2. In the project folder, run:

```bash
npm install
npm run dev
```

3. Open `http://localhost:3000` in your browser.

> **Note:** If `npm install` fails with a dependency conflict (`ERESOLVE`), run:
> ```bash
> npm install --legacy-peer-deps
> ```
> (or `npm install --force`).

---

# Симулятор кошки 3D — Побег и история

Полноценная 3D-игра от первого лица в ретро-стиле PS1 на Three.js + TypeScript + процедурном Web Audio API, работающая локально в браузере на macOS и Windows без внешних ассетов.

## Сюжет и этапы

1. **Побег из квартиры**: пророй тайный тоннель под лотком в ванной (`0% -> 100%`), не попадаясь на глаза хозяину. Прогресс подкопа не сбрасывается даже после поимки. Если окажешься в клетке — оставь «сюрприз» (`E`), дождись открытия дверцы и выбеги во двор к невесте.
2. **Ночная улица и охота на мышей**: найди и поймай 5 мышей для котят, прячась от сторожевых собак и ведьмы (бабайки), которая преследует за домами.
3. **Туманный лес и погоня**: иди по тропам, мяукай (`F`), чтобы ориентироваться по писку 3 потерянных котят, а затем беги обратно к сараю, перепрыгивая через поваленные деревья.
4. **Выбор в сарае и путь к полянке**: реши, переждать ли ночь до рассвета или бежать сразу под грозой, пройди через горную пещеру и верни котят на финальный пикник.

## Управление

- `W A S D` — движение
- `Мышь` — обзор (Pointer Lock)
- `Shift` — бег
- `Space` — высокий кошачий прыжок / вылезти из подкопа
- `C` или `Ctrl` — пригнуться / пролезть под кровать и диван
- `ЛКМ` (зажать в лотке) / `R` — копать подкоп (1 уровень)
- `ЛКМ` — сбросить предмет, поточить когти или поймать мышь лапой
- `E` — взаимодействие (двери, еда, лоток, «сюрприз» в клетке, сон в укрытии, подбор мышей и котят)
- `F` — мяукнуть (зажать — громко орать на хозяина; в лесу — позвать котят)
- `P` или `Esc` — пауза и настройки (язык, чувствительность, разрешение, яркость)

## Локальный запуск (macOS и Windows)

1. Установите **Node.js 18+**.
2. В папке проекта выполните:

```bash
npm install
npm run dev
```

3. Откройте `http://localhost:3000` в браузере.

> **Примечание:** если при установке возникает конфликт зависимостей (`ERESOLVE`), запускайте:
> ```bash
> npm install --legacy-peer-deps
> ```
> (или `npm install --force`).
