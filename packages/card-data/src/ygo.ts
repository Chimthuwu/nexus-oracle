import type { Card } from "./types";
import { get } from "node:https";

interface YgoApiCard {
  id: number;
  name: string;
  type?: string;
  desc?: string;
  race?: string;
  atk?: number;
  def?: number;
  level?: number;
  attribute?: string;
  card_sets?: Array<{ set_code?: string; set_name?: string; set_rarity?: string }>;
  card_images?: Array<{ image_url?: string; image_url_cropped?: string }>;
}

const rarity = (value?: string): Card["rarity"] => {
  const normalized = value?.toLowerCase();
  if (normalized?.includes("ultra") || normalized?.includes("secret") || normalized?.includes("rare")) return "rare";
  if (normalized?.includes("common")) return "common";
  return "uncommon";
};

export function normalizeYgoCard(source: YgoApiCard): Card {
  const image = source.card_images?.[0];
  const set = source.card_sets?.[0];
  const monsterStats = source.atk == null ? "" : `ATK/${source.atk}${source.def == null ? "" : ` DEF/${source.def}`}`;
  const level = source.level == null ? "" : `Level ${source.level}`;
  const detail = [source.attribute, source.race, level, monsterStats].filter(Boolean).join(" · ");
  const url = image?.image_url ?? "";

  return {
    id: `ygo-${source.id}`,
    name: source.name,
    manaCost: "",
    manaValue: source.level ?? 0,
    typeLine: source.type ?? "Card",
    oracleText: [detail, source.desc].filter(Boolean).join("\n"),
    colors: source.attribute ? [source.attribute] : [],
    colorIdentity: source.attribute ? [source.attribute] : [],
    rarity: rarity(set?.set_rarity),
    ...(source.atk == null ? {} : { power: String(source.atk) }),
    ...(source.def == null ? {} : { toughness: String(source.def) }),
    set: set?.set_code ?? "",
    setName: set?.set_name ?? "Yu-Gi-Oh!",
    artCropUrl: image?.image_url_cropped ?? url,
    imageUrl: url,
    keywords: [source.attribute, source.race].filter((value): value is string => Boolean(value)),
  };
}

export async function fetchYgoCards(query: string): Promise<Card[]> {
  const suffix = query.trim() ? `?fname=${encodeURIComponent(query.trim())}` : "";
  const payload = await new Promise<{ data?: YgoApiCard[] }>((resolve, reject) => {
    const request = get(`https://db.ygoprodeck.com/api/v7/cardinfo.php${suffix}`, { timeout: 12_000 }, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk: string) => { body += chunk; });
      response.on("end", () => {
        if (response.statusCode !== 200) return reject(new Error(`YGOPRODeck returned HTTP ${response.statusCode}`));
        try {
          resolve(JSON.parse(body) as { data?: YgoApiCard[] });
        } catch (error) {
          reject(error);
        }
      });
    });
    request.on("timeout", () => request.destroy(new Error("YGOPRODeck request timed out")));
    request.on("error", reject);
  });
  return (payload.data ?? []).map(normalizeYgoCard);
}