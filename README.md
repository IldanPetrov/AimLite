<div align="center">

# AimLite

[![Release](https://img.shields.io/github/v/release/IldanPetrov/AimLite?label=версия&color=2ee6d6)](https://github.com/IldanPetrov/AimLite/releases/latest)
[![CI](https://github.com/IldanPetrov/AimLite/actions/workflows/ci.yml/badge.svg)](https://github.com/IldanPetrov/AimLite/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
![No build step](https://img.shields.io/badge/сборка-не%20нужна-555)

**[▶ Играть в браузере](https://ildanpetrov.github.io/AimLite/)** · [Скачать последнюю версию](https://github.com/IldanPetrov/AimLite/releases/latest) · [Что нового](CHANGELOG.md)

</div>

Лёгкий аим-тренажёр в браузере в духе Aimlabs и KovaaK's. Без установки и аккаунтов: открыл `index.html` — тренируешься.
Трекинг, флики, переключение целей, свои режимы, редактор перекрестия, статистика и рекорды. Интерфейс на русском.

*English summary below.*

## Возможности

- **Чувствительность как в Valorant** — вводите свою сенсу и DPI, тренажёр сам считает поворот (сенса × 0,07° на отсчёт мыши) и показывает см/360. FOV 103 = Valorant на мониторе 16:9.
- **Урон без клика в трекинге** — пока прицел на цели, идёт урон. Клик нужен только для тапов.
- **Уровни Лёгкий / Средний / Сложный** и **свои режимы**: любой набор параметров можно сохранить под своим именем, со своими рекордами.
- **Статистика и рекорды** — история забегов, график очков и точности по времени, «Новый рекорд!» с разницей и сравнением со средним.
- **Время забега** — 1, 2, 5 минут или без ограничения. В рекорды идёт только полный забег рейтинговой длины.
- **Пауза на Esc**, отсчёт 3-2-1 перед стартом и после паузы.
- **Звук**: выстрел, попадание, промах, звук трекинга, объёмный звук появления цели (слышно, где она появилась), тиканье последних 10 секунд. Каждый звук можно поменять или выключить.
- **Конструктор сценариев** — собери свой режим: карта, число шаров, движение, тап или трекинг, HP, щит, реген, отдаление, время жизни. Есть шаблоны, а готовым сценарием можно поделиться кодом.
- **Темы** — светлая, тёмная, серая или как в системе (по умолчанию). **Цвета шаров** настраиваются, есть пресет для дальтоников.
- **Настройки видео** — сетка без ряби (текстура с мип-мапами), анизотропная фильтрация, масштаб рендера, MSAA.
- **Редактор перекрестия** — цвет, толщина, длина, зазор, обводка, точка, пресеты.
- **Счётчик FPS и худшего кадра** — включается в настройках.

## Сценарии

| Сценарий | Что тренирует |
|---|---|
| **Трекинг** (14 упражнений) | Плавный трекинг, Стрейфы, Реактивный трекинг, Палка, Убегающая цель, Против мыши, Разворот при попадании, Глобальный уклон — на время на цели; Трекинг 360° и Панорама 180° — цель летает вокруг игрока; Тающие цели, Наплыв, Два слоя, Три цели — цели с HP, счёт по убийствам. |
| **Коридор: 2 шара** | Трекинг двух шаров с HP. Убил — следующий дальше, вплоть до 80 м. |
| **Switch Track Verified** | Два шара: один под щитом, второй неуязвим. Трекингом снимаешь щит, у тебя 1 с на тап по ядру. Попал — цели дальше, промах или опоздание — ближе. |
| **Bardoz** | 6 маленьких статичных шаров на 40 м, переключение и точный клик. Промах ломает ближайший шар. |
| **Bardoz Learning** | Bardoz с разбором каждого флика: на какую цель пошёл, ровно ли по прямой, перелёт или недолёт, профиль скорости (Next Target Impulse / Precise Flick), цветной трейс мыши. |
| **Color Pick** | Шар в центре синий или красный — тапни его, потом сбей шар того же цвета. Чем лучше, тем меньше времени на выбор. |
| **Scatter Track** | Большой шар трекаешь, из него вылупляются два маленьких — их тапаешь. |
| **Scatter Shot** | То же, но всё неподвижно: большой сбиваешь тапом, маленькие появляются рядом. |
| **Breakaway** (4 варианта) | Тапни центр — где-то появляется шар и улетает по прямой. Дотрекать или зафликать. Сложность растёт по скорости или по размеру. |

## Конструктор сценариев

В списке сценариев нажмите **«+ Создать сценарий»**: меню уедет вправо, а слева будет живой предпросмотр карты и шаров. Красная полупрозрачная стенка показывает зону, где цели появляются и двигаются. Можно начать с шаблона или вставить чужой код.

| Раздел | Что настраивается |
|---|---|
| Карта | Коридор 50×50, Зал 100×30, Коробка со своими размерами, Тоннель, Стена, Поле, Космос; расстояние до дальней стены |
| Цели | Число шаров (1–6), радиус, дистанция, «активна одна цель» (остальные серые, как в Switch Track) |
| Сетка появления | Столбцы × строки: цели встают только в центры свободных клеток (как в Gridshot) |
| Движение | Статичные или паттерн: стрейфы, плавный рандом, гибрид, палка, убегает от прицела, против мыши, разворот при попадании, глобальный уклон; скорость, реакция |
| Форма зоны | Плоскость (ширина и высота в градусах), цилиндр (угол слева направо и высота), сфера (углы по горизонтали и вертикали); 360° — замкнутый круг вокруг игрока |
| Изменение со временем | Размер шара идёт к заданному радиусу, дистанция сдвигается ближе или дальше — со своей скоростью; по галочке цель исчезает в конце |
| Шар | Тап (HP — число тапов) или трекинг (HP — секунды трекинга, можно бесконечное); реген HP; подсветка тап-цели под прицелом (по умолчанию выключена) |
| Щит | Без щита, снимается трекингом (секунды) или тапами (число); реген щита; окно на добивание ядра и лимит тапов на добивание |
| Правила | Время жизни цели, задержка появления, штраф за промах, «промах ломает ближайший шар», длительность для рейтинга |
| Прогрессия | За каждое убийство: отдалять, уменьшать, ускорять (вместе или по отдельности); упущенная цель откатывает шаг |

Готовый сценарий можно изменить, скопировать или **поделиться**: кнопка выдаёт строку `AIMLITE1:…`, которую другой игрок вставит у себя в конструкторе.

## Как запустить

**Онлайн:** [ildanpetrov.github.io/AimLite](https://ildanpetrov.github.io/AimLite/) — ничего не нужно ставить.

**Скачать:** возьмите `AimLite-vX.Y.Z.zip` из [последнего релиза](https://github.com/IldanPetrov/AimLite/releases/latest) (или Code → Download ZIP), распакуйте и откройте `index.html` в Chrome или Edge. Нужен интернет: 3D-библиотека Three.js грузится с CDN.

**Через локальный сервер** (если браузер что-то блокирует для `file://`):

```bash
python -m http.server 8000
# или: npx serve .
```

и откройте http://localhost:8000.

**Онлайн через GitHub Pages:** в своём форке откройте Settings → Pages → Deploy from a branch → `main` / root. Игра откроется по адресу вида `https://<ваш-ник>.github.io/AimLite/`.

## Управление

- **Старт** — браузер захватывает мышь (там, где поддерживается, без ускорения ОС).
- **Esc** — пауза: продолжить, начать заново, завершить с итогом или выйти в меню.
- **R** — начать забег заново.

Лучше играть в полноэкранном режиме (F11).

## Где хранятся данные

Настройки, свои режимы и статистика хранятся в `localStorage` браузера, на сервер ничего не отправляется. Данные живут отдельно в каждом браузере и для каждого адреса: у локального файла и у GitHub Pages разная статистика.

## Свой сценарий за пару минут с Claude

Проект специально написан так, чтобы его было легко менять с помощью ИИ. В `CLAUDE.md` описаны архитектура, контракты и правила, которые нужно соблюдать.

1. Склонируйте репозиторий и откройте папку в [Claude Code](https://docs.claude.com/en/docs/claude-code/overview) (или дайте `CLAUDE.md` любому ассистенту).
2. Опишите, что хотите, обычными словами. Например:
   - «Добавь сценарий: три шара по кругу вокруг центра, их надо по очереди тапать по часовой стрелке».
   - «Сделай паттерн трекинга, где шар двигается по синусоиде».
   - «Добавь звук попадания в стиле CS».
   - «Сделай английский язык интерфейса».
3. Проверьте в браузере, запустите `node tests/flick.test.js`, если трогали разбор фликов.

Подобрать параметры существующего сценария можно и без кода: «+ Свой режим» на экране сценария.

## Структура

```
index.html        разметка: меню, HUD, пауза
css/app.css       стили
js/version.js     номер версии (показывается в меню)
js/store.js       состояние и сохранение (localStorage)
js/theme.js       темы оформления и цвета шаров
js/crosshair.js   перекрестие
js/scenarios.js   сценарии, уровни, параметры
js/custom.js      конструктор: карты, параметры, шаблоны, коды сценариев
js/patterns.js    модели движения целей
js/flick.js       разбор фликов (Bardoz Learning), без зависимостей
js/audio.js       синтез звуков (Web Audio), объёмный звук
js/game.js        3D-сцена, ввод, логика всех режимов, HUD
js/ui.js          меню, свои режимы, статистика, настройки
tests/            тесты без браузера (node)
CHANGELOG.md      история версий
.github/          CI, автоматические релизы, шаблоны issue и PR
```

## Тесты

```bash
npm test
```

Проверяет разбор фликов на синтетических движениях (ровный, дугой, перелёт, недолёт, флик в два приёма, эталонные профили скорости), конструктор (очистка параметров, шаблоны, коды сценариев) и что номер версии совпадает в `package.json`, `js/version.js` и `CHANGELOG.md`. Те же проверки GitHub Actions запускает на каждый push и pull request.

## Как помочь проекту

Issues и pull requests приветствуются: новые сценарии, паттерны, звуки, переводы, исправления. Перед PR проверьте, что в консоли браузера нет ошибок, `npm test` проходит, и добавьте строчку в раздел `[Unreleased]` файла `CHANGELOG.md`.

## Версии

Проект следует [Semantic Versioning](https://semver.org/lang/ru/): **MINOR** — новые сценарии и функции, **PATCH** — исправления и баланс, **MAJOR** — несовместимые изменения сохранённых данных. Текущая версия видна в меню рядом с названием, история — в [CHANGELOG.md](CHANGELOG.md), сборки — в [Releases](https://github.com/IldanPetrov/AimLite/releases).

Выпуск версии: поднять номер в `package.json` и `js/version.js`, перенести записи из `[Unreleased]` в новый раздел `CHANGELOG.md`, закоммитить и запушить тег `vX.Y.Z`. GitHub Actions прогонит тесты и сам соберёт релиз с zip-архивом.

## Лицензия

[MIT](LICENSE)

---

## English summary

**AimLite** is a lightweight browser aim trainer inspired by Aimlabs and KovaaK's. No install, no account: open `index.html` and train. The UI is in Russian.

- Valorant-style sensitivity (sens × 0.07° per count), configurable FOV, raw mouse input where supported.
- Scenarios: 14 tracking exercises (incl. 360° sphere, 180° panorama, shrinking, approaching, shielded and multi-target), two-target Corridor, Switch Track Verified (shield → tap window), Bardoz (6 static targets), Bardoz Learning (per-flick analysis: target detection, straightness corridor, over/under-flick, speed profiles, speed-colored mouse trace), Color Pick, Scatter Track, Scatter Shot, Breakaway (4 variants).
- Easy / Normal / Hard levels plus user-saved custom modes with their own records.
- Scenario creator: plane, cylindrical and spherical (up to 360°) zones, time-based shrink/grow and approach/retreat, 7 maps with adjustable back wall, 1–6 targets, static or any tracking pattern, tap or tracking HP, shields (tracking or tap) with regen and a finishing window, distance progression, one-active-target mode, target lifetime; templates and shareable `AIMLITE1:` codes.
- Light, dark and gray themes (follows the system by default) and configurable target colors, including a colorblind preset.
- Video settings: shimmer-free mip-mapped grid texture (or lines/off), anisotropic filtering, render scale, MSAA. The creator shows a live preview with the spawn zone, grid nodes and progression limits.
- Run history, score/accuracy charts, record celebration, pause, countdowns, configurable synthesized sounds with spatial spawn cues, crosshair editor, FPS meter.

**Run:** open `index.html` in Chrome/Edge (internet needed for the Three.js CDN), or serve the folder (`python -m http.server`). GitHub Pages works out of the box.

**Extend:** `CLAUDE.md` documents the architecture and contracts so that Claude (or any assistant) can add scenarios, patterns, sounds or translations. Tests: `npm test`.

License: MIT.
