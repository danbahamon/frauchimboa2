import type {
  PracticePack,
  PracticePackBundle,
  PracticeQuestion,
  PracticeSection,
} from '../types/practicePack';

export interface ManifestFile {
  packs: string[];
}

export interface FlattenedQuestion {
  question: PracticeQuestion;
  section: PracticeSection;
  globalIndex: number;
}

export function isPracticePack(value: unknown): value is PracticePack {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  return obj.format === 'mfc-practice-pack/1' && Array.isArray(obj.sections);
}

export function isPracticePackBundle(value: unknown): value is PracticePackBundle {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  return obj.format === 'mfc-practice-bundle/1' && Array.isArray(obj.packs);
}

export function parsePackJson(data: unknown): PracticePack[] {
  if (isPracticePack(data)) {
    return [data];
  }
  if (isPracticePackBundle(data)) {
    return data.packs.filter(isPracticePack);
  }
  throw new Error(
    'Unbekanntes JSON-Format. Erwartet wird "mfc-practice-pack/1" oder "mfc-practice-bundle/1".'
  );
}

export async function loadManifestPacks(): Promise<{
  packs: PracticePack[];
  errors: string[];
}> {
  const packs: PracticePack[] = [];
  const errors: string[] = [];

  try {
    const res = await fetch('/packs/manifest.json', { cache: 'no-cache' });
    if (!res.ok) {
      throw new Error(`Manifest konnte nicht geladen werden (HTTP ${res.status})`);
    }
    const manifest = (await res.json()) as ManifestFile;
    const files = Array.isArray(manifest.packs) ? manifest.packs : [];

    const results = await Promise.all(
      files.map(async (filename) => {
        try {
          const packRes = await fetch(`/packs/${filename}`, { cache: 'no-cache' });
          if (!packRes.ok) {
            throw new Error(`HTTP ${packRes.status}`);
          }
          const json = await packRes.json();
          return { filename, parsed: parsePackJson(json), error: null };
        } catch (err) {
          return {
            filename,
            parsed: [] as PracticePack[],
            error: `${filename}: ${err instanceof Error ? err.message : 'Ladefehler'}`,
          };
        }
      })
    );

    for (const item of results) {
      if (item.error) {
        errors.push(item.error);
      } else {
        packs.push(...item.parsed);
      }
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Manifest-Fehler');
  }

  return { packs, errors };
}

export async function loadPackFile(file: File): Promise<PracticePack[]> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`"${file.name}" ist keine gültige JSON-Datei.`);
  }
  const packs = parsePackJson(parsed);
  if (packs.length === 0) {
    throw new Error(`"${file.name}" enthält keine gültigen Übungspakete.`);
  }
  return packs;
}

export function flattenQuestions(pack: PracticePack): FlattenedQuestion[] {
  const list: FlattenedQuestion[] = [];
  let globalIndex = 0;
  for (const section of pack.sections) {
    for (const question of section.questions) {
      list.push({ question, section, globalIndex });
      globalIndex += 1;
    }
  }
  return list;
}
