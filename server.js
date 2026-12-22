// server.js
// Универсальный Node.js сервер для Amvera Cloud / Docker / локального запуска
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import generateHandler from './api/generate.js';
import balanceHandler from './api/balance.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

const DATA_DIR = path.join(__dirname, 'local_data');
const SUBMISSIONS_FILE = path.join(DATA_DIR, 'submissions.json');
const OFFICE_STATUSES = ['рассмотрение', 'доработка', 'согласование', 'принят', 'отказано'];

function readSubmissions() {
  try {
    if (!fs.existsSync(SUBMISSIONS_FILE)) return [];
    const raw = fs.readFileSync(SUBMISSIONS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function writeSubmissions(list) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(SUBMISSIONS_FILE, JSON.stringify(list, null, 2), 'utf-8');
}

app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// API маршруты
app.all('/api/generate', (req, res) => generateHandler(req, res));
app.all('/api/balance', (req, res) => balanceHandler(req, res));

// Локальное хранилище заявок для Проектного офиса (только на этом Mac)
app.get('/api/submissions', (req, res) => {
  const list = readSubmissions();
  return res.status(200).json({ submissions: list });
});

app.post('/api/submissions', (req, res) => {
  const body = req.body || {};
  const list = readSubmissions();
  const nextNum = String(list.length + 1).padStart(3, '0');
  const year = new Date().getFullYear();
  const id = `PO-${year}-${nextNum}`;

  const record = {
    id,
    createdAt: new Date().toLocaleString('ru-RU'),
    createdAtIso: new Date().toISOString(),
    status: 'рассмотрение',
    task_title: String(body.task_title || 'Без названия').slice(0, 200),
    task_description: String(body.task_description || '').slice(0, 4000),
    igsu_directions: Array.isArray(body.igsu_directions) ? body.igsu_directions : [],
    directions: Array.isArray(body.directions) ? body.directions : [],
    target_audience: String(body.target_audience || '').slice(0, 3000),
    expected_product: String(body.expected_product || '').slice(0, 3000),
    region: String(body.region || 'Москва'),
    participation_format: String(body.participation_format || 'Гибридный'),
    orgName: String(body.orgName || ''),
    contactFio: String(body.contactFio || ''),
    contactPhone: String(body.contactPhone || ''),
    contactEmail: String(body.contactEmail || '')
  };

  list.unshift(record);
  writeSubmissions(list);
  return res.status(201).json({ submission: record });
});

app.patch('/api/submissions/:id', (req, res) => {
  const targetId = req.params.id;
  const nextStatus = req.body?.status;
  const nextEmail = req.body?.contactEmail ?? req.body?.notifyEmail;

  if (nextStatus !== undefined && !OFFICE_STATUSES.includes(nextStatus)) {
    return res.status(400).json({ error: 'Недопустимый статус заявки' });
  }
  const list = readSubmissions();
  const idx = list.findIndex((item) => item.id === targetId);
  if (idx === -1) {
    return res.status(404).json({ error: 'Заявка не найдена' });
  }

  const updated = {
    ...list[idx],
    updatedAt: new Date().toLocaleString('ru-RU')
  };
  if (nextStatus !== undefined) {
    updated.status = nextStatus;
  }
  if (nextEmail !== undefined) {
    const cleanEmail = String(nextEmail).trim();
    updated.contactEmail = cleanEmail;
    updated.notifyEmail = cleanEmail;
  }

  list[idx] = updated;
  writeSubmissions(list);
  return res.status(200).json({ submission: list[idx] });
});

// Раздача статических файлов собранного фронтенда
app.use(express.static(path.join(__dirname, 'dist')));

// SPA fallback: все остальные GET-запросы отдают index.html
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// Обязательно слушаем 0.0.0.0 для Amvera
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Сервер «Обучение служением» РАНХиГС успешно запущен на порту ${PORT}`);
});
