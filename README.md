# LearnHarness Hybrid

**LearnHarness Hybrid — независимый неофициальный форк [LearnHarness](https://github.com/amosblomqvist/learnharness).** Я не связан с владельцем оригинального проекта и не представляю его.

В Hybrid обновлён интерфейс и добавлена поддержка русского языка. Вы выбираете тему, а ИИ составляет план урока и проверяет ваши ответы.

## До и после

| До — [LearnHarness](https://github.com/amosblomqvist/learnharness/tree/8933dbcdf4a951e0fa0adecceb3aaa1f26127011) | После — Hybrid |
| --- | --- |
| ![Урок о формуле Байеса в LearnHarness](docs/assets/hybrid-lesson-before.png) | ![Тот же урок в Hybrid с указанием шага и выделенной формулой](docs/assets/hybrid-lesson-after.png) |
| ![Вопрос с вариантами ответа в LearnHarness](docs/assets/hybrid-question-before.png) | ![Тот же вопрос в Hybrid с подсветкой выбранного ответа](docs/assets/hybrid-question-after.png) |

## Что изменилось в Hybrid

- Русский язык можно включить в `Settings / General / Language`.
- С главной страницы можно продолжить последний урок. Граф знаний открывается отдельно из бокового меню.
- Над чатом видны текущая тема и шаг урока. Ваши сообщения теперь справа. Формулы можно копировать в формате LaTeX.
- Если вы ошиблись или выбрали «Не знаю», разбор ответа открывается сразу.

## Как запустить

Здесь доступны исходники Hybrid. Готовые установщики в репозиторий не входят.

Установите Node.js 26 и выполните команды в терминале.

```sh
git clone https://github.com/camppartem/LearnHarnessHybrid.git
cd LearnHarnessHybrid
npm ci
npm run plugins:setup
npm run dev
```

Откройте [localhost:3000](http://localhost:3000). Для уроков подключите провайдера в настройках. Подробности есть в [руководстве по настройке](docs/getting-started.md) и [документации Hybrid](docs/hybrid.md).

Чаты и настройки хранятся на вашем устройстве. Подключённые сервисы могут получать материалы уроков. Оставьте сервер доступным только на своём компьютере и не отправляйте в GitHub ключи, журналы или папку с данными.

## Авторы и лицензия

В основе Hybrid лежит [LearnHarness](https://github.com/amosblomqvist/learnharness/tree/8933dbcdf4a951e0fa0adecceb3aaa1f26127011) Амоса Бломквиста (Amos Blomqvist) и [участников проекта](https://github.com/amosblomqvist/learnharness/graphs/contributors).

[camppartem](https://github.com/camppartem) изменил интерфейс и добавил русскую локализацию 15–16 декабря 2026 года. 22 декабря 2026 года обновил документацию и подготовил тесты к работе [без записей реальных занятий](docs/development.md#optional-upstream-fixtures).

Исходники Hybrid распространяются по лицензии [GNU Affero General Public License, версия 3 (AGPL-3.0-only)](LICENSE), без гарантий. Уведомления и лицензии сторонних компонентов сохранены в исходниках.
