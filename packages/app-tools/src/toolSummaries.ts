export type ToolSummary = { pt: string; en: string };
export type ToolSummarizer = (result: unknown) => ToolSummary | undefined;

// Result metadata is optional and independent of the MCP/WebMCP payload.
const nouns = {
  boxes: { pt: ["nenhuma caixa", "caixa", "caixas"], en: ["no boxes", "box", "boxes"] },
  items: { pt: ["nenhum item", "item", "itens"], en: ["no items", "item", "items"] },
  photos: { pt: ["nenhuma foto", "foto", "fotos"], en: ["no photos", "photo", "photos"] },
  audios: { pt: ["nenhum áudio", "áudio", "áudios"], en: ["no recordings", "recording", "recordings"] },
  pending: { pt: ["nenhuma mídia pendente", "mídia pendente", "mídias pendentes"], en: ["no pending media", "pending file", "pending files"] },
  furniture: { pt: ["nenhum móvel", "móvel", "móveis"], en: ["no furniture", "piece of furniture", "pieces of furniture"] },
  rooms: { pt: ["nenhum cômodo", "cômodo", "cômodos"], en: ["no rooms", "room", "rooms"] },
  materials: { pt: ["nenhum material", "material", "materiais"], en: ["no materials", "material", "materials"] },
  models: { pt: ["nenhum modelo", "modelo", "modelos"], en: ["no models", "model", "models"] },
  moves: { pt: ["nenhuma mudança", "mudança", "mudanças"], en: ["no moves", "move", "moves"] },
} as const;

type Noun = keyof typeof nouns;
type Counts = Partial<Record<Noun, number>>;
const number = { pt: new Intl.NumberFormat("pt-BR"), en: new Intl.NumberFormat("en-US") };

function summary(counts: Counts): ToolSummary | undefined {
  const known = (Object.entries(counts) as [Noun, number | undefined][]).filter(
    (entry): entry is [Noun, number] => typeof entry[1] === "number" && Number.isSafeInteger(entry[1]) && entry[1] >= 0,
  );
  const positive = known.filter(([, count]) => count > 0);
  const relevant = positive.length ? positive : known.slice(0, 1);
  if (!relevant.length) return undefined;
  const localized = (language: keyof ToolSummary) => relevant.map(([noun, count]) => {
    const [none, single, plural] = nouns[noun][language];
    return count === 0 ? none : `${number[language].format(count)} ${count === 1 ? single : plural}`;
  }).join(" · ");
  return { pt: localized("pt"), en: localized("en") };
}

function field(value: unknown, name: string): unknown {
  return value && typeof value === "object" ? (value as Record<string, unknown>)[name] : undefined;
}
function list(value: unknown, name: string): readonly unknown[] | undefined {
  const entries = field(value, name);
  return Array.isArray(entries) ? entries : undefined;
}

/** For tools returning one or more collections under their domain keys. */
export function summarizeLists(...keys: Noun[]): ToolSummarizer {
  return (result) => {
    const counts: Counts = {};
    for (const key of keys) {
      const values = list(result, key);
      if (values) counts[key] = values.length;
      // Transport omits empty arrays; infer zero only for a JSON object with an absent key.
      else if (result && typeof result === "object" && !Array.isArray(result) && !(key in result)) counts[key] = 0;
    }
    return summary(counts);
  };
}

export const summarizeBoxSearch: ToolSummarizer = (result) => {
  const hits = list(result, "hits") ?? (typeof field(result, "mode") === "string" ? [] : undefined);
  if (!hits) return undefined;
  const boxes = new Set<string>();
  const photos = new Set<string>();
  const audios = new Set<string>();
  for (const hit of hits) {
    const code = field(hit, "boxCode");
    if (typeof code === "string" && code) boxes.add(code);
    const path = field(hit, "path");
    if (typeof path !== "string" || !path) continue;
    const source = field(hit, "source");
    if (source === "photo_description" || source === "photo_text") photos.add(path);
    if (source === "audio_transcript") audios.add(path);
  }
  if (hits.length && !boxes.size) return undefined;
  return summary({ boxes: boxes.size, photos: photos.size, audios: audios.size });
};

export const summarizePendingReview: ToolSummarizer = (result) => {
  const boxes = list(result, "boxes") ?? (field(result, "boxCount") === 0 ? [] : undefined);
  if (!boxes) return undefined;
  return summary({
    boxes: boxes.length,
    photos: boxes.reduce<number>((count, box) => count + (list(box, "photos")?.length ?? 0), 0),
    audios: boxes.reduce<number>((count, box) => count + (list(box, "audios")?.length ?? 0), 0),
  });
};

export const summarizeBox: ToolSummarizer = (result) => {
  const items = list(result, "items");
  const boxPhotos = list(result, "photos");
  if (!items || !boxPhotos) return undefined;
  const photos = items.reduce<number>((count, item) => count + (list(item, "photos")?.length ?? 0), boxPhotos.length);
  const audios = field(result, "audioCount");
  return summary({ items: items.length, photos, ...(typeof audios === "number" ? { audios } : {}) });
};

export const summarizeModels: ToolSummarizer = (result) => {
  const standard = list(result, "standard");
  const models = list(result, "models");
  return standard || models || (result && typeof result === "object" && !Array.isArray(result) && !("standard" in result) && !("models" in result))
    ? summary({ models: (standard?.length ?? 0) + (models?.length ?? 0) }) : undefined;
};

export const summarizeMove: ToolSummarizer = (result) => {
  const totals = field(result, "totals");
  const counts: Counts = {};
  for (const key of ["boxes", "photos", "audios"] as const) {
    const count = field(totals, key);
    if (typeof count === "number") counts[key] = count;
  }
  return summary(counts);
};
