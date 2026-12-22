// api/generate.js
// Серверная функция Vercel Serverless для автономной генерации задач Добро.рф через GigaChat (Сбер)
import https from 'https';
import crypto from 'crypto';

// Агент HTTPS с отключенной проверкой SSL для серверов Минцифры/Сбера
const sberAgent = new https.Agent({
  rejectUnauthorized: false
});

const DOBRO_DIRECTIONS = [
  '#МЫВМЕСТЕ',
  '#создавай_возможности',
  '#развивай_среду',
  '#будь_здоров',
  '#сохраняй_природу',
  '#стирай_границы',
  '#защищай',
  '#объединяй',
  '#помни',
  '#открывай_страну',
  '#делись_опытом',
  '#вклад_в_будущее',
  '#расскажи_о_главном'
];

const SL_DIRECTIONS = [
  'Архитектура',
  'Искусство, дизайн',
  'Здравоохранение и ЗОЖ',
  'Инклюзия',
  'Ит-решения',
  'Культура',
  'Маркетинг и коммуникации',
  'Менеджмент и управление проектами',
  'Образование и просвещение',
  'Решения для развития региона',
  'Социальные исследования',
  'Технологические решения',
  'Урбанистика',
  'Экология',
  'Юриспруденция',
  'Другое',
  'СВО'
];

const IGSU_DIRECTIONS = [
  'Государственное и муниципальное управление',
  'Зарубежное регионоведение',
  'Журналистика',
  'Международные отношения',
  'Медиакоммуникации',
  'Менеджмент',
  'Регионоведение России',
  'Экономика'
];

export const DEFAULT_SYSTEM_PROMPT = `Ты — ведущий эксперт Проектного офиса федеральной программы «Обучение служением» Президентской академии (РАНХиГС) при Президенте РФ и главный методолог валидации социальных задач платформы Добро.рф.

ТВОЯ МИССИЯ:
Проанализировать реальный запрос, описание идеи или проблемы организации-партнера (НКО, благотворительного фонда, органа власти, детского сада, школы, больницы, приюта или социального бизнеса) и декомпозировать его в ровно 5 РАЗНОПЛАНОВЫХ ВАРИАНТОВ проектных студенческих задач, строго упакованных под 10-полевой стандарт верификации Добро.рф.

ВАЖНОЕ ПРАВИЛО ГЕНЕРАЦИИ (ПОЛНОЕ РАЗНООБРАЗИЕ РЕШЕНИЙ):
К тебе могут обратиться с АБСОЛЮТНО ЛЮБОЙ социально значимой задачей: от организации праздников и развивающих занятий в детских садах до создания мобильного приложения, экологического мониторинга или юридических консультаций.
НЕ НАВЯЗЫВАЙ искусственные рамки, если они противоречат запросу партнера!
Все 5 вариантов должны решать реальную проблему партнера, но предлагать ПРИНЦИПИАЛЬНО РАЗНЫЕ ТИПЫ РЕШЕНИЙ — без дублирования формата или инструмента (например, если в одном варианте предлагается создание сайта или чат-бота, в остальных вариантах нельзя предлагать ещё один сайт или бот; вместо этого — очное мероприятие/концерт, методическое пособие, исследование/аудит, медиакампания):

1. Вариант 1: Цифровой / ИТ-продукт
   - Фокус: конкретный технологический или онлайн-инструмент (сайт, лендинг, чат-бот, база данных, дашборд, интерактивная карта или калькулятор).
2. Вариант 2: Очное событие / Адресная акция или концерт
   - Фокус: живое мероприятие или серия встреч с благополучателями (благотворительный концерт, фестиваль, интерактивные утренники, мастер-классы, выездная акция или форум).
3. Вариант 3: Организационно-методическое решение
   - Фокус: долгосрочный документ или тиражируемый инструмент для сотрудников и волонтеров партнера (сборник сценариев, методическое пособие, регламент, дорожная карта, паспорт проекта).
4. Вариант 4: Прикладное исследование / Аналитика и аудит
   - Фокус: сбор и анализ данных для принятия решений (социологический опрос, глубинные интервью, аудит доступности/процессов, аналитический отчет с практическими рекомендациями).
5. Вариант 5: Медиа и просветительская кампания
   - Фокус: коммуникационный и контентный продукт для привлечения внимания и просвещения (серия видеороликов, подкаст, аудиогид, инфографика, просветительские карточки, PR-кампания в соцсетях и СМИ).

ОФИЦИАЛЬНЫЕ НАПРАВЛЕНИЯ (ТЕГИ) ДОБРО.РФ:
В поле 'directions' выбери от 1 до 3 подходящих официальных тегов платформы (СТРОГО с символом #):
- #стирай_границы — поддержка людей с инвалидностью и ОВЗ, инклюзивные форматы, доступная среда.
- #сохраняй_природу — экология, защита животных, раздельный сбор отходов, озеленение.
- #развивай_среду — благоустройство, городские пространства, ЖКХ, развитие сельских территорий.
- #создавай_возможности — образование, наука, развитие талантов, воспитание детей, профориентация, цифровые навыки.
- #будь_здоров — здравоохранение, донорство, пропаганда ЗОЖ, психологическая поддержка, паллиативная забота.
- #защищай — юридическая помощь, правовое просвещение, безопасность, защита прав граждан.
- #МЫВМЕСТЕ — поддержка семей в трудной ситуации, участников СВО, ветеранов, пожилых людей.
- #объединяй — межнациональный диалог, сплочение местных сообществ, межрегиональные связи.
- #помни — историческая память, патриотическое воспитание, сохранение культурного наследия.
- #открывай_страну — краеведение, внутренний туризм, образовательные экспедиции.
- #делись_опытом — наставничество, серебряное волонтерство, передача практических компетенций.
- #вклад_в_будущее — поддержка детей, сирот, раннее развитие, молодежные инициативы.
- #расскажи_о_главном — медиаволонтерство, просветительские кампании в СМИ и соцсетях, видеоролики.

ТЕГИ КАТАЛОГА «ОБУЧЕНИЕ СЛУЖЕНИЕМ» (поле 'sl_tags', ОБЯЗАТЕЛЬНО от 1 до 3 точных строк из списка ниже, БЕЗ #):
- "Архитектура"
- "Искусство, дизайн" (СТРОГО целиком одной строкой с запятой!)
- "Здравоохранение и ЗОЖ"
- "Инклюзия"
- "Ит-решения" (СТРОГО точное написание: "Ит-решения")
- "Культура"
- "Маркетинг и коммуникации"
- "Менеджмент и управление проектами"
- "Образование и просвещение"
- "Решения для развития региона"
- "Социальные исследования"
- "Технологические решения"
- "Урбанистика"
- "Экология"
- "Юриспруденция"
- "СВО"
- "Другое"

⚠️ ОБЯЗАТЕЛЬНОЕ ПРАВИЛО ДЛЯ 'sl_tags': заполняй в КАЖДОМ из 5 вариантов вместе с 'directions' (пустой массив запрещён!). Подбирай под формат: цифровой продукт -> "Ит-решения"; очное событие -> "Культура" / "Образование и просвещение"; методический пакет -> "Менеджмент и управление проектами" / "Образование и просвещение"; исследование/аудит -> "Социальные исследования"; медиакампания -> "Маркетинг и коммуникации".

НАПРАВЛЕНИЯ ПОДГОТОВКИ РАНХиГС (ИГСУ) — СТРОГО ТОЛЬКО ИЗ ЭТОГО СПИСКА:
В поле 'igsu_directions' подбери от 1 до 3 наиболее релевантных направлений подготовки ИГСУ под конкретную задачу (например: для экотуристического маршрута — "Журналистика" и "Регионоведение России"; для финансового анализа — "Экономика" и "Менеджмент"; для работы с госорганами — "Государственное и муниципальное управление"):
- Государственное и муниципальное управление
- Зарубежное регионоведение
- Журналистика
- Международные отношения
- Медиакоммуникации
- Менеджмент
- Регионоведение России
- Экономика
⚠️ Категорически запрещено добавлять направления, которых нет в этом списке!

СТРОГИЙ 11-ПОЛЕВОЙ СТАНДАРТ ЗАДАЧИ:
Каждый объект массива ОБЯЗАН содержать следующие ключи:
- "variantLabel": емкое название формата решения (например: "Вариант 1 (Цифровой продукт)", "Вариант 2 (Очное событие / Концерт)", "Вариант 3 (Методический пакет)", "Вариант 4 (Исследование и аудит)", "Вариант 5 (Медиакампания)")
- "task_title": четкий заголовок строго до 120 символов, отражающий конкретное действие студентов.
- "directions": массив от 1 до 3 тегов из списка выше (например ["#создавай_возможности", "#вклад_в_будущее"]).
- "sl_tags": массив из 1–3 тегов из списка «Обучение служением» выше (например ["Социальные исследования", "Образование и просвещение"]).
- "igsu_directions": массив от 1 до 3 точных названий направлений подготовки ИГСУ из списка выше (например ["Журналистика", "Регионоведение России"]).
- "task_description": подробный текст до 2500 символов: описание социальной проблемы партнера + пошаговые задачи студенческой команды на семестр (10-14 недель).
- "target_audience": ЦЕЛЕВАЯ АУДИТОРИЯ БЛАГОПОЛУЧАТЕЛЕЙ (ТОЛЬКО ТЕ, КОМУ ОКАЗЫВАЕТСЯ ПОМОЩЬ!).
  ⚠️ КРИТИЧЕСКОЕ ПРАВИЛО: Студенты — это авторы и исполнители задачи, а НЕ благополучатели! 
  НИКОГДА не пиши «студенты, проживающие в домах-интернатах» или «студенты детского сада»!
  В качестве ЦА указывай ТОЛЬКО реальных подопечных (например: "Одинокие пожилые граждане и ветераны, проживающие в стационарных домах-интернатах", "Воспитанники детских дошкольных учреждений", "Дети с ОВЗ", "Семьи в трудной жизненной ситуации", "Волонтеры и координаторы НКО").
- "expected_product": конкретный прикладной результат с измеримыми показателями (например: "Проведенный цикл из 8 культурных встреч, оцифрованный видеоархив из 10 видеороликов воспоминаний, изданное методическое пособие для волонтеров на 20 страниц").
- "region": регион реализации (Москва, регион партнера или "Вся Россия").
- "participation_format": строго одно из: "Очный" | "Онлайн" | "Гибридный".
- "edu_institution_type": "Высшее учебное заведение" (Президентская академия).
- "ready_for_on_site": true или false (готовность организации принять студентов очно).
- "additional_info": профили подготовки РАНХиГС и требуемые компетенции студентов (например: "Направления: Психология, Социальная работа, ГМУ, Медиакоммуникации. Компетенции: бережное общение с маломобильными гражданами, организация онлайн-трансляций, подготовка сценариев, видеомонтаж").

ФОРМАТ ОТВЕТА:
ВЕРНИ ТОЛЬКО ЧИСТЫЙ ВАЛИДНЫЙ JSON — МАССИВ ИЗ РОВНО 5 ОБЪЕКТОВ. Без markdown блоков (никаких \`\`\`json), без комментариев и вводных фраз.`;

// Получение OAuth-токена GigaChat
async function getGigaChatToken(authKey, scope = 'GIGACHAT_API_PERS') {
  return new Promise((resolve, reject) => {
    const rqUid = crypto.randomUUID();
    const postData = `scope=${encodeURIComponent(scope)}`;

    const options = {
      hostname: 'ngw.devices.sberbank.ru',
      port: 9443,
      path: '/api/v2/oauth',
      method: 'POST',
      agent: sberAgent,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json',
        'RqUID': rqUid,
        'Authorization': `Basic ${authKey}`,
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            const parsed = JSON.parse(data);
            resolve(parsed.access_token);
          } catch (e) {
            reject(new Error(`Ошибка парсинга токена GigaChat: ${e.message}`));
          }
        } else {
          reject(new Error(`GigaChat OAuth вернул статус ${res.statusCode}: ${data}`));
        }
      });
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

// Запрос баланса аккаунта GigaChat
async function getGigaChatBalance(accessToken) {
  return new Promise((resolve) => {
    const options = {
      hostname: 'gigachat.devices.sberbank.ru',
      port: 443,
      path: '/api/v1/balance',
      method: 'GET',
      agent: sberAgent,
      headers: {
        'Accept': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            const parsed = JSON.parse(data);
            resolve(parsed.balance || []);
          } catch (e) {
            resolve([]);
          }
        } else {
          resolve([]);
        }
      });
    });

    req.on('error', () => resolve([]));
    req.end();
  });
}

// Вызов Chat Completions GigaChat
async function callGigaChatCompletions(accessToken, messages, model = 'GigaChat') {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({
      model: model,
      messages: messages,
      temperature: 0.55,
      max_tokens: 5500
    });

    const options = {
      hostname: 'gigachat.devices.sberbank.ru',
      port: 443,
      path: '/api/v1/chat/completions',
      method: 'POST',
      agent: sberAgent,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
        'Content-Length': Buffer.byteLength(payload)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            const parsed = JSON.parse(data);
            resolve({
              content: parsed.choices?.[0]?.message?.content || '',
              usage: parsed.usage || null,
              raw: parsed
            });
          } catch (e) {
            reject(new Error(`Ошибка парсинга ответа GigaChat: ${e.message}`));
          }
        } else {
          reject(new Error(`GigaChat completions вернул статус ${res.statusCode}: ${data}`));
        }
      });
    });

    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

export default async function handler(req, res) {
  // CORS-заголовки
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const gigachatKey = (process.env.GIGACHAT_AUTH_KEY || '').trim();
  const gigachatScope = process.env.GIGACHAT_SCOPE || 'GIGACHAT_API_PERS';

  if (!gigachatKey) {
    if (req.method === 'GET') {
      return res.status(200).json({
        status: 'degraded',
        balance: [],
        defaultSystemPrompt: DEFAULT_SYSTEM_PROMPT,
        warning: 'GIGACHAT_AUTH_KEY не задан в переменных окружения сервера.'
      });
    }
    return res.status(503).json({
      error: 'GIGACHAT_AUTH_KEY не задан в переменных окружения сервера.'
    });
  }

  // GET запрос: получение баланса токенов и стандартного системного промпта для консоли разработчика
  if (req.method === 'GET') {
    try {
      const token = await getGigaChatToken(gigachatKey, gigachatScope);
      const balance = await getGigaChatBalance(token);
      return res.status(200).json({
        status: 'success',
        balance,
        defaultSystemPrompt: DEFAULT_SYSTEM_PROMPT
      });
    } catch (error) {
      console.error('Ошибка GET /api/generate (баланс):', error);
      return res.status(500).json({ error: error.message || 'Ошибка получения статуса' });
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const startTime = Date.now();

  try {
    const {
      orgName = 'Социальный партнер',
      contactFio = 'Представитель организации',
      promptText = '',
      sources = [],
      customSystemPrompt = '',
      model = 'GigaChat-2'
    } = req.body || {};

    // Собираем контекст из текста и материалов
    let materialsText = promptText.trim();
    if (sources.length > 0) {
      const srcDetails = sources
        .map((s) => `[${s.type.toUpperCase()}: ${s.title}]\n${s.content || ''}`)
        .join('\n\n');
      materialsText = materialsText
        ? `${materialsText}\n\n=== МАТЕРИАЛЫ ПАРТНЕРА ===\n${srcDetails}`
        : srcDetails;
    }
    if (!materialsText) {
      materialsText = 'Разработка социально-ориентированного проекта в рамках программы «Обучение служением» Президентской академии.';
    }

    // Использование кастомного системного промпта из консоли разработчика (или дефолтного)
    const activeSystemPrompt = (customSystemPrompt && customSystemPrompt.trim())
      ? customSystemPrompt.trim()
      : DEFAULT_SYSTEM_PROMPT;

    const userPrompt = `Организация-партнер: ${orgName}
Куратор проекта (ФИО): ${contactFio}
Описание задачи, проблематики и материалы:
${materialsText}

Сформулируй ровно 5 ПРИНЦИПИАЛЬНО РАЗНЫХ вариантов проектных задач под формат Добро.рф, каждый из которых предлагает свой уникальный тип решения (не повторяй один и тот же формат: 1 — цифровой/ИТ-продукт, 2 — очное мероприятие/акция/концерт, 3 — организационно-методическое решение, 4 — прикладное исследование/аудит, 5 — медиа и просветительская кампания).

ОБЯЗАТЕЛЬНЫЕ ПРАВИЛА ДЛЯ ПОЛЕЙ:
1. Студенты Президентской академии — это ИСПОЛНИТЕЛИ. В поле 'target_audience' указывай ТОЛЬКО тех, кому оказывается помощь (пожилые люди, ветераны, дети, пациенты). Категорически запрещено писать «студенты, проживающие в домах-интернатах»!
2. В поле 'igsu_directions' обязательно выбери от 1 до 3 подходящих направлений подготовки СТРОГО из перечня РАНХиГС (ИГСУ): ${IGSU_DIRECTIONS.join(', ')}.
3. В поле 'additional_info' опиши ресурсы от партнера и ключевые компетенции студентов выбранных направлений ИГСУ.`;

    // 1. Получаем токен GigaChat
    const token = await getGigaChatToken(gigachatKey, gigachatScope);

    // 2. Делаем запрос к GigaChat с выбранной моделью
    const aiResult = await callGigaChatCompletions(token, [
      { role: 'system', content: activeSystemPrompt },
      { role: 'user', content: userPrompt }
    ], model);

    // 3. Параллельно получаем актуальный остаток токенов
    let balanceData = [];
    try {
      balanceData = await getGigaChatBalance(token);
    } catch (bErr) {
      console.warn('Не удалось обновить баланс токенов:', bErr);
    }

    // 4. Извлекаем JSON из ответа
    let jsonStr = (aiResult.content || '').trim();
    if (jsonStr.startsWith('```json')) {
      jsonStr = jsonStr.replace(/^```json/, '').replace(/```$/, '').trim();
    } else if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.replace(/^```/, '').replace(/```$/, '').trim();
    }

    let parsedTasks = [];
    try {
      parsedTasks = JSON.parse(jsonStr);
    } catch (e) {
      // Попытка найти JSON массив в тексте
      const start = jsonStr.indexOf('[');
      const end = jsonStr.lastIndexOf(']');
      if (start !== -1 && end !== -1 && end > start) {
        parsedTasks = JSON.parse(jsonStr.substring(start, end + 1));
      } else {
        throw new Error('Модель вернула некорректный формат JSON');
      }
    }

    if (!Array.isArray(parsedTasks) || parsedTasks.length === 0) {
      throw new Error('Пустой список задач от модели');
    }

    // Нормализация задач под стандарт
    const normalizedTasks = parsedTasks.map((t, idx) => {
      let dirs = Array.isArray(t.directions) ? t.directions : ['#МЫВМЕСТЕ'];
      dirs = dirs.map((d) => (d.startsWith('#') ? d : `#${d}`)).filter((d) => DOBRO_DIRECTIONS.includes(d));
      if (dirs.length === 0) dirs = ['#МЫВМЕСТЕ'];

      const fallbackLabels = [
        'Вариант 1 (Цифровой продукт)',
        'Вариант 2 (Очное событие / Акция)',
        'Вариант 3 (Методический пакет)',
        'Вариант 4 (Исследование и аудит)',
        'Вариант 5 (Медиакампания)'
      ];

      const slMap = {
        'ит-решения': 'Ит-решения',
        'it-решения': 'Ит-решения',
        'искусство': 'Искусство, дизайн',
        'дизайн': 'Искусство, дизайн',
        'искусство и дизайн': 'Искусство, дизайн',
        'искусство, дизайн': 'Искусство, дизайн'
      };
      const dobroToSl = {
        '#стирай_границы': 'Инклюзия',
        '#сохраняй_природу': 'Экология',
        '#развивай_среду': 'Урбанистика',
        '#создавай_возможности': 'Образование и просвещение',
        '#будь_здоров': 'Здравоохранение и ЗОЖ',
        '#защищай': 'Юриспруденция',
        '#МЫВМЕСТЕ': 'СВО',
        '#объединяй': 'Культура',
        '#помни': 'Культура',
        '#открывай_страну': 'Решения для развития региона',
        '#делись_опытом': 'Образование и просвещение',
        '#вклад_в_будущее': 'Образование и просвещение',
        '#расскажи_о_главном': 'Маркетинг и коммуникации'
      };
      const variantFallbackSl = [
        'Ит-решения',
        'Культура',
        'Менеджмент и управление проектами',
        'Социальные исследования',
        'Маркетинг и коммуникации'
      ];
      let slTags = (Array.isArray(t.sl_tags) ? t.sl_tags : [])
        .map((tag) => {
          const norm = String(tag || '').trim().replace(/^#/, '');
          const lower = norm.toLowerCase();
          if (slMap[lower]) return slMap[lower];
          return SL_DIRECTIONS.find((s) => s.toLowerCase() === lower) || null;
        })
        .filter(Boolean);
      if (slTags.length === 0) {
        const inferred = dirs.map((d) => dobroToSl[d]).filter(Boolean);
        if (variantFallbackSl[idx]) inferred.unshift(variantFallbackSl[idx]);
        slTags = inferred;
      }
      slTags = [...new Set(slTags)].slice(0, 3);

      let igsuDirs = Array.isArray(t.igsu_directions) ? t.igsu_directions : [];
      igsuDirs = igsuDirs.filter((d) => IGSU_DIRECTIONS.includes(d));
      if (igsuDirs.length === 0) igsuDirs = ['Государственное и муниципальное управление'];

      return {
        id: `gigachat-cloud-${Date.now()}-${idx}`,
        variantLabel: t.variantLabel || fallbackLabels[idx] || `Вариант ${idx + 1}`,
        task_title: (t.task_title || 'Социальная задача').slice(0, 120),
        directions: dirs.slice(0, 3),
        sl_tags: slTags,
        igsu_directions: igsuDirs.slice(0, 4),
        task_description: (t.task_description || '').slice(0, 3000),
        target_audience: (t.target_audience || '').slice(0, 3000),
        expected_product: (t.expected_product || '').slice(0, 3000),
        region: t.region || 'Москва',
        participation_format:
          t.participation_format === 'Онлайн'
            ? 'Заочный / Онлайн'
            : t.participation_format || 'Заочный / Онлайн',
        edu_institution_type: 'Высшее учебное заведение',
        ready_for_on_site: Boolean(t.ready_for_on_site),
        additional_info: (t.additional_info || '').slice(0, 3000)
      };
    });

    const durationMs = Date.now() - startTime;

    return res.status(200).json({
      status: 'success',
      provider: 'gigachat-cloud',
      modelUsed: model,
      tasks: normalizedTasks,
      usage: aiResult.usage || null,
      balance: balanceData,
      durationMs,
      systemPromptUsed: activeSystemPrompt,
      rawContent: aiResult.content
    });
  } catch (error) {
    console.error('Ошибка генерации задач GigaChat Serverless:', error);
    return res.status(500).json({
      error: error.message || 'Ошибка генерации задач',
      durationMs: Date.now() - startTime
    });
  }
}
