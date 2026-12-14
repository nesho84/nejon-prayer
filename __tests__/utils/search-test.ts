import { Surah } from '@/types/quran.types';
import { matchesSurahSearch, simplifySurahName } from '@/utils/search';

const surah = (id: number, transliteration: string, name = ''): Surah =>
  ({ id, transliteration, name, translation: '', type: 'meccan', total_verses: 0 });

describe('simplifySurahName', () => {
  it('drops case, accents, spaces and punctuation', () => {
    expect(simplifySurahName('Ya-Sin')).toBe('yasin');
    expect(simplifySurahName('Yâsîn')).toBe('yasin');
    expect(simplifySurahName("Ali 'Imran")).toBe('alimran');
  });

  it('writes sounds that languages spell differently the same way', () => {
    expect(simplifySurahName('Al-Baqarah')).toBe('albakara');
    expect(simplifySurahName('Bekare')).toBe('bakara');
    expect(simplifySurahName('Al-Ikhlas')).toBe('alihlas');
    expect(simplifySurahName('Ihlas')).toBe('ihlas');
  });

  it('returns an empty text for a script it does not read', () => {
    expect(simplifySurahName('البقرة')).toBe('');
  });
});

describe('matchesSurahSearch', () => {
  it.each([
    ['yasin', 36, 'Ya-Sin'],
    ['ya sin', 36, 'Ya-Sin'],
    ['jasin', 36, 'Ya-Sin'],
    ['al baqarah', 2, 'Al-Baqarah'],
    ['bekare', 2, 'Al-Baqarah'],
    ['bakara', 2, 'Al-Baqarah'],
    ['ihlas', 112, 'Al-Ikhlas'],
    ['kehf', 18, 'Al-Kahf'],
    ['šems', 91, 'Ash-Shams'],
    ['shems', 91, 'Ash-Shams'],
    ['xhumua', 62, "Al-Jumu'ah"],
    ['tevbe', 9, 'At-Tawbah'],
    ['kevser', 108, 'Al-Kawthar'],
    ['Јасин', 36, 'Ya-Sin'],
    ['Бекаре', 2, 'Al-Baqarah'],
    ['Шемс', 91, 'Ash-Shams'],
  ])('finds "%s" in surah %i (%s)', (query, id, name) => {
    expect(matchesSurahSearch(surah(id, name), query)).toBe(true);
  });

  it('still finds a name while it is being typed', () => {
    expect(matchesSurahSearch(surah(112, 'Al-Ikhlas'), 'ik')).toBe(true);
  });

  it.each([
    ['hix', 15, 'Al-Hijr'],
    ['hid', 15, 'Al-Hijr'],
    ['tekat', 102, 'At-Takathur'],
    ['фат', 48, 'Al-Fath'],
  ])('still finds "%s" halfway through xh, dž or th in surah %i (%s)', (query, id, name) => {
    expect(matchesSurahSearch(surah(id, name), query)).toBe(true);
  });

  it('finds a surah by its Arabic name and its number', () => {
    const baqarah = surah(2, 'Al-Baqarah', 'البقرة');
    expect(matchesSurahSearch(baqarah, 'البقرة')).toBe(true);
    expect(matchesSurahSearch(baqarah, '2')).toBe(true);
  });

  it('finds nothing for an unknown text', () => {
    expect(matchesSurahSearch(surah(2, 'Al-Baqarah', 'البقرة'), 'xyz')).toBe(false);
  });

  it('does not find spellings with other vowels (known gap)', () => {
    expect(matchesSurahSearch(surah(62, "Al-Jumu'ah"), 'cuma')).toBe(false);
  });
});
