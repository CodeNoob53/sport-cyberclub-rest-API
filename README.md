# Esports Club API

![Node.js](https://img.shields.io/badge/Node.js-20+-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?logo=mysql&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Chart.js](https://img.shields.io/badge/Chart.js-4-FF6384?logo=chartdotjs&logoColor=white)
![Swagger](https://img.shields.io/badge/Swagger-UI-85EA2D?logo=swagger&logoColor=black)

REST API та веб-клієнт для керування кіберспортивним клубом — курсова робота (тема 5, завдання 8).

Бекенд покриває повний CRUD для 26 таблиць, виклики 5 збережених процедур, 5 аналітичних представлень і демонстрацію ролей MySQL (GRANT/REVOKE). Фронтенд — темна SPA на Vite + vanilla JS з Chart.js-звітами.

---

## Стек

| Шар | Технологія |
|-----|-----------|
| Runtime | Node.js 20+ (ESM, `import`/`export`) |
| Framework | Express 5 |
| ORM | Prisma 6 (introspect, без міграцій) |
| База даних | MySQL 8.0 — 26 таблиць, 5 процедур, 19 тригерів, 5 views |
| Валідація | Celebrate + Joi |
| Документація | swagger-jsdoc + swagger-ui-express (`/api-docs`) |
| Безпека | Helmet, CORS, ролі MySQL (GRANT) через mysql2-пули |
| Фронтенд | Vite 6 + vanilla JS + Chart.js 4 |
| CSS | Vanilla CSS (змінні, Grid/Flex, `clamp()`, `prefers-color-scheme`) |
| Іконки | Lucide |

---

## Фронтенд

SPA без фреймворків — зібраний Vite і роздається Express через `express.static('client/dist')`.

**Сторінки:**

| Сторінка | Зміст |
|----------|-------|
| **Дашборд** | Статистика (гравці / команди / турніри / матчі), картки останніх гравців, таблиця матчів |
| **Гравці** | Картки з аватаром-ініціалами, ніком, рейтингом, національністю; фільтр + пагінація; модальна форма CRUD; детальна картка з `vw_player_cards` |
| **Команди** | Картки з логотипом-ініціалами, дисципліною, статусом; модальні вікна складу (`pr_team_roster`) та статистики (`pr_team_statistics`) |
| **Матчі** | Таблиця з фільтром за турніром і статусом; деталі матчу — мапи і рахунки |
| **Турніри** | Таблиця; форма CRUD; кнопка «Додати результат» → `pr_add_tournament_result` |
| **Звіти** | 4 вкладки з Chart.js-графіками: рейтинг команд (bar + bar), KDA гравців (bar + radar), результати матчів (doughnut), досягнення (pie) + таблиці під кожним графіком |

**Візуальний стиль:**
- Темна esports-тема (`--bg: #0d0e14`, акцент `#00e5a0`)
- `prefers-color-scheme: light` — автоматична світла тема
- Адаптив: повний desktop / мобільний (sidebar згортається до 60px)
- Картки гравців і команд з hover-ефектом, бейджі статусів, медалі 🥇🥈🥉, KDA-чіпи

---

## Структура проекту

```
├── app.js                    # Express: middleware, маршрути, SPA fallback
├── server.js                 # Точка входу, PORT з .env
├── db.js                     # Єдиний PrismaClient + BigInt.toJSON patch
├── test.http                 # REST Client — всі сценарії для демо §5
├── prisma/
│   └── schema.prisma         # Генерується через db pull (26 моделей)
├── src/
│   ├── controllers/          # req → Prisma / $queryRaw → res
│   ├── routes/               # Router + Celebrate + Swagger JSDoc
│   ├── validation/           # Joi-схеми
│   ├── middleware/
│   │   ├── error.js          # Celebrate / Prisma / SQL → HTTP-коди
│   │   └── dbForRole.js      # mysql2-пули для RBAC-демо
│   └── swagger.js
└── client/                   # Vite SPA
    ├── index.html
    ├── vite.config.js        # proxy /api → localhost:3000
    └── src/
        ├── main.js           # SPA router, api(), openModal, showToast
        ├── style.css         # Темна тема, Grid/Flex, clamp(), prefers-color-scheme
        └── pages/            # dashboard.js, players.js, teams.js,
                              # matches.js, tournaments.js, reports.js
```

---

## Вимоги

- Node.js 20+
- MySQL 8.0 з розгорнутою БД `esports_club`
- npm

---

## Встановлення

**PowerShell (Windows):**
```powershell
# 1. Залежності бекенду
npm install

# 2. Змінні середовища
copy .env.example .env
# Заповніть DATABASE_URL і ROLE_*_PASS (паролі з db/04_access_rights.sql)

# 3. Introspect БД → Prisma Client
npm run db:pull
npm run db:generate

# 4. Залежності фронтенду  (з кореня проекту app\)
cd client; npm install; cd ..
```

**bash / macOS / Linux:**
```bash
npm install
cp .env.example .env
npm run db:pull && npm run db:generate
cd client && npm install && cd ..
```

---

## Запуск

### Розробка

**PowerShell (Windows):**
```powershell
# Термінал 1 — бекенд (з --watch)
npm run dev

# Термінал 2 — Vite dev server (порт 5173, проксі /api → 3000)
cd client; npx vite
```

**bash:**
```bash
npm run dev          # термінал 1
cd client && npx vite  # термінал 2
```

Відкрийте `http://localhost:5173`.

### Продакшн

**PowerShell (Windows):**
```powershell
cd client; npm run build; cd ..
npm start
```

**bash:**
```bash
cd client && npm run build && cd ..
npm start
```

Відкрийте `http://localhost:3000` — Express роздає `client/dist/`.

---

## Змінні середовища

| Змінна | Опис |
|--------|------|
| `DATABASE_URL` | `mysql://root:password@localhost:3306/esports_club` |
| `PORT` | Порт бекенду (за замовчуванням `3000`) |
| `DB_HOST` / `DB_PORT` / `DB_NAME` | Параметри для mysql2-пулів ролей |
| `ROLE_ADMIN_PASS` | Пароль `esports_admin`@localhost |
| `ROLE_MANAGER_PASS` | Пароль `esports_team_manager`@localhost |
| `ROLE_COACH_PASS` | Пароль `esports_coach`@localhost |
| `ROLE_ANALYST_PASS` | Пароль `esports_analyst`@localhost |
| `ROLE_SPONSOR_PASS` | Пароль `esports_sponsor_manager`@localhost |
| `ROLE_PLAYER_PASS` | Пароль `esports_player`@localhost |
| `ROLE_VIEWER_PASS` | Пароль `esports_viewer`@localhost |

> Паролі відповідають `db/04_access_rights.sql`.

---

## API

Повна інтерактивна документація: `http://localhost:3000/api-docs`

### CRUD-ресурси

`GET / POST / PATCH / DELETE` для кожного з ресурсів:

`players` · `teams` · `organizations` · `disciplines` · `tournaments` · `matches` · `sponsors` · `sponsor-contracts` · `player-contracts` · `roster-memberships` · `tournament-participants` · `match-teams` · `match-maps` · `equipment` · `player-awards` · `external-accounts` · `staff` · `trainings`

Усі списки підтримують `?page=&limit=&sort=&order=` та ресурсо-специфічні фільтри. М'яке видалення (`deleted_at`).

### Збережені процедури

| Ендпоінт | Процедура |
|----------|-----------|
| `GET /api/teams/:id/roster` | `pr_team_roster` |
| `GET /api/teams/:id/stats` | `pr_team_statistics` |
| `GET /api/disciplines/:id/top-players?limit=` | `pr_top_players_by_discipline` |
| `POST /api/tournaments/results` | `pr_add_tournament_result` |
| `POST /api/trainings` | `pr_schedule_training` |

### Звіти (Views)

| Ендпоінт | View |
|----------|------|
| `GET /api/reports/standings?team_id=` | `vw_team_standings` |
| `GET /api/reports/match-results?tournament=&limit=` | `vw_match_results` |
| `GET /api/reports/achievements?team_id=` | `vw_team_achievements` |
| `GET /api/reports/kda?player_id=&limit=` | `match_players` |
| `GET /api/reports/player-cards?limit=` | `vw_player_cards` |

### Демо MySQL RBAC (§4)

```
GET /api/demo/role-check?role=admin           → 200 (має доступ до sponsors)
GET /api/demo/role-check?role=coach           → 403 (ER_TABLEACCESS_DENIED)
GET /api/demo/role-check?role=sponsor_manager → 200
GET /api/demo/role-check?role=viewer          → 403
```

### Коди відповідей

| Код | Причина |
|-----|---------|
| 400 | Невалідні дані (Joi) або FK violation (Prisma P2003) |
| 403 | MySQL GRANT — роль не має прав |
| 404 | Не знайдено (Prisma P2025) |
| 409 | Порушення унікальності (Prisma P2002) |
| 422 | Тригер `SIGNAL SQLSTATE '45000'` |
| 500 | Внутрішня помилка (деталі лише в логах) |

Формат помилки завжди: `{ "error": "повідомлення" }`

---

## Тестування

Файл `test.http` — відкрийте у VS Code з розширенням [REST Client](https://marketplace.visualstudio.com/items?itemName=humao.rest-client).

Покриває: CRUD, всі 5 процедур, всі 5 views, RBAC-демо, приклади помилок 400 / 404 / 409 / 422.

---

## npm scripts

| Команда | Дія |
|---------|-----|
| `npm run dev` | Бекенд з `--watch` |
| `npm start` | Бекенд (продакшн) |
| `npm run db:pull` | `prisma db pull` — оновити схему з БД |
| `npm run db:generate` | `prisma generate` — регенерувати клієнт |
| `npm run db:studio` | Prisma Studio на порту 5555 |
