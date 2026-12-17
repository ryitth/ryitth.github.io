# DEAD HEAT — безопасная проверка восстановления Firebase backup

Дата подготовки: 2026-12-17.

## Цель и границы

Проверить, что архив RTDB `deadheat-rtdb-20261217T031735Z.json.gz` можно распаковать и загрузить в изолированный Firebase Realtime Database Emulator, а затем прочитать обратно и сравнить с исходным JSON.

**Production Firebase не используется.** Процедура не содержит адреса production-базы, не требует Firebase service account, токена или пароля. Скрипт восстановления принимает только локальный адрес `127.0.0.1:9000` и project namespace с префиксом `demo-`.

Не запускать скрипт против реальной Firebase-базы. Не менять Firebase Rules, backup script, production-данные или настройки других сервисов.

## Почему локальный эмулятор

На Firebase Spark разрешена только одна RTDB instance на проект; дополнительные instances в том же проекте требуют Blaze. Поэтому отдельная база в текущем production-проекте не является бесплатным и безопасным предположением. Firebase рекомендует demo project ID для Emulator Suite: demo-проект не имеет живых ресурсов, и обращения к неэмулируемым ресурсам завершаются ошибкой. Официальные инструкции:
- https://firebase.google.com/docs/emulator-suite/install_and_configure
- https://firebase.google.com/docs/emulator-suite/connect_rtdb
- https://firebase.google.com/docs/database/faq-and-troubleshooting

## Предварительные требования

На Linux-машине должны быть Node.js 16+ и Java JDK 11+. Установка Firebase CLI и кэш эмулятора выполняются в отдельной папке пользователя, не в каталогах других проектов.

Сначала только проверить наличие программ:

```bash
node --version
npm --version
java -version
```

Если Node.js или Java отсутствует/старее требуемого, остановиться. Не устанавливать системные пакеты и не менять окружение без отдельного согласования.

## Подготовить изолированную папку

Команды ниже создают только каталог `$HOME/deadheat-restore-test`:

```bash
mkdir -p "$HOME/deadheat-restore-test"
cd "$HOME/deadheat-restore-test"
npm install --no-audit --no-fund firebase-tools
```

Создать конфигурацию эмулятора:

```bash
cat > "$HOME/deadheat-restore-test/firebase.json" <<'EOF'
{
  "database": {
    "rules": "database.rules.json"
  },
  "emulators": {
    "database": {
      "host": "127.0.0.1",
      "port": 9000
    },
    "ui": {
      "enabled": false
    }
  }
}
EOF
```

Создать временные правила только для локального тестового эмулятора:

```bash
cat > "$HOME/deadheat-restore-test/database.rules.json" <<'EOF'
{
  "rules": {
    ".read": true,
    ".write": true
  }
}
EOF
```

Эти открытые правила предназначены исключительно для локального эмулятора, слушающего loopback `127.0.0.1`; их нельзя переносить в production.

## Запустить только RTDB Emulator

В первом SSH-окне:

```bash
cd "$HOME/deadheat-restore-test"
./node_modules/.bin/firebase emulators:start --only database --project demo-deadheat-restore
```

Дождаться сообщения, что Realtime Database Emulator запущен на `127.0.0.1:9000`. Окно оставить открытым. Если CLI предлагает связать реальный Firebase project или сообщает о production resource — остановиться.

## Проверить, что локальный адрес — именно эмулятор

Во втором SSH-окне:

```bash
curl --fail --silent --show-error 'http://127.0.0.1:9000/.json?ns=demo-deadheat-restore'
```

На пустой базе ожидается `null`. Если запрос не проходит или ответ неожиданный — не продолжать.

## Загрузить архив и сверить результат

Скопировать файл `restore_backup_to_local_emulator.py` из этой же рабочей ветки репозитория в отдельную папку на сервере. Затем выполнить:

```bash
python3 "$HOME/deadheat-restore-test/restore_backup_to_local_emulator.py" \
  /home/deadheatbackup/backups/deadheat-rtdb-20261217T031735Z.json.gz \
  --confirm-local-emulator
```

Скрипт:
1. Проверяет, что архив gzip читается и содержит корректный JSON.
2. Отправляет полный JSON через HTTP PUT только на `http://127.0.0.1:9000/?ns=demo-deadheat-restore`.
3. Считывает корень эмулятора обратно.
4. Сравнивает прочитанный JSON с исходным JSON в памяти.
5. Печатает SHA-256 исходного архива и результат сравнения.

Если скрипт завершился с ошибкой, не пытаться менять адрес или порт на production URL. Сохранить полный вывод и остановиться.

## Завершение

Вернуться в первое SSH-окно и нажать Ctrl+C. Эмулятор остановится. Тестовые данные останутся только в памяти эмулятора и не записываются в production Firebase. Не использовать `--export-on-exit`: для данной проверки сохранение тестовой копии не требуется.

## Что будет считаться успешной проверкой

- архив повторно проходит gzip/JSON validation;
- локальный PUT получает успешный ответ;
- локальный GET возвращает JSON, полностью равный исходному;
- скрипт выводит `RESTORE TEST PASSED`.

Это докажет, что архив можно распаковать и восстановить в локальную RTDB Emulator. Это не является проверкой восстановления в реальной Firebase-инфраструктуре, проверки Auth, Security Rules production или совместимости с текущей игрой.

## Статус

Подготовлена процедура локального restore-test. Она ещё не запускалась на сервере пользователя. Установка CLI, запуск эмулятора и загрузка архива требуют выполнения команд на сервере; прямого SSH-доступа у ассистента нет.
