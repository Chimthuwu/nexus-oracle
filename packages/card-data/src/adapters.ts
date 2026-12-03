import { MOCK_CARDS } from "./mockData";
import type { Card } from "./types";
import { searchGameCards, type CardGame, type SearchFilters } from "./search";

export interface CardAdapter {
  game: CardGame;
  cards: readonly Card[];
  search(query: string, filters?: SearchFilters): { data: Card[]; total: number };
  getById(id: string): Card | undefined;
}

const EMPTY_CARDS: readonly Card[] = [];

function createAdapter(game: CardGame, cards: readonly Card[]): CardAdapter {
  return {
    game,
    cards,
    search: (query, filters = {}) => searchGameCards(cards, query, filters),
    getById: (id) => cards.find((card) => card.id === id),
  };
}

const adapters: Record<CardGame, CardAdapter> = {
  mtg: createAdapter("mtg", MOCK_CARDS),
  // Sources are registered in their respective follow-up tasks.
  ygo: createAdapter("ygo", EMPTY_CARDS),
  pokemon: createAdapter("pokemon", EMPTY_CARDS),
};

export function getCardAdapter(game: CardGame = "mtg"): CardAdapter {
  return adapters[game];
}

export function registerCardAdapter(adapter: CardAdapter): void {
  adapters[adapter.game] = adapter;
}
