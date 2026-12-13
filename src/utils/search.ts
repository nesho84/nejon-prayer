import { Surah } from "@/types/quran.types";

// One simple spelling for a surah name, so local spellings ("bekare", "ihlas", "šems") match the written name
export const simplifySurahName = (text: string): string =>
  text
    .toLowerCase()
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

// True when the typed text finds the surah: its written name (also in a local spelling), Arabic name or number
export const matchesSurahSearch = (surah: Surah, query: string): boolean => {
  const q = query.toLowerCase().trim();
  const simpleQ = simplifySurahName(q);
  return (
    surah.transliteration.toLowerCase().includes(q) ||
    (simpleQ !== "" && simplifySurahName(surah.transliteration).includes(simpleQ)) ||
    surah.name.includes(q) ||
    String(surah.id).includes(q)
  );
};
