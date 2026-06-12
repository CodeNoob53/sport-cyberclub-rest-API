# Esports Club API

REST API для керування кіберспортивним клубом — курсова робота (тема 5, завдання 8).

## Стек

| Шар | Технологія |
|-----|-----------|
| Runtime | Node.js 20+ (ESM) |
| Framework | Express 5 |
| ORM | Prisma 6 (db pull, без міграцій) |
| База даних | MySQL 8.0 (`esports_club`) |
| Валідація | Celebrate + Joi |
| Документація | Swagger UI (`/api-docs`) |
| Безпека | Helmet, CORS, ролі MySQL (GRANT) |
| Фронтенд | Vite + vanilla JS + Chart.js |

## Структура

```
├── app.js                  # Express app: middleware, маршрути, SPA fallback
├── server.js               # Запуск, PORT з .env
├── db.js                   # Єдиний PrismaClient + BigInt.toJSON patch
├── prisma/schema.prisma    # Генерується через db pull (26 моделей)
├── src/
│   ├── controllers/        # Логіка запит → Prisma/SQL → відповідь
│   ├── routes/             # Express Router + Celebrate-валідація + Swagger JSDoc
│   ├── middleware/
│   │   ├── error.js        # Єдиний error handler (Celebrate/Prisma/SQL → HTTP)
│   │   └── dbForRole.js    # mysql2-пули для демо MySQL RBAC
│   ├── validation/         # Joi-схеми (players)
│   └── swagger.js          # swaggerJsdoc config
├── client/                 # Vite SPA
│   ├── index.html
│   ├── vite.config.js      # proxy /api → localhost:3000
│   └── src/
│       ├── main.js         # SPA router, api(), modal, toast
│       ├── style.css       # Темна esports-тема (CSS-змінні, Grid/Flex, clamp)
│       └── pages/          # dashboard, players, teams, matches, tournaments, reports
└── test.http               # REST Client — всі сценарії для демо §5
```

## Вимоги

- Node.js 20+
- MySQL 8.0 з розгорнутою БД `esports_club` (скрипти `db/`)
- npm

## Встановлення

```bash
# 1. Залежності
npm install

# 2. Змінні середовища
cp .env.example .env
# Відредагуйте .env: вкажіть DATABASE_URL і паролі ролей MySQL

# 3. Introspect БД → згенерувати Prisma Client
npm run db:pull
npm run db:generate

# 4. Залежності фронтенду
cd client && npm install && cd ..
```

## Запуск

### Розробка (два термінали)

```bash
# Термінал 1 — бекенд (з hot-reload)
npm run dev

# Термінал 2 — фронтенд (Vite dev server, порт 5173)
cd client && npx vite
```

Фронтенд доступний на `http://localhost:5173` — проксі `/api` → `http://localhost:3000`.

### Продакшн

```bash
cd client && npm run build && cd ..
npm start
```

Відкрийте `http://localhost:3000` — Express роздає зібраний `client/dist/`.

## Змінні середовища

Скопіюйте `.env.example` → `.env` і заповніть:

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

## API

Повна документація: `http://localhost:3000/api-docs` (Swagger UI).

### Основні ресурси

| Метод | Шлях | Опис |
|-------|------|------|
| `GET` | `/api/players` | Список гравців (пагінація, фільтр, сортування) |
| `GET` | `/api/players/:id` | Картка гравця (`vw_player_cards`) |
| `POST` | `/api/players` | Створити гравця |
| `PATCH` | `/api/players/:id` | Оновити гравця |
| `DELETE` | `/api/players/:id` | М'яке видалення |

Аналогічно для: `teams`, `organizations`, `disciplines`, `tournaments`, `matches`, `sponsors`, `sponsor-contracts`, `player-contracts`, `roster-memberships`, `tournament-participants`, `match-teams`, `match-maps`, `equipment`, `player-awards`, `external-accounts`, `staff`, `trainings`.

### Процедури

| Шлях | Процедура |
|------|-----------|
| `GET /api/teams/:id/roster` | `pr_team_roster` |
| `GET /api/teams/:id/stats` | `pr_team_statistics` |
| `GET /api/disciplines/:id/top-players` | `pr_top_players_by_discipline` |
| `POST /api/tournaments/results` | `pr_add_tournament_result` |
| `POST /api/trainings` | `pr_schedule_training` |

### Звіти (Views)

| Шлях | View |
|------|------|
| `GET /api/reports/standings` | `vw_team_standings` |
| `GET /api/reports/match-results` | `vw_match_results` |
| `GET /api/reports/achievements` | `vw_team_achievements` |
| `GET /api/reports/kda` | `match_players` |
| `GET /api/reports/player-cards` | `vw_player_cards` |

### Демо ролей MySQL (§4 RBAC)

```
GET /api/demo/role-check?role=admin          # 200 — доступ є
GET /api/demo/role-check?role=coach          # 403 — немає прав на sponsors
GET /api/demo/role-check?role=sponsor_manager # 200 — доступ є
```

### Коди помилок

| Код | Причина |
|-----|---------|
| 400 | Joi/Celebrate — невалідні дані; FK violation |
| 403 | MySQL GRANT — роль не має прав |
| 404 | Запис не знайдено (Prisma P2025) |
| 409 | Унікальність порушена (Prisma P2002) |
| 422 | Тригер `SIGNAL SQLSTATE '45000'` |
| 500 | Внутрішня помилка (деталі лише в логах) |

## Тестування

Файл `test.http` містить приклади всіх сценаріїв — відкрийте у VS Code з розширенням **REST Client**.

```
### Список гравців
GET http://localhost:3000/api/players?page=1&limit=5&sort=rating&order=desc

### Додати результат турніру (може спрацювати тригер → 422)
POST http://localhost:3000/api/tournaments/results
Content-Type: application/json

{ "participant_id": 1, "final_place": 1, "prize_earned": 5000 }
```

## npm scripts

| Команда | Дія |
|---------|-----|
| `npm run dev` | Запуск бекенду з `--watch` |
| `npm start` | Запуск бекенду (продакшн) |
| `npm run db:pull` | `prisma db pull` — оновити схему з БД |
| `npm run db:generate` | `prisma generate` — регенерувати клієнт |
| `npm run db:studio` | Prisma Studio на порту 5555 |
