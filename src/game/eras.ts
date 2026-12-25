/** Épocas do Japão, em ordem. Toda construção do catálogo lembra uma delas. */
export const ERAS = [
  { id: 'jomon', name: 'Jomon', years: 'de 14.000 a 900 a.C.' },
  { id: 'yayoi', name: 'Yayoi', years: 'de 900 a.C. a 250' },
  { id: 'kofun', name: 'Kofun', years: 'de 250 a 538' },
  { id: 'asuka', name: 'Asuka', years: 'de 538 a 710' },
  { id: 'nara', name: 'Nara', years: 'de 710 a 794' },
  { id: 'heian', name: 'Heian', years: 'de 794 a 1185' },
  { id: 'kamakura', name: 'Kamakura', years: 'de 1185 a 1333' },
  { id: 'muromachi', name: 'Muromachi', years: 'de 1336 a 1573' },
  { id: 'momoyama', name: 'Azuchi-Momoyama', years: 'de 1573 a 1603' },
  { id: 'edo', name: 'Edo', years: 'de 1603 a 1868' },
  { id: 'meiji', name: 'Meiji', years: 'de 1868 a 1912' },
  { id: 'taisho', name: 'Taisho', years: 'de 1912 a 1926' },
  { id: 'showa', name: 'Showa', years: 'de 1926 a 1989' },
  { id: 'heisei', name: 'Heisei', years: 'de 1989 a 2019' },
  { id: 'reiwa', name: 'Reiwa', years: 'desde 2019' },
] as const;

export type Era = (typeof ERAS)[number];
