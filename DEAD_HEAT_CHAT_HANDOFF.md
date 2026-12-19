# DEAD HEAT — передача проекта между чатами

> **Назначение:** этот файл — стартовая точка для любого нового чата, продолжающего разработку Dead Heat. Он должен позволить подхватить работу без повторного сбора уже известных требований и без потери технического контекста.
>
> **Последнее подтверждённое обновление:** 19.12.2026  
> **Репозиторий:** `ryitth/ryitth.github.io`  
> **Рабочая ветка:** `deadheat/phase-1-audit`  
> **Последний подтверждённый commit с изменениями backend-кода:** `5dcc34f95abd28d0a1755bcc87989eb84a468c4e`

## 1. Суть проекта и конечная цель

Dead Heat — одна игра и один игровой мир, а не отдельные несвязанные версии для сайта и Telegram.

Главная техническая цель: **один игрок — один серверный аккаунт — один playerId — единый профиль, прогресс, инвентарь, баланс, покупки, достижения и результаты**, доступные с любого поддерживаемого устройства и клиента.

Игрок должен иметь возможность начать игру на компьютере, продолжить на телефоне или в Telegram Mini App, а позднее — на других совместимых платформах, не теряя данные и не создавая второй аккаунт.

Сервер является источником истины для подтверждённого состояния. Браузер, Telegram Mini App, PWA и будущие приложения — разные клиенты одного сервиса. Локальное хранилище допускается как кэш, но не как главный источник баланса, покупок или прогресса.

## 2. Как работать с владельцем проекта

- Общаться на русском, доброжелательно и по делу.
- Владелец — идеолог проекта; ассистент должен брать на себя анализ, планирование и практическую реализацию, где это возможно.
- Не перегружать техническими подробностями. Пользователь просит простые объяснения и небольшие конкретные шаги.
- Когда нужен терминал, давать **один небольшой блок команд за раз**, указывать, что это Ubuntu/WSL или Windows PowerShell, и кратко объяснять назначение.
- Не использовать `exit` в командах для пользовательского терминала.
- Не просить повторно сведения, которые уже зафиксированы в этом документе или репозитории.
- Не просить вставлять в чат пароли, API keys, bot tokens, приватные ключи, cookies и другие секреты. Объяснять безопасное локальное добавление секретов.
- Если есть возможность выполнить безопасную работу непосредственно через GitHub-инструменты, не перекладывать её без причины на пользователя.
- Не обещать фоновой работы или результата «позже». Выполнять доступную часть сейчас и честно фиксировать ограничения.

## 3. Неприкосновенные правила безопасности

Без отдельного прямого разрешения владельца **не выполнять** следующие действия:

1. Не публиковать изменения в `main`, не сливать рабочую ветку и не выпускать production-релиз.
2. Не выполнять `cf deploy`, не создавать удалённую D1 и не переключать production на новый backend.
3. Не менять production Firebase Rules, production RTDB, опубликованный сайт, платёжные настройки или реальные пользовательские данные.
4. Не удалять legacy-профили, сохранения, CloudStorage-ключи, историю матчей, покупки или записи финансового журнала.
5. Не объединять профили и не суммировать балансы автоматически. При конфликте источников остановиться, показать расхождение и согласовать решение.
6. Не доверять переданным клиентом `playerId`, Telegram `initDataUnsafe`, имени игрока, email-тексту или другим неподтверждённым полям как доказательству личности.
7. Не создавать публичный endpoint, который позволяет клиенту выбрать чужой playerId или создать аккаунт без серверной проверки подлинности.
8. Не начислять деньги, валюту, покупки, награды или результаты по одному лишь заявлению клиента.

Перед изменениями production-данных должны существовать проверенная резервная копия, доказанная процедура восстановления на отдельной копии и отдельное согласование владельца.

Откат Git-кода и откат базы данных — разные процедуры.

## 4. Источники истины и документы

Перед изменениями сверять фактическое состояние с текущей рабочей веткой GitHub. Текущий HEAD всегда получать заново из GitHub; указанный выше SHA — последняя подтверждённая точка изменения backend-кода на момент записи, а не гарантированно текущий HEAD. Не считать старое сообщение чата более актуальным, чем свежий код, commit и успешные CI результаты.

Порядок чтения для нового чата:

1. **Этот файл — `DEAD_HEAT_CHAT_HANDOFF.md`:** краткий текущий статус, ограничения и точка продолжения.
2. **`DEAD_HEAT_REQUIREMENTS.md`:** утверждённые требования к игре и продукту.
3. **`DEAD_HEAT_DATABASE_DESIGN.md`:** проектируемая серверная архитектура и схема данных.
4. **`DEAD_HEAT_WORKLOG.md`:** подробная хронология выполненных работ, проверок, решений и ограничений.
5. **`DEAD_HEAT_AUDIT_PHASE_1.md`:** результаты статического аудита исходного legacy-клиента и риски миграции.
6. **`DEAD_HEAT_AUTH_DESIGN.md`:** проект входа через Firebase Authentication и Telegram, контракт API, безопасная привязка identity, требования к сессиям и тест-план.
7. **`DEAD_HEAT_RESTORE_TEST_GUIDE.md` и `restore_backup_to_local_emulator.py`:** безопасная процедура проверки резервной копии на локальном эмуляторе.

Все документы и исходники читать именно из ветки `deadheat/phase-1-audit`, если владелец не указал иное.

## 5. Текущее окружение и Git

Подтверждённое рабочее окружение владельца:
- Windows 10 с WSL2 Ubuntu 24.04.
- Локальный репозиторий: `/home/vovus/projects/DeadHeat` (в Ubuntu: `~/projects/DeadHeat`).
- Node.js 26.x, npm 11.x, Cloudflare CLI `cf` 1.2.0.
- Backend находится в каталоге `backend/`.
- Основная рабочая ветка: `deadheat/phase-1-audit`.
- Стабильная опубликованная версия находится в `main`; рабочая ветка не должна автоматически сливаться в неё.

Последний подтверждённый backend-code commit:
- Commit: 5dcc34f95abd28d0a1755bcc87989eb84a468c4e — formatter output для HTTP API и тестов.
- GitHub Actions Worker workflow №26, run 50527230902, для этого commit завершился **success**: dependencies, formatting/lint/types, Worker + D1 integration tests и build без deployment.
- Локальная Ubuntu-проверка владельца на том же состоянии: npm run format, npm run check, npm test и npm run build — успешно; 6 test files, **40/40 tests passed**.
- Formatter output зафиксирован в 5dcc34f; push в deadheat/phase-1-audit прошёл успешно.
- Предыдущий commit 95e8b30 исправил stream chunk validation без instanceof; formatter output затем вошёл в 5dcc34f.
- Build выполнялся **без deployment**. main, опубликованный сайт, remote D1, production Firebase/RTDB/Rules, платежи и реальные данные игроков не менялись.
- Локальные formatter backups сохранены в stash владельца и не применялись/не удалялись. После docs-only commits локальной копии потребуется git pull --ff-only origin deadheat/phase-1-audit.


## 6. Архитектура и статус backend

Предварительно выбранный прототипный стек:
- Cloudflare Workers — HTTP API;
- Cloudflare D1 — реляционные данные;
- Durable Objects — возможная основа для координации живых матчей/состояния, когда до этого дойдёт этап;
- Firebase Authentication — подтверждение входа на сайте после включения/настройки проекта;
- Telegram Mini App — подтверждение Telegram identity через проверку подписанного исходного `initData` на сервере.

Это план архитектуры, а не заявление о том, что все сервисы подключены. Проверять актуальность и совместимость зависимостей перед реализацией.

### Что уже реализовано

- Отдельный Worker package в backend/, начальная D1-схема и последовательные миграции.
- Миграция 0002_expand_identity_providers.sql расширяет поддерживаемые provider slugs.
- Диагностические маршруты GET / и GET /api/health.
- backend/src/account.ts: безопасный bootstrap игрока только по подтверждённой сервером identity; повторный вход сохраняет существующее состояние.
- backend/src/auth/firebase.ts: Firebase ID token verifier (RS256, Google x509 signature, claims и certificate cache).
- backend/src/auth/telegram.ts: Telegram raw initData verifier (HMAC-SHA256, duplicate-key rejection, auth_date и verified user ID).
- backend/migrations/0003_player_sessions.sql и backend/src/auth/session.ts: opaque tokens, только SHA-256 hashes в D1, access guard, refresh rotation/CAS/replay handling, idle/absolute expiry, logout и revoke-all.
- backend/src/auth/http.ts: HTTP adapter с маршрутами:
  - POST /api/auth/firebase — проверка Firebase ID token, bootstrap account, web session и защищённые cookies;
  - POST /api/auth/telegram — проверка исходного Telegram initData и Telegram session;
  - POST /api/auth/refresh — web refresh через HttpOnly cookie + CSRF, Telegram refresh через JSON transport;
  - POST /api/auth/logout и POST /api/auth/logout-all — отзыв текущей/всех сессий игрока;
  - GET /api/me — read-only профиль, прогресс и кошелёк только игрока из серверной сессии.
- backend/src/index.ts вызывает auth adapter; backend/cloudflare.config.ts содержит bindings Firebase Project ID, Telegram secret и allowlisted origins.
- HTTP adapter проверяет точный Origin allowlist, CORS preflight, размер/тип JSON body, ограничения методов, cookies __Host-dh_refresh / __Host-dh_csrf, CSRF cookie/header/hash и разделяет web/Telegram refresh transports.
- backend/test/auth/ и account tests покрывают provider verifiers, account bootstrap, session service и HTTP routes на локальной D1 без production credentials.

### Что ещё не реализовано или не подтверждено

- Rate limiting / abuse protection для auth endpoints — **обязательный следующий backend hardening step** до внешнего открытия API.
- Identity linking: явное связывание Firebase и Telegram identities одного игрока; автоматического merge нет.
- Клиентский browser flow (Firebase SDK, cookie refresh lifecycle, single-flight и правильный same-site deployment).
- Telegram Mini App client adapter с runtime проверкой SecureStorage; fallback в менее защищённые хранилища запрещён.
- Настоящие Firebase Project ID и Firebase Authentication settings не настроены; FIREBASE_PROJECT_ID сейчас placeholder not-configured.
- TELEGRAM_BOT_TOKEN secret не добавлен; реальные credentials в чат не передавались.
- Production Origin allowlist и доменная схема не определены. Browser cookie design предполагает same-site frontend/API; не ослаблять SameSite=Strict до выбора и проверки домена.
- End-to-end тесты в реальном браузере и Telegram Mini App ещё не выполнены.
- Legacy client, платежи, state-changing game APIs, Durable Objects и production deployment не подключены.

Важно: прохождение локальных тестов и CI подтверждает Worker prototype на локальной D1, но не реальную аутентификацию с production credentials, не полноценное browser/Telegram client behavior и не готовность к public launch.


## 7. Последние подтверждённые проверки

На локальной Ubuntu-копии владельца после синхронизации с backend commit 5dcc34f95abd28d0a1755bcc87989eb84a468c4e выполнены:
- npm run format — success;
- npm run check — все 19 файлов корректно отформатированы, lint/typecheck без warnings/errors;
- npm test — **40/40 tests passed** в 6 test files;
- npm run build — Worker build success, deployment не выполнялся.

GitHub Actions Worker workflow №26, run 50527230902, для commit 5dcc34f завершился **success**. В полном workflow прошли install, formatting/lint/type checks, Worker + D1 integration tests и build without deployment.

Во время локальных тестов Wrangler предупреждал, что TELEGRAM_BOT_TOKEN не задан в test environment. Это предупреждение ожидаемо для fixture-based tests: тесты завершились успешно и реальный токен не требуется. Firebase project ID также остаётся placeholder для реального окружения.

Эти проверки не подтверждают:
- настоящую проверку Firebase ID token через пользовательский Firebase project;
- настоящий Telegram login с bot token;
- browser cookie/CSRF flow в живом браузере и фактическую схему frontend/API доменов;
- Telegram SecureStorage на устройстве;
- защиту от brute force / request floods (rate limiting пока не реализован);
- payments, Durable Objects, legacy migration или production operation.


## 8. Legacy-клиент и данные игроков

Статический аудит текущего legacy `index.html` подтвердил:
- браузерное сохранение использует `localStorage["zomdash_v2"]`;
- Telegram CloudStorage хранит профиль в ключах `zd_meta` и `zd_c*`;
- legacy клиент может использовать Firebase RTDB напрямую через REST;
- клиентский код сам меняет валюту, магазин, награды, ставки и результаты матчей;
- полноценного Firebase Authentication flow в проверенном `index.html` не обнаружено;
- чтение `Telegram.WebApp.initDataUnsafe.user` не является достаточной серверной аутентификацией;
- один человек может иметь разные старые pid и разные/устаревшие локальные состояния.

Владелец ранее подтвердил, что логически существовало два профиля (в том числе PC LOOK и Telegram BOBBY) и, насколько известно, он не переключался между профилями с разных платформ. Это полезная гипотеза для будущей миграции, но она **не доказывает**, что две записи можно автоматически слить. Соответствие старых профилей новому аккаунту ещё не утверждено.

Правило: сначала безопасный preview/dry-run, сверка источников и явное решение по конфликтам. Не складывать балансы и не удалять оригиналы автоматически.

## 9. Резервные копии и границы текущих доказательств

В worklog зафиксированы:
- ежедневный read-only backup Firebase RTDB;
- архив от 17.12.2026: `deadheat-rtdb-20261217T031735Z.json.gz`;
- SHA-256: `1ee6028b048ad4a821861fb1c6a1a44091df61c624be74a92d56b62d5acc4ffd`;
- gzip и JSON архива прошли проверку;
- по текущей сводке проекта архив неоднократно восстанавливался и проверялся read-back в **локальном RTDB Emulator**, не в production.

Это не означает, что резервирование, свежесть ежедневного архива или восстановление production проверены сегодня. Перед любой реальной миграцией снова проверить актуальность backup и процедуру восстановления. Никогда не проводить restore поверх production ради теста.

## 10. Текущая точка: локальный HTTP auth API реализован и CI подтверждён (19.12.2026)

На backend branch deadheat/phase-1-audit реализованы и прошли проверки:
- Firebase ID token и Telegram initData verifiers;
- account bootstrap по проверенной identity без сброса существующего player state;
- D1 session migration и session service;
- HTTP login для Firebase/Telegram, refresh, logout, logout-all и read-only GET /api/me;
- browser refresh-cookie + CSRF cookie/header/hash + exact Origin/CORS checks;
- раздельные refresh transports: web refresh token не выдаётся в JSON и не принимается в Telegram JSON flow; Telegram refresh token передаётся только соответствующему клиентскому потоку;
- проверка размера/type JSON body, Cache-Control: no-store и безопасные JSON errors;
- локальные 40/40 тестов, format, lint/types и Worker build;
- GitHub Actions Worker workflow №26, run 50527230902 — success на commit 5dcc34f95abd28d0a1755bcc87989eb84a468c4e.

**Что это доказывает:** HTTP prototype работает в CI и на локальной D1 с test verifiers/fixtures. Он не развёрнут и не использует настоящие Firebase/Telegram credentials.

**Что ещё нельзя считать готовым:** rate limiting / abuse protection, production Origin config, реальный браузерный cookie flow, Telegram SecureStorage adapter, identity linking, игровые state-changing APIs и миграция legacy data.

**Настройки провайдеров:** Firebase Project ID пока placeholder; Firebase Authentication не включён/не проверен. Telegram Bot Token отсутствует. Реальные credentials владельцу нужно будет безопасно настроить локально в соответствующих secrets/settings; передавать их в чат не требуется.

**Границы:** main, опубликованный сайт, remote D1, production Firebase/RTDB/Rules, платежи и реальные данные игроков не менялись. cf deploy не выполнялся. Все изменения — только в deadheat/phase-1-audit.

## 11. Что делать дальше — дорожная карта

Пункты ниже — порядок работы, а не разрешение немедленно менять production.

### Ближайший этап: backend security hardening

1. Добавить rate limiting / abuse protection для Firebase login, Telegram login, refresh и чувствительных auth endpoints. Выбрать механизм, подходящий Cloudflare Workers и тестируемый на локальном прототипе; не считать CORS заменой rate limiting.
2. Уточнить политику для Origin-less requests, доверенные origins и реальную same-site схему frontend/API. Production origins пока не задавать выдуманными значениями.
3. Провести отдельный security review login/refresh/logout поведения, включая повторную отправку refresh, access expiry и обработку ошибок.
4. Усилить интеграционные тесты на malformed requests, oversized body, duplicate cookies, client-type mismatch, origin rejection, no-store и отсутствие выдачи чужого playerId.
5. Не открывать auth API внешним пользователям до выполнения предыдущих пунктов.

### Следующие этапы

- Реальный тест Firebase sign-in после отдельной настройки Firebase Project ID и provider settings.
- Telegram Mini App client flow с runtime проверкой SecureStorage (без небезопасного fallback).
- Browser client flow после выбора same-site deployment topology.
- Явная привязка нескольких проверенных identity к одному playerId.
- Legacy migration preview/dry-run с журналом, source marker, checksum/revision; ручное разрешение конфликтов.
- Перенос профильных, игровых и экономических операций на сервер с идемпотентностью.
- Серверные платежи, матчи, settlement, защита от повторной выплаты.
- Регрессионное тестирование и только затем отдельное согласование публикации.

Критерий финальной цели: игрок входит на любой поддерживаемой платформе и получает тот же playerId, профиль и подтверждённое состояние; покупки и награды не теряются и не выдаются дважды; старые данные мигрированы без потерь и без автоматического удвоения ценностей.


## 12. Процедура передачи между чатами

При каждом существенном результате текущий чат должен:
1. Проверить фактический код и результаты команд/CI.
2. Обновить этот handoff: HEAD, этап, изменённые файлы, тесты, доказанные ограничения, следующий шаг.
3. Дополнить `DEAD_HEAT_WORKLOG.md` хронологической записью.
4. Убедиться, что изменения сохранены в рабочей ветке, и сообщить владельцу, требуется ли локальный pull.
5. В конце чата дать короткий статус: где остановились и что будет первым следующим действием.

Новый чат должен сначала прочитать этот handoff и указанные основные документы, проверить текущий HEAD/CI и только затем продолжать работу. Не начинать этап заново и не повторять вопросы, на которые уже есть ответ.

---

## 13. Готовая инструкция для нового чата (скопировать и отправить)

```text
Продолжаем разработку моего проекта Dead Heat. Считай это продолжением уже идущей работы, а не новым проектом.

Сначала открой и внимательно прочитай DEAD_HEAT_CHAT_HANDOFF.md из GitHub:
https://github.com/ryitth/ryitth.github.io/blob/deadheat/phase-1-audit/DEAD_HEAT_CHAT_HANDOFF.md

Репозиторий: ryitth/ryitth.github.io
Рабочая ветка: deadheat/phase-1-audit

Затем проверь актуальный HEAD ветки и результаты GitHub Actions. Прочитай также DEAD_HEAT_REQUIREMENTS.md, DEAD_HEAT_DATABASE_DESIGN.md, DEAD_HEAT_AUTH_DESIGN.md, DEAD_HEAT_SESSION_DESIGN.md, DEAD_HEAT_WORKLOG.md и DEAD_HEAT_AUDIT_PHASE_1.md. Если требуется, открой конкретные исходники, о которых говорит handoff.

Твоя задача — органично продолжить работу с последней подтверждённой точки, вести проект до конечной цели и самостоятельно поддерживать handoff и worklog после каждого существенного этапа.

Соблюдай мои правила: отвечай по-русски, объясняй просто и коротко, не заваливай технической информацией, давай по одному небольшому блоку команд. Не спрашивай повторно то, что уже известно. Не проси секреты в чат.

Не меняй main, не делай deploy, не создавай удалённые базы, не меняй production Firebase/Rules/платежи и не трогай реальные данные игроков без моего отдельного прямого разрешения. Не объединяй профили и балансы автоматически.

Сначала кратко сообщи, что прочитал, где мы находимся, что уже доказано тестами и какой следующий безопасный шаг. Не начинай следующий этап, пока не проверишь актуальное состояние репозитория.
```
