import type { FastifyInstance } from "fastify";
import type { SearchFilters } from "@nexus/card-data";
import { fetchYgoCards, getCardAdapter, type CardGame } from "@nexus/card-data";
import { searchGameCards } from "@nexus/card-data";

const COLOR_ENUM = ["W", "U", "B", "R", "G", "C"];

function parseListParam(raw: unknown): string[] {
  if (typeof raw !== "string" || raw === "") return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

interface SearchQuery {
  q?: string;
  colors?: string;
  type?: string;
  limit?: string;
  game?: string;
}

export async function registerCardsRoutes(app: FastifyInstance): Promise<void> {
  // §4.4 — GET /api/cards/search?q=&colors=&type=&limit= → { cards: Card[] }
  app.get<{ Querystring: SearchQuery }>("/search", async (request, reply) => {
    const q = (request.query.q ?? "").trim();
    const game = (request.query.game ?? "mtg") as CardGame;
    if (!["mtg", "ygo", "pokemon"].includes(game)) {
      reply.code(400);
      return { error: "game must be one of: mtg, ygo, pokemon" };
    }
    const limitRaw = Number(request.query.limit);
    const limit = Number.isNaN(limitRaw) ? 10 : Math.min(Math.max(Math.floor(limitRaw), 1), 50000);

    const colors = parseListParam(request.query.colors).filter((c) => COLOR_ENUM.includes(c));
    const filters: SearchFilters = {
      // search.ts re-validates color letters at runtime; cast satisfies TS.
      colors: (colors.length ? colors : undefined) as SearchFilters["colors"],
      types: parseListParam(request.query.type),
      limit,
    };

    const { data: cards, total } = game === "ygo"
      ? searchGameCards(await fetchYgoCards(q), q, filters)
      : getCardAdapter(game).search(q, filters);
    return { cards, total };
  });

  // §4.4 — GET /api/cards/:id → a single Card
  app.get<{ Params: { id: string }; Querystring: { game?: string } }>("/:id", async (request, reply) => {
    const game = (request.query.game ?? "mtg") as CardGame;
    if (!["mtg", "ygo", "pokemon"].includes(game)) {
      reply.code(400);
      return { error: "game must be one of: mtg, ygo, pokemon" };
    }
    const card = getCardAdapter(game).getById(request.params.id);
    if (!card) {
      reply.code(404);
      return { error: `no card with id ${request.params.id} in the archive` };
    }
    return card;
  });
}
