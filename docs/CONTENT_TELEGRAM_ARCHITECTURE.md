# Архітектура content-store і Telegram-модерації

## Поточний обсяг

У репозиторії є FastAPI-сервіс `content-store`, PostgreSQL і два n8n exports:

1. `02-telegram-moderation-publish-orm.json` — workflow модерації та публікації через REST API.
2. `02-telegram-moderation-publish.json` — старий приклад із прямими SQL-запитами, неактивний reference.

RSS ingestion і Client Review webhook workflow до поточного snapshot не входять. API має endpoints для завантаження тексту джерела й стилістичного контексту, але n8n-експорти цих сценаріїв тут відсутні.

## Компоненти

- **n8n** отримує Telegram-команди та викликає API для approve, reject, edit, regenerate і publish.
- **content-store** зберігає кандидатів, результати аналізу, модераційні події, помилки й метрики.
- **PostgreSQL** зберігає стани та забезпечує унікальність ключа дедуплікації.
- **Telegram Bot API** приймає команди й публікує схвалені матеріали.
- **Local AI Gateway** допомагає редагувати або повторно генерувати текст.

```text
Telegram Bot API ↔ n8n moderation workflow
                         │
                         ├── REST API ↔ content-store ↔ PostgreSQL
                         └── Local AI Gateway
```

## Стани кандидата

```text
processing → pending_review → publishing → published
processing → filtered
pending_review → rejected
publishing → pending_review   (відновлення після невдалої публікації)
```

Ключ дедуплікації унікальний у базі. Approve атомарно перевіряє стан `pending_review`. Перед публікацією workflow переводить кандидата в `publishing`; після помилки Telegram цей стан можна звільнити для повторної спроби.

## Робота з Telegram

ORM workflow опитує Telegram Bot API за розкладом. Старий workflow використовує Telegram Trigger. Не активуй обидва exports для одного bot token одночасно.

## Межі безпеки

Compose прив'язує порти до loopback. У content-store немає автентифікації, тому не відкривай його напряму в інтернет. Завантаження джерел обмежене схемами HTTP(S), портами, часом і розміром відповіді та блокує локальні й приватні IP-адреси.
