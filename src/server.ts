import express from "express";
import cors from "cors";
import { ItemsResponse, StateDTO } from "./types.js";
import { currentSortedIds, getStateDTO, updateState, Limits } from "./state.js";
import { computePage, parseIntParam, parseSortedIdsParam } from "./util.js";

const app = express();

// Настройка CORS для production
const corsOptions = {
  origin: process.env.NODE_ENV === 'production' 
    ? [
        'https://dndclient-vladimirkirdan.amvera.io', // Публичный домен клиента
        'https://amvera-vladimirkirdan-run-dndclient', // Внутренний домен клиента (если есть)
        'amvera-vladimirkirdan-run-dndclient', // Внутренний домен без .amvera.io
        'amvera-vladimirkirdan-run-dndback', // Внутренний домен бэкенда
        'http://amvera-vladimirkirdan-run-dndback', // HTTP версия
        'https://amvera-vladimirkirdan-run-dndback', // HTTPS версия
        'https://dndback-vladimirkirdan.amvera.io',
        'http://dndback-vladimirkirdan.amvera.io'
      ]
    : true, // В development разрешаем все
  credentials: true
};

app.use(cors(corsOptions));
app.use(express.json());

/**
 * GET /items
 * Query:
 *  - offset: number >= 0
 *  - limit: number > 0
 *  - search?: string
 *  - sortedIds?: array (comma-separated or repeated) — optional override
 *
 * ВАЖНО: контекст сортировки = строка поиска ('' если нет поиска).
 */
app.get("/items", (req, res) => {
  try {
    const offset = parseIntParam(req.query.offset, "offset", 0);
    const limit = parseIntParam(req.query.limit, "limit", 1);
    if (limit > 200) {
      // guardrail (client uses 20); adjust if needed
      return res.status(400).json({ error: "Limit too large" });
    }

    const search =
      typeof req.query.search === "string" && req.query.search.length > 0
        ? req.query.search
        : undefined;

    const context = search ?? ""; // ключ для сортировки
    const override = parseSortedIdsParam(req.query.sortedIds);
    const effectiveSorted = (override && override.length > 0)
      ? override
      : currentSortedIds(context);

    const { page, total } = computePage(offset, limit, effectiveSorted, search);
    const payload: ItemsResponse = { items: page, total };
    res.json(payload);
  } catch (e: any) {
    res.status(400).json({ error: e.message ?? "Bad request" });
  }
});

/** GET /state?context=<search> — возвращает состояние для данного контекста сортировки */
app.get("/state", (req, res) => {
  const context = typeof req.query.context === "string" ? req.query.context : "";
  const dto = getStateDTO(context);
  res.json(dto);
});

/**
 * POST /state?context=<search> — обновляет selection (глобально) и/или sortedIds для переданного контекста
 * Body: { selectedIds?: number[], sortedIds?: number[] } (max 20 для sortedIds)
 */
app.post("/state", (req, res) => {
  try {
    const context = typeof req.query.context === "string" ? req.query.context : "";
    const body = req.body as Partial<StateDTO>;
    const updated = updateState(body, context);
    res.json(updated);
  } catch (e: any) {
    res.status(400).json({ error: e.message ?? "Invalid payload" });
  }
});

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

const HOST = process.env.HOST ?? '0.0.0.0';
const PORT = Number(process.env.PORT ?? 80);

app.listen(PORT, HOST, () => {
  // eslint-disable-next-line no-console
  console.log(`[server] Listening on http://${HOST}:${PORT}`);
  // eslint-disable-next-line no-console
  console.log(`[server] IDs range: ${Limits.MIN_ID}..${Limits.MAX_ID}, pageSize=${Limits.PAGE_SIZE}`);
});
