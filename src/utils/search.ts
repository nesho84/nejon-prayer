import { Surah } from "@/types/quran.types";

// Cyrillic letters (Macedonian keyboard) as Latin, so "Јасин" reads as "jasin"
const CYRILLIC_TO_LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", ѓ: "gj", е: "e", ж: "zh", з: "z", ѕ: "dz", и: "i", ј: "j", к: "k",
  л: "l", љ: "lj", м: "m", н: "n", њ: "nj", о: "o", п: "p", р: "r", с: "s", т: "t", ќ: "kj", у: "u", ф: "f",
  х: "h", ц: "c", ч: "ch", џ: "dz", ш: "sh",
};

// A last letter (also Cyrillic т) that may be the first half of xh, th or dž, so "hix" still finds Al-Hijr while typing "hixhr"
const UNFINISHED_SOUND: Record<string, string> = { x: "xh", t: "th", т: "th", d: "dž" };

// One simple spelling for a surah name, so local spellings ("bekare", "ihlas", "šems") match the written name
export const simplifySurahName = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[а-шѓѕјљњќџ]/g, (c) => CYRILLIC_TO_LATIN[c] ?? c)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // ë→e, š→s, ç→c, â→a, İ→i
    .replace(/ı/g, "i")
    .replace(/xh|dz/g, "y") // Albanian xh, Bosnian dž
    .replace(/[^a-z0-9]/g, "") // spaces, hyphens, apostrophes
    .replace(/kh/g, "h")
    .replace(/gh/g, "g")
    .replace(/sh/g, "s")
    .replace(/dh/g, "z")
    .replace(/th/g, "s")
    .replace(/q/g, "k")
    .replace(/[jc]/g, "y") // Turkish c
    .replace(/[wv]/g, "u")
    .replace(/e/g, "a")
    .replace(/(.)\1+/g, "$1") // double letters
    .replace(/ah$/, "a"); // Fatihah = Fatiha

const matchesSimpleName = (surah: Surah, text: string): boolean => {
  const simpleText = simplifySurahName(text);
  return simpleText !== "" && simplifySurahName(surah.transliteration).includes(simpleText);
};

// True when the typed text finds the surah: its written name (also in a local spelling), Arabic name or number
export const matchesSurahSearch = (surah: Surah, query: string): boolean => {
  const q = query.toLowerCase().trim();
  const ending = UNFINISHED_SOUND[q.slice(-1)];
  return (
    surah.transliteration.toLowerCase().includes(q) ||
    matchesSimpleName(surah, q) ||
    (ending !== undefined && matchesSimpleName(surah, q.slice(0, -1) + ending)) ||
    surah.name.includes(q) ||
    String(surah.id).includes(q)
  );
};
