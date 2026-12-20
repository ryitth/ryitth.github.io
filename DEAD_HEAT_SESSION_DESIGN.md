# DEAD HEAT — проектирование серверных пользовательских сессий

**Статус на 20.12.2026:** D1 migration, session service, локальный HTTP auth adapter и базовый Cloudflare auth rate limiting реализованы в изолированной рабочей ветке. Локальные 41/41 tests и GitHub Actions Worker run №28 прошли. Клиентские cookie/SecureStorage flows и production integration ещё не готовы. Rate limiting остаётся приблизительным IP-based барьером, а не строгим глобальным лимитом. Перед production обязательны отдельная проверка, полноценное тестирование и разрешение владельца.  
**Дата:** 19.12.2026  
**Рабочая ветка:** `deadheat/phase-1-audit`  
**Связанные документы:** `DEAD_HEAT_AUTH_DESIGN.md`, `DEAD_HEAT_DATABASE_DESIGN.md`, `DEAD_HEAT_REQUIREMENTS.md`

## 1. Зачем нужны application sessions

Firebase ID token и Telegram Mini App initData подтверждают внешнюю identity при входе. Это не должны быть постоянные игровые ключи, которыми клиент пользуется бесконечно.

После успешной проверки внешнего credential Worker:
1. получает подтверждённую identity;
2. находит или создаёт единый серверный `playerId`;
3. создаёт собственную сессию Dead Heat;
4. дальше проверяет сессию Dead Heat, а не просит клиента присылать `playerId` или повторно использовать старое initData.

Сессия связывает конкретный клиентский вход с серверным игроком. Один игрок может иметь несколько независимых сессий: например, браузер на ПК, браузер на телефоне и Telegram Mini App. Отзыв одной сессии не должен автоматически отзывать остальные.

## 2. Предлагаемая модель токенов

Используются два независимых непрозрачных случайных секрета:

| Токен | Назначение | Начальный срок |
|---|---|---:|
| Access token | Обычные API-запросы через `Authorization: Bearer` | 15 минут |
| Refresh token | Получение новой пары токенов | 30 дней бездействия |

Дополнительно у каждой сессии есть абсолютный предел жизни — **90 дней** с момента создания. Успешное обновление продлевает 30-дневное окно бездействия, но никогда не переносит абсолютный предел.

Сроки — начальные значения прототипа, а не неизменяемые бизнес-правила. Они должны быть вынесены в конфигурацию и подтверждены тестами. По истечении абсолютного срока пользователь проходит обычную проверку провайдера заново.

### Генерация и хранение

- Каждый токен генерируется сервером с помощью Web Crypto CSPRNG: 32 случайных байта (256 бит), затем Base64URL-кодирование.
- Access и refresh token не являются JWT и не содержат playerId, provider subject, email или другие данные.
- В D1 сохраняются только SHA-256-хэши токенов, никогда не исходные значения.
- Сами секреты показываются клиенту только при выдаче/ротации по HTTPS; в URL, логах, аналитике и сообщениях об ошибке они не попадают.
- Для сравнения входного токена сервер вычисляет его hash и ищет запись по уникальному hash.
- Сессионный `session_id` — отдельный UUID, не bearer-секрет и не доказательство авторизации.

Никакое игровое API не принимает переданный клиентом `playerId` как замену access token.

## 3. Таблица D1

Для первого прототипа предлагается одна таблица `player_sessions` с текущей парой хэшей и одним предыдущим refresh hash для обнаружения непосредственного повтора.

Планируемые поля:

| Поле | Назначение |
|---|---|
| `session_id` | Серверный UUID сессии, primary key |
| `player_id` | Владелец сессии, FK на `players` |
| `client_type` | Тип клиента: `web`, `telegram`, `pwa`, `native` |
| `auth_provider` | Способ первоначальной проверки identity, например `firebase` или `telegram`; без provider subject |
| `created_at` | Время создания, Unix milliseconds UTC |
| `last_refreshed_at` | Последнее успешное обновление токенов |
| `idle_expires_at` | Срок окончания при бездействии |
| `absolute_expires_at` | Неизменяемый абсолютный предел |
| `access_token_hash` | SHA-256 текущего access token, UNIQUE |
| `access_expires_at` | Срок текущего access token |
| `refresh_token_hash` | SHA-256 текущего refresh token, UNIQUE |
| `previous_refresh_token_hash` | Hash предыдущего refresh token для выявления повторного использования |
| `generation` | Счётчик успешных ротаций |
| `csrf_token_hash` | Hash CSRF-токена для browser-cookie flow; nullable для клиентов без cookie |
| `revoked_at` | Время отзыва; NULL означает, что отзыв не выполнялся |
| `revoke_reason` | Внутренняя причина отзыва, без секретов |

Ожидаемые ограничения и индексы:
- FK `player_id` на `players`;
- `UNIQUE` для `access_token_hash` и `refresh_token_hash`;
- индекс по `player_id` для списка и отзыва сессий игрока;
- индекс по срокам `idle_expires_at` / `absolute_expires_at` для последующей очистки;
- CHECK для `client_type`, неотрицательного `generation` и корректной последовательности времён.

`client_type` — только диагностическая метка, присланная клиентом и ограниченная allowlist. Она не предоставляет прав и не доказывает, что запрос действительно пришёл из Telegram, PWA или native-приложения.

Не сохранять IP-адрес, полный User-Agent или аппаратный fingerprint как обязательную часть аутентификации. Смена сети/устройства не должна сама по себе ломать вход, а избыточный сбор таких данных не нужен прототипу.

## 4. Проверка access token

Для каждого защищённого запроса Worker:
1. требует ровно один корректный заголовок `Authorization: Bearer <token>`;
2. проверяет формат и предельную длину токена;
3. вычисляет SHA-256;
4. находит активную сессию по `access_token_hash`;
5. проверяет `access_expires_at`, `idle_expires_at`, `absolute_expires_at`, `revoked_at IS NULL`;
6. проверяет, что связанный `players.status = 'active'`;
7. берёт `player_id` только из найденной строки D1 и передаёт его дальше как серверный auth context.

Никакой профиль или игровой объект не ищется по произвольному playerId из тела или query string.

Обычный API-запрос не обновляет `last_refreshed_at` и не пишет в D1 каждый раз. Продление окна бездействия происходит при успешном refresh, чтобы не создавать запись на каждом игровом действии.

## 5. Ротация refresh token и защита от повторного использования

Каждый успешный refresh выпускает новый access token и новый refresh token. Старый access token сразу перестаёт подходить, поскольку в строке сессии заменяется его hash. Старый refresh token переносится в `previous_refresh_token_hash`, а новый становится текущим.

Обновление выполняется сравнением по текущему hash: SQL UPDATE должен менять строку только если переданный hash всё ещё является текущим, сессия не отозвана и сроки ещё действуют. Это compare-and-swap поведение защищает от двух параллельных успешных ротаций.

Правила:
- Клиент обязан выполнять refresh через single-flight: не отправлять одновременно несколько refresh-запросов для одной сессии.
- Если предъявлен hash из `previous_refresh_token_hash`, это повторное использование уже заменённого refresh token; сервер отзывает соответствующую сессию целиком и возвращает нейтральную ошибку авторизации.
- Более старый токен, который уже не является ни текущим, ни непосредственно предыдущим, просто отклоняется и никогда не выдаёт новую сессию.
- Если две параллельные операции всё же столкнулись, одна ротация выигрывает; повторное использование старого значения приводит к отзыву этой сессии. Клиенту потребуется повторно подтвердить identity.
- Если ответ на успешно зафиксированную ротацию потерялся в сети, старый refresh token уже нельзя использовать. В первой версии безопасное поведение — повторный вход через Firebase/Telegram; позднее можно добавить отдельный idempotent retry protocol, не сохраняя открытые токены в D1.

Для D1 использовать условные prepared statements и проверять `meta.changes`. Если нужны несколько зависимых SQL-операций, использовать `DB.batch([...])`: D1 выполняет batch последовательно и атомарно; SQL `BEGIN/COMMIT` вручную не добавлять. Сам по себе UPDATE без совпавшей строки не вызывает rollback, поэтому результат условного обновления нужно явно проверять.

## 6. Создание, выход и отзыв

Создание:
- происходит только после успешной проверки Firebase ID token или Telegram initData;
- использует `playerId`, который вернул `getOrCreatePlayerForVerifiedIdentity`;
- генерирует новую отдельную сессию для каждого входа/клиента;
- не объединяет сессии разных игроков и не переносит профильные данные;
- не раскрывает provider subject наружу.

Операции:
- `POST /api/auth/refresh` — проверка и одноразовая ротация refresh token;
- `POST /api/auth/logout` — отзыв текущей сессии и удаление локального refresh credential;
- `POST /api/auth/logout-all` — отзыв всех сессий текущего playerId;
- истёкшая/отозванная сессия не восстанавливается refresh token-ом.

Маршруты logout должны быть защищены текущей сессией либо корректно найденным refresh credential; повторный logout безопасен и не должен менять чужой аккаунт. Список активных устройств/сессий и UI управления ими — отдельная последующая задача, не часть первого прототипа.

## 7. Хранение у клиентов

### Браузер сайта

- Access token хранится только в памяти JavaScript приложения; после перезагрузки получается новый через refresh cookie.
- Refresh token передаётся в cookie `__Host-dh_refresh` с атрибутами `Secure; HttpOnly; SameSite=Strict; Path=/`, без `Domain`.
- Cookie автоматически не читается JavaScript.
- Вместе с refresh-cookie сервер выдаёт отдельную CSRF-cookie `__Host-dh_csrf` с атрибутами `Secure; SameSite=Strict; Path=/`, без `Domain` и **без** `HttpOnly`, чтобы клиентский код мог прочитать её после перезагрузки страницы. Это не bearer-токен и он не предоставляет доступ к аккаунту.
- При refresh браузер отправляет значение CSRF-cookie в заголовке `X-CSRF-Token`. Worker проверяет точный allowlist `Origin`, равенство значения cookie и заголовка, затем сравнивает SHA-256 этого значения с `csrf_token_hash` текущей сессии, найденной по HttpOnly refresh-cookie. При любой ошибке ротация не выполняется.
- При logout обе cookies очищаются с теми же атрибутами Path/SameSite/Secure. Для запросов с cookie не использовать wildcard CORS.
- Все auth/profile ответы имеют `Cache-Control: no-store`; всё соединение только HTTPS.
- Не хранить access/refresh tokens в `localStorage`, `sessionStorage`, URL, IndexedDB или обычных игровых сохранениях.

Cookie-схема требует, чтобы веб-клиент и API были размещены в одном site-контексте. Если будущая схема доменов окажется cross-site (например, страница на GitHub Pages и API на несвязанном домене), не ослаблять защиту до `SameSite=None` автоматически. Сначала выбрать same-site домен/reverse proxy либо отдельно разработать и проверить другой безопасный browser transport. Текущий домен production ещё не утверждён.

### Telegram Mini App

- Access token — в памяти приложения.
- Refresh token — в Telegram SecureStorage, только если текущий Telegram-клиент сообщает о поддержке API.
- Telegram указывает, что SecureStorage появился с Bot API 9.0; на iOS используется Keychain, на Android — Keystore. Возможность нужно проверять во время выполнения, а не предполагать по названию платформы.
- Не использовать Telegram CloudStorage или DeviceStorage для refresh token: это обычное хранилище, не SecureStorage.
- Если SecureStorage недоступен/не поддерживается/ошибся, не переходить к localStorage или CloudStorage. В этой версии хранить refresh только в памяти; при следующем открытии Mini App пользователь снова подтверждает вход свежим initData и получает новую сессию.

### PWA и будущие native-клиенты

- PWA, размещённая на том же site, использует browser cookie flow.
- Отдельное native-приложение хранит refresh token в системном Keychain/Keystore через официальный механизм платформы.
- Для игровых консолей/Smart TV способ безопасного хранения выбирается отдельно после проверки SDK и платформенных правил; нельзя заранее считать WebView localStorage безопасным.

## 8. Безопасность HTTP

- Вне локальной разработки — только HTTPS.
- Access token передаётся в заголовке Authorization, refresh — только предусмотренным для клиента способом, но никогда не в URL.
- Auth/profile ответы: `Cache-Control: no-store`, `Content-Type: application/json`, `X-Content-Type-Options: nosniff`.
- Строгий allowlist Origin; CORS credentials разрешать только точным web origin.
- Для browser refresh — CSRF token + проверка Origin; `SameSite` является дополнительной защитой, а не заменой CSRF validation.
- Ограничить размер заголовков/тел, частоту login/refresh и число неудачных попыток; конкретный механизм rate limit будет реализован и проверен отдельно.
- Никогда не логировать raw Firebase token, Telegram initData, access/refresh tokens, CSRF token, Bot Token или полный Authorization/Cookie header.
- Ошибки для неверного, неизвестного, истёкшего и отозванного токена не должны раскрывать, существует ли чужой playerId.
- При `players.status != 'active'` сессия не даёт доступ независимо от срока токенов.

## 9. API-контракт после внедрения сессий

| Маршрут | Назначение | Результат |
|---|---|---|
| `POST /api/auth/firebase` | Проверка Firebase ID token и создание Dead Heat session | Access token; refresh в HttpOnly cookie для web |
| `POST /api/auth/telegram` | Проверка raw initData и создание Dead Heat session | Access + refresh; клиент сохраняет refresh через SecureStorage, если оно доступно |
| `POST /api/auth/refresh` | Ротация пары токенов | Web: refresh из HttpOnly cookie + CSRF cookie/header/Origin; Telegram: refresh из защищённого клиентского хранилища; ответ выдаёт новую access-пару и обновляет соответствующий refresh transport |
| `POST /api/auth/logout` | Отзыв текущей сессии | `{ status: 'ok' }` без лишних деталей |
| `POST /api/auth/logout-all` | Отзыв сессий текущего playerId | Количество отозванных сессий без токенов |
| `GET /api/me` | Проверка access token и возврат собственного профиля | Минимальный DTO без внутренних identities и сессионных полей |

В рабочей ветке реализованы:
- `backend/migrations/0003_player_sessions.sql` — локальная схема D1 для сессий;
- `backend/src/auth/session.ts` — генерация opaque access/refresh/CSRF secrets, хранение только SHA-256 hashes, access guard, refresh rotation/CAS, replay detection, idle/absolute expiry, logout и revoke-all;
- `backend/test/auth/session.test.ts` — 10 D1 integration tests на создание, проверки, сроки, ротацию, replay, concurrency, logout и блокировку игрока.

Локально подтверждены форматирование, lint/types, 31/31 общий тест и build. GitHub Actions Worker run `50524647976` для commit `075707442ead3310d8ca87c31893daf51190a68e` завершился success. HTTP auth routes, CSRF-cookie validator/adapter, CORS/origin allowlist и клиентский cookie/SecureStorage flow пока отсутствуют. Сервис сессий — внутренний модуль, не публичный API. Все следующие маршруты сначала реализуются и проверяются локально на Worker + локальной D1; production не затрагивается.

## 10. Проверки перед переходом к игровым API

Обязательные unit/integration tests:
1. Создание сессии генерирует разные токены; в БД находятся только hashes, plaintext token не появляется в DB/log.
2. Валидный access token возвращает server-side playerId; подмена client playerId не меняет пользователя.
3. Неправильный, неизвестный, истёкший и отозванный access token отклоняются.
4. Истечение idle и absolute TTL блокирует session; refresh не продлевает absolute TTL.
5. Refresh заменяет оба токена, повышает generation и переносит старый refresh hash в previous.
6. Старый access и предыдущий refresh больше не дают доступ; replay previous refresh отзывается и не выдаёт новые токены.
7. Подмена хэша/гонка двух refresh не создаёт две активные пары токенов; проверка transactional/CAS поведения выполняется на локальной D1.
8. Logout отзывает только одну сессию; logout-all отзывает все сессии данного playerId, но не чужие.
9. Locked/closed player не может пользоваться сессией.
10. HTTP adapter: browser cookies имеют корректные атрибуты; refresh без allowlisted Origin, совпадающих CSRF cookie/header и валидного csrf_token_hash отклоняется без ротации.
11. Telegram SecureStorage поддерживается runtime check; unsupported/failure path не сохраняет refresh token в менее защищённом storage.
12. Ни один auth response не кэшируется, секреты отсутствуют в логах.

Тесты должны использовать тестовые player identities и локальную D1. Не требуются реальные Firebase credentials, Telegram Bot Token, удалённая D1 или production. Тестовые ключи и фикстуры не должны содержать секреты production.

## 11. Порядок реализации

1. Выполнены: миграция 0003_player_sessions.sql, session service и D1 integration tests. В совокупной backend suite — 40/40 tests.
2. Выполнено в HTTP prototype: Firebase/Telegram login routes подключены к server-side verifier interfaces; session creation выполняется только после verified identity.
3. Выполнено в HTTP prototype: browser refresh-cookie/CSRF flow, Telegram JSON refresh flow с client-type enforcement, logout/logout-all и read-only GET /api/me.
4. Выполнено: exact Origin allowlist, ограничение JSON body, методы/CORS preflight, no-store responses; HTTP tests проходят на локальной D1.
5. Следующий обязательный backend шаг: rate limiting / abuse protection, дополнительные tests и security review до внешнего открытия API.
6. Клиентские этапы отдельно: browser cookie lifecycle и same-site deployment; Telegram SecureStorage runtime support check без небезопасного fallback.
7. Затем identity linking, legacy data preview/migration и только после этого state-changing game APIs с session guard и идемпотентностью.

**Подтверждённая проверка:** локально format/check/test/build завершились успешно; 6 test files, 40/40 tests. GitHub Actions Worker workflow №26, run 50527230902, для commit 5dcc34f95abd28d0a1755bcc87989eb84a468c4e завершился success. Build был без deployment.

**Не считать готовым к production:** Firebase Project ID — placeholder; Telegram Bot Token отсутствует; rate limiting отсутствует; реальный browser cookie flow и Telegram SecureStorage не проверены на клиентах; production origins/domain topology не определены.

## 12. Источники и внешняя документация

Проверено 19.12.2026:
- Cloudflare D1 Worker API, включая атомарный `batch()`, условные записи и метаданные результата: https://developers.cloudflare.com/d1/worker-api/d1-database/
- Telegram Mini Apps, Bot API 9.0 SecureStorage и проверка initData: https://core.telegram.org/bots/webapps
- Telegram Mini Apps SDK SecureStorage runtime support: https://docs.telegram-mini-apps.com/packages/tma-js-sdk/features/secure-storage
- OWASP Session Management Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- OWASP CSRF Prevention Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
- Cloudflare Workers Web Crypto API: https://developers.cloudflare.com/workers/runtime-apis/web-crypto/

**Ограничения:** D1 table, session service и локальные HTTP auth endpoints реализованы и прошли тесты в изолированной рабочей ветке. Реальное browser cookie/CSRF поведение, Telegram SecureStorage на устройстве, rate limiting и production integration пока не реализованы/не подтверждены. Не применять схему к production до отдельного согласования, backup/restore проверки и полноценного end-to-end тестирования.
