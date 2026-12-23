# Обществознание / экономика: доклады, презентации и игры

| Папка | Что внутри |
|---|---|
| `GermanyReport/` | Доклад и презентация «Социальная и экономическая модель Германии», источники |
| `EuropeReport/` | Доклад и презентация «Единая Европа: трудности формирования, успехи и перспективы», источники |
| `DungeonProgress3D/` | **Новая 3D-версия** турнира о Германии: три арены (Альпы, порт Гамбурга, Берлин), 3D-герои, боты, режим зрителя |
| `DungeonProgress/` | Онлайн PvP-турнир до 20 игроков (вопросы по Германии) |
| `PetEvolution/` | Игра с питомцем и боссами: соло или онлайн-гонка до 20 игроков (вопросы по ЕС) |
| `DungeonProgressFantasy/` | Та же игра Dungeon Progress в стиле эпического фэнтези – «Сага о Перевале» (горы, руины, рыцари в мифриле) |
| `PetEvolution2/` | Та же игра Pet Evolution в другом стиле – «Бумажный кукольный театр» |

Версии 2 отличаются только оформлением: правила, вопросы и сервер те же.

## Быстрый запуск игры

```
cd DungeonProgress   # или PetEvolution
npm install
npm start
```
Откройте `http://localhost:3000`. Подробности – в README.md внутри папки каждой игры.

## Размещение в интернете (Render, бесплатно)

Создайте на https://render.com два сервиса **New → Web Service** из этого репозитория:

| Поле | Dungeon Progress | Pet Evolution |
|---|---|---|
| Root Directory | `DungeonProgress` (или `DungeonProgress3D`, `DungeonProgressFantasy`) | `PetEvolution` (или `PetEvolution2`) |
| Runtime | Node | Node |
| Build Command | `npm install` | `npm install` |
| Start Command | `npm start` | `npm start` |
| Instance Type | Free | Free |

Бесплатный сервис засыпает после 15 минут без посетителей – откройте ссылку за пару минут до занятия.
