// yandex-cloud/index.js
// Функция для Яндекс Облака (Yandex Cloud Functions, Node.js 18 / 20 / 22)
// Автономная генерация проектных задач Добро.рф через GigaChat (Сбер) без внешних зависимостей

import https from 'https';
import crypto from 'crypto';
import net from 'net';
import dns from 'dns';
import tls from 'tls';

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

// Получение OAuth-токена GigaChat
function getGigaChatToken(authKey, scope = 'GIGACHAT_API_PERS') {
  return new Promise((resolve, reject) => {
    const rqUid = crypto.randomUUID();
    const postData = `scope=${encodeURIComponent(scope)}`;

    const options = {
      hostname: 'ngw.devices.sberbank.ru',
      port: 9443,
      path: '/api/v2/oauth',
      method: 'POST',
      agent: false, // Отключаем keepAlive пул, чтобы не блокировать event loop в serverless
      rejectUnauthorized: false,
      minVersion: 'TLSv1.2',
      maxVersion: 'TLSv1.2',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json',
        'RqUID': rqUid,
        'Authorization': `Basic ${authKey.trim()}`,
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
          reject(new Error(`GigaChat OAuth статус ${res.statusCode}: ${data}`));
        }
      });
    });

    req.setTimeout(8000, () => {
      req.destroy(new Error('Таймаут подключения к GigaChat OAuth (8s)'));
    });

    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

// Вызов Chat Completions GigaChat (через актуальный эндпоинт api.giga.chat)
function callGigaChatCompletions(accessToken, messages, model = 'GigaChat-2') {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({
      model: model,
      messages: messages,
      temperature: 0.55,
      max_tokens: 5500
    });

    const options = {
      hostname: 'api.giga.chat',
      port: 443,
      path: '/v1/chat/completions',
      method: 'POST',
      agent: false,
      rejectUnauthorized: false,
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
              usage: parsed.usage || null
            });
          } catch (e) {
            reject(new Error(`Ошибка парсинга ответа GigaChat: ${e.message}`));
          }
        } else {
          reject(new Error(`GigaChat completions статус ${res.statusCode}: ${data}`));
        }
      });
    });

    req.setTimeout(80000, () => {
      req.destroy(new Error('Таймаут ответа модели GigaChat (80s)'));
    });

    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

// Главная точка входа для Yandex Cloud Functions
export async function handler(event, context) {
  if (context) {
    context.callbackWaitsForEmptyEventLoop = false;
  }

  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
    'Access-Control-Max-Age': '86400'
  };

  const method = event.httpMethod || event.method || 'POST';

  if (method === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: corsHeaders,
      body: ''
    };
  }

  const gigachatKey = (process.env.GIGACHAT_AUTH_KEY || '').trim();
  const gigachatScope = process.env.GIGACHAT_SCOPE || 'GIGACHAT_API_PERS';

  // GET: Health Check и диагностика
  if (method === 'GET') {
    const isProbe = (event.queryStringParameters && event.queryStringParameters.probe);
    if (isProbe) {
      const results = {};
      const t0 = Date.now();

      // 1. DNS check
      try {
        const dnsRes = await new Promise((resolve, reject) => {
          dns.lookup('ngw.devices.sberbank.ru', { family: 4 }, (err, addr) => {
            if (err) reject(err); else resolve(addr);
          });
        });
        results.dns = { ok: true, ip: dnsRes };
      } catch (e) {
        results.dns = { ok: false, error: e.message };
      }

      // 2. TCP connect check to 9443 (timeout 4s)
      try {
        const targetIp = results.dns?.ip || '185.157.96.243';
        const tcpRes = await new Promise((resolve, reject) => {
          const sock = net.connect(9443, targetIp);
          sock.setTimeout(4000, () => {
            sock.destroy(new Error('TCP timeout 4s to 9443'));
          });
          sock.on('connect', () => {
            sock.destroy();
            resolve('connected');
          });
          sock.on('error', reject);
        });
        results.tcp9443 = { ok: true, msg: tcpRes };
      } catch (e) {
        results.tcp9443 = { ok: false, error: e.message };
      }

      // 3. TCP connect check to 443 (api.giga.chat)
      try {
        const tcp443Res = await new Promise((resolve, reject) => {
          const sock = net.connect(443, 'api.giga.chat');
          sock.setTimeout(4000, () => {
            sock.destroy(new Error('TCP timeout 4s to 443'));
          });
          sock.on('connect', () => {
            sock.destroy();
            resolve('connected');
          });
          sock.on('error', reject);
        });
        results.tcp443 = { ok: true, msg: tcp443Res };
      } catch (e) {
        results.tcp443 = { ok: false, error: e.message };
      }

      // 4. OAuth test with TLS 1.2
      let testToken = null;
      try {
        testToken = await getGigaChatToken(gigachatKey, gigachatScope);
        results.oauth = { ok: true, tokenPrefix: testToken.substring(0, 15) + '...' };
      } catch (e) {
        results.oauth = { ok: false, error: e.message };
      }

      // 5. Minimal Completions test
      if (testToken) {
        const tComp = Date.now();
        try {
          const answer = await callGigaChatCompletions(testToken, [
            { role: 'user', content: 'Ответь одним словом: ТЕСТ' }
          ]);
          const answerText = typeof answer === 'string' ? answer : answer.content;
          results.completions = { ok: true, answer: answerText.slice(0, 50), tookMs: Date.now() - tComp };
        } catch (e) {
          results.completions = { ok: false, error: e.message, tookMs: Date.now() - tComp };
        }
      }

      results.gigachatKeyInfo = {
        keyLength: gigachatKey ? gigachatKey.length : 0,
        scope: gigachatScope
      };

      results.totalTimeMs = Date.now() - t0;
      return {
        statusCode: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(results)
      };
    }

    return {
      statusCode: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'ok',
        service: 'ranepa-gigachat-generator',
        timestamp: new Date().toISOString()
      })
    };
  }

  if (method !== 'POST') {
    return {
      statusCode: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  if (!gigachatKey) {
    return {
      statusCode: 503,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        error: 'GIGACHAT_AUTH_KEY не задан в переменных окружения Yandex Cloud Function.'
      })
    };
  }

  const startTime = Date.now();
  try {
    let body = {};
    if (event.body) {
      const rawText = event.isBase64Encoded
        ? Buffer.from(event.body, 'base64').toString('utf-8')
        : event.body;
      body = typeof rawText === 'string' ? JSON.parse(rawText) : (rawText || {});
    }

    const {
      orgName = 'Социальный партнер',
      contactFio = 'Представитель организации',
      promptText = '',
      sources = [],
      customSystemPrompt = '',
      model = 'GigaChat'
    } = body;

    let materialsText = promptText.trim();
    if (sources && sources.length > 0) {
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

    const defaultSystemPrompt = `Ты — ведущий эксперт Проектного офиса программы «Обучение служением» РАНХиГС (Президентская академия) и федеральный методолог платформы Добро.рф.
Твоя задача: на основе описания организации-партнера и материалов сформулировать ровно 5 ПРИНЦИПИАЛЬНО РАЗНЫХ вариантов проектных задач для студентов под стандарт Добро.рф.
КРИТИЧЕСКИ ВАЖНО: задачи должны полностью отличаться друг от друга по формату решения (без дублирования инструментов):
1. Вариант 1 (Цифровой продукт): сайт, лендинг, чат-бот, база данных, дашборд, карта или калькулятор.
2. Вариант 2 (Очное событие / Концерт): благотворительный концерт, фестиваль, акция, серия встреч или мастер-классов.
3. Вариант 3 (Методический пакет): пособие, регламент, сборник сценариев, дорожная карта или паспорт проекта.
4. Вариант 4 (Исследование и аудит): социологический опрос, глубинные интервью, аудит доступности/процессов, аналитический отчет.
5. Вариант 5 (Медиакампания): серия видеороликов, подкаст, аудиогид, инфографика, просветительская кампания.

Официальные 13 направлений Добро.рф (поле "directions", 1–3 хэштега с #):
${DOBRO_DIRECTIONS.join(', ')}

Теги каталога «Обучение служением» (поле "sl_tags", ОБЯЗАТЕЛЬНО 1–3 точных значения БЕЗ #):
${SL_DIRECTIONS.map((tag) => `- "${tag}"`).join('\n')}
Поле "sl_tags" обязательно в КАЖДОМ из 5 объектов (не может быть пустым!). "Искусство, дизайн" — одна строка; "Ит-решения" — точное написание. Подбирай под формат варианта (цифровой -> "Ит-решения", событие -> "Культура"/"Образование и просвещение", методичка -> "Менеджмент и управление проектами", исследование -> "Социальные исследования", медиа -> "Маркетинг и коммуникации").

Направления подготовки РАНХиГС (ИГСУ) — СТРОГО ТОЛЬКО ИЗ ЭТОГО СПИСКА (поле "igsu_directions", 1–3 значения под конкретную задачу):
${IGSU_DIRECTIONS.join(', ')}

ОТВЕТ ДОЛЖЕН БЫТЬ СТРОГО В ФОРМАТЕ JSON — МАССИВ ИЗ РОВНО 5 ОБЪЕКТОВ. Без markdown-тегов, без лишних слов.
Ключи каждого объекта:
- "variantLabel": название формата (например "Вариант 1 (Цифровой продукт)")
- "task_title": краткое емкое название до 120 символов
- "directions": массив из 1–3 хэштегов Добро.рф
- "sl_tags": массив из 1–3 тегов «Обучение служением»
- "igsu_directions": массив из 1–3 направлений ИГСУ
- "task_description": описание проблемы и пошагового плана студентов
- "target_audience": ТОЛЬКО благополучатели (студенты — исполнители, НЕ благополучатели!)
- "expected_product": конкретный прикладной результат с KPI
- "region": "Москва" (или указанный регион)
- "participation_format": "Онлайн" | "Очный" | "Гибридный"
- "edu_institution_type": "Высшее учебное заведение"
- "ready_for_on_site": true или false
- "additional_info": ресурсы партнера и компетенции студентов выбранных направлений ИГСУ`;

    const activeSystemPrompt = (customSystemPrompt && customSystemPrompt.trim())
      ? customSystemPrompt.trim()
      : defaultSystemPrompt;

    const userPrompt = `Организация: ${orgName}
Куратор/ФИО: ${contactFio}
Описание задачи и материалы:
${materialsText}

Сформулируй ровно 5 ПРИНЦИПИАЛЬНО РАЗНЫХ вариантов проектных задач (1 — цифровой/ИТ-продукт, 2 — очное мероприятие/концерт, 3 — методический пакет, 4 — исследование/аудит, 5 — медиакампания). Обязательно подбери sl_tags и igsu_directions строго из списков.`;

    // 1. Получаем OAuth-токен GigaChat
    const token = await getGigaChatToken(gigachatKey, gigachatScope);

    // 2. Запрос к модели GigaChat
    const aiResult = await callGigaChatCompletions(token, [
      { role: 'system', content: activeSystemPrompt },
      { role: 'user', content: userPrompt }
    ], model);

    const rawAiResponse = typeof aiResult === 'string' ? aiResult : (aiResult.content || '');
    const usage = typeof aiResult === 'object' ? (aiResult.usage || null) : null;

    // 3. Парсинг ответа
    let jsonStr = rawAiResponse.trim();
    if (jsonStr.startsWith('```json')) {
      jsonStr = jsonStr.replace(/^```json/, '').replace(/```$/, '').trim();
    } else if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.replace(/^```/, '').replace(/```$/, '').trim();
    }

    let parsedTasks = [];
    try {
      parsedTasks = JSON.parse(jsonStr);
    } catch (e) {
      const start = jsonStr.indexOf('[');
      const end = jsonStr.lastIndexOf(']');
      if (start !== -1 && end !== -1 && end > start) {
        parsedTasks = JSON.parse(jsonStr.substring(start, end + 1));
      } else {
        const objStart = jsonStr.indexOf('{');
        const objEnd = jsonStr.lastIndexOf('}');
        if (objStart !== -1 && objEnd !== -1 && objEnd > objStart) {
          const single = JSON.parse(jsonStr.substring(objStart, objEnd + 1));
          parsedTasks = single.tasks && Array.isArray(single.tasks) ? single.tasks : [single];
        } else {
          throw new Error('Модель вернула некорректный JSON');
        }
      }
    }

    if (!Array.isArray(parsedTasks)) {
      if (parsedTasks && parsedTasks.tasks && Array.isArray(parsedTasks.tasks)) {
        parsedTasks = parsedTasks.tasks;
      } else if (typeof parsedTasks === 'object' && parsedTasks !== null) {
        parsedTasks = [parsedTasks];
      }
    }

    if (!Array.isArray(parsedTasks) || parsedTasks.length === 0) {
      throw new Error('Пустой список задач от модели');
    }

    const fallbackLabels = [
      'Вариант 1 (Цифровой продукт)',
      'Вариант 2 (Очное событие / Концерт)',
      'Вариант 3 (Методический пакет)',
      'Вариант 4 (Исследование и аудит)',
      'Вариант 5 (Медиакампания)'
    ];

    const normalizedTasks = parsedTasks.map((t, idx) => {
      let dirs = Array.isArray(t.directions) ? t.directions : ['#МЫВМЕСТЕ'];
      dirs = dirs.map((d) => (d.startsWith('#') ? d : `#${d}`)).filter((d) => DOBRO_DIRECTIONS.includes(d));
      if (dirs.length === 0) dirs = ['#МЫВМЕСТЕ'];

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
        id: `gigachat-yandex-${Date.now()}-${idx}`,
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

    return {
      statusCode: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        status: 'success',
        provider: 'gigachat-yandex-cloud',
        modelUsed: model,
        tasks: normalizedTasks,
        usage,
        durationMs: Date.now() - startTime,
        systemPromptUsed: activeSystemPrompt,
        rawContent: rawAiResponse
      })
    };
  } catch (error) {
    console.error('Ошибка генерации задач в Yandex Cloud Functions:', error);
    return {
      statusCode: 500,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        error: error.message || 'Ошибка генерации задач'
      })
    };
  }
}
