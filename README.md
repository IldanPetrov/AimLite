<div align="center">

# AimLite

[![Release](https://img.shields.io/github/v/release/IldanPetrov/AimLite?label=версия&color=2ee6d6)](https://github.com/IldanPetrov/AimLite/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
![No build step](https://img.shields.io/badge/сборка-не%20нужна-555)

**[▶ Играть в браузере](https://ildanpetrov.github.io/AimLite/)** · [Скачать последнюю версию](https://github.com/IldanPetrov/AimLite/releases/latest) · [Что нового](CHANGELOG.md)

<img src="docs/media/demo.gif" alt="AimLite: Multishot и разбор фликов" width="720">

</div>

Лёгкий аим-тренажёр в браузере в духе Aimlabs и KovaaK's. Без установки и аккаунтов: открыл `index.html` — тренируешься.
Трекинг, флики, переключение целей, свои режимы, редактор перекрестия, статистика и рекорды. Интерфейс на русском.

*English summary below.*

## Видео

<a href="https://ildanpetrov.github.io/AimLite/docs/media/promo.mp4"><img src="docs/media/social-preview.png" alt="Смотреть видео AimLite" width="720"></a>

**[▶ Смотреть видео (47 с)](https://ildanpetrov.github.io/AimLite/docs/media/promo.mp4)**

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

46 встроенных сценариев в семи категориях. У каждого три уровня (лёгкий, средний, сложный), свои рекорды и можно сохранить свой режим.

| Категория | Что это | Сценарии |
|---|---|---|
| **Tracking** | В каждый момент одна цель — держи прицел на ней | Плавный трекинг, Плавный трекинг · Small, Smooth Tracking, Стрейфы, Реактивный трекинг, Толкающий трекинг, Убегающая цель, Глобальный уклон, Маятник ↔ и ↕ (постоянная скорость), Попкорн, Трекинг 360°, Панорама 180°, Тающая цель, Наплыв |
| **Static Flicks** | Крупные неподвижные цели: скорость и реакция | Gridshot, Gridshot Speed, Gridshot Precision, Sixshot, Multishot, Reflex, Волна, Bardoz Flicks |
| **Static Switch** | Точный перевод между неподвижными целями | Bardoz, Bardoz Learning, Bardoz Learning · Straight, Микрофлик, Широкие переводы |
| **Dynamic Switch** | Движущиеся цели на тап | Плывущие цели, Стрейф-тапы, Из-за стены, Breakaway Flick · Speed / Precision |
| **Dynamic Switch Tracking** | Несколько движущихся целей | Три цели, Трекинг волнами, Fading 3, Breakaway Track · Speed / Precision |
| **Dynamic Lock** | Трекингом снимаешь щит, тапом добиваешь | Switch Track Verified, Switch Control, HS Tracking, Тройной лок |
| **Arcade** | Реакция и решения | Color Pick, Scatter Track, Scatter Shot, Сжимающиеся цели |

Свои сценарии из конструктора можно положить в любую категорию, и у них тоже бывают уровни: «+ Лёгкий», «+ Сложный» и «+ Свой режим» создают копию текущего уровня, которую дальше меняешь в конструкторе. Любой встроенный сценарий можно скопировать кнопкой «Копия» и менять как свой.

## Избранное и плейлисты

- **★ Избранное** — звёздочка в карточке сценария, группа появляется вверху списка.
- **Плейлисты** — очередь сценариев: у каждого пункта уровень, длительность и число повторов, порядок меняется стрелками. «Запустить» играет всё подряд; после каждого забега — итоги и «Дальше» (Enter), в конце — таблица по всему плейлисту. Сценарий добавляется в плейлист из своей карточки — «В плейлист…».

## Конструктор сценариев

В списке сценариев нажмите **«+ Создать сценарий»**: меню уедет вправо, а слева будет живой предпросмотр карты и шаров. Красная полупрозрачная стенка показывает зону, где цели появляются и двигаются. Можно начать с шаблона или вставить чужой код.

| Раздел | Что настраивается |
|---|---|
| Карта | Коридор 50×50, Зал 100×30, Коробка со своими размерами, Тоннель, Стена, Поле, Космос; расстояние до дальней стены |
| Цели | Число шаров (1–6), радиус и разброс радиуса, дистанция, «активна одна цель» (остальные серые, как в Switch Track), возрождение волнами с паузой |
| Сетка появления | Столбцы × строки: цели встают только в центры свободных клеток (как в Gridshot) |
| Движение | Статичные или паттерн: стрейфы, плавный рандом, гибрид, палка, убегает от прицела, глобальный уклон, маятник ↔ / ↕ (постоянная скорость, разворот у края зоны), попкорн; скорость, реакция; «выбегают из центра» (по прямой к краю) и круглая стенка в центре, сквозь которую не попасть |
| Форма зоны | Плоскость (ширина и высота в градусах), цилиндр (угол слева направо и высота), сфера (углы по горизонтали и вертикали); 360° — замкнутый круг вокруг игрока |
| Изменение со временем | Размер шара идёт к заданному радиусу, дистанция сдвигается ближе или дальше — со своей скоростью; по галочке цель исчезает в конце |
| Шар | Тап (HP — число тапов) или трекинг (HP — секунды трекинга, можно бесконечное); реген HP; показывать ли полоску HP; подсветка тап-цели под прицелом (по умолчанию выключена) |
| Щит | Без щита, снимается трекингом (секунды) или тапами (число); реген щита; окно на добивание ядра и лимит тапов на добивание; отдельный паттерн и скорость движения, пока щит стоит |
| Правила | Время жизни цели, задержка появления, штраф за промах, «промах ломает ближайший шар», длительность для рейтинга |
| Прогрессия | За каждое убийство: отдалять, уменьшать (можно доли процента), ускорять — вместе или по отдельности; промах или упущенная цель откатывает шаг |
| Разбор фликов | Learning mode для тап-целей: прямая, перелёт / недолёт, трейс мыши, профиль скорости — как в Bardoz Learning |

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

| Клавиша | Где | Что делает |
|---|---|---|
| **Enter** | меню сценария | старт |
| **R** | в забеге, в паузе, на экране итогов | заново |
| **Esc** | в забеге / в паузе | пауза / продолжить |
| **E** | в паузе | завершить с итогом |
| **Q** | в паузе | выйти в меню |
| **↑ / ↓** | меню | предыдущий / следующий сценарий |
| **1 / 2 / 3** | меню | лёгкий / средний / сложный |

Enter, R, E и Q переназначаются в «Настройки → Горячие клавиши». Во время отсчёта (на старте и после паузы) прицел заморожен — навестись заранее нельзя. Мышь захватывается браузером, там, где поддерживается, без ускорения ОС.

Лучше играть в полноэкранном режиме (F11).

## Редактор встроенных сценариев

«Настройки → Разработчику → Режим редактора встроенных сценариев» добавляет в карточку встроенного сценария «Название и категория» (имя, описание, перенос в другую группу) и «Изменить уровень» (параметры лёгкого, среднего и сложного уровня). Кнопка «Выгрузить калибровку и сценарии» собирает правки, калибровку, свои сценарии, свои режимы и плейлисты в один JSON — его можно приложить к issue или pull request, чтобы значения стали стандартными для всех.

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
- 46 built-in scenarios in 7 categories (Tracking, Static Flicks, Static Switch, Dynamic Switch, Dynamic Switch Tracking, Dynamic Lock, Arcade), including 15 tracking exercises (constant-speed sweeps, popcorn, 360° sphere, 180° panorama, shrinking, approaching), Gridshot variants, Bardoz with per-flick analysis, Switch Track Verified / Switch Control.
- Easy / Normal / Hard levels plus user-saved custom modes with their own records.
- Scenario creator: plane, cylindrical and spherical (up to 360°) zones, time-based shrink/grow and approach/retreat, 7 maps with adjustable back wall, 1–6 targets, static or any tracking pattern, tap or tracking HP, shields (tracking or tap) with regen and a finishing window, distance progression, one-active-target mode, target lifetime; templates and shareable `AIMLITE1:` codes.
- Light, dark and gray themes (follows the system by default) and configurable target colors, including a colorblind preset.
- Sidebar with collapsible categories and search, a dedicated results screen (score, accuracy ring, record/average deltas, fixed-size chart), modal confirmations, rebindable hotkeys (Enter/R/E/Q, Esc pauses and resumes; aim is frozen during countdowns), built-in editor mode (rename, recategorize, calibrate levels) with JSON export, favorites, playlists (ordered queue with level, duration and repeats per item), copies of any built-in scenario.
- Video settings: shimmer-free mip-mapped grid texture (or lines/off), anisotropic filtering, render scale, MSAA. The creator shows a live preview with the spawn zone, grid nodes and progression limits.
- Run history, score/accuracy charts, record celebration, pause, countdowns, configurable synthesized sounds with spatial spawn cues, crosshair editor, FPS meter.

**Run:** open `index.html` in Chrome/Edge (internet needed for the Three.js CDN), or serve the folder (`python -m http.server`). GitHub Pages works out of the box.

**Extend:** `CLAUDE.md` documents the architecture and contracts so that Claude (or any assistant) can add scenarios, patterns, sounds or translations. Tests: `npm test`.

License: MIT.
