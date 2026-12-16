export type VocabCategoryId =
  | 'all'
  | 'berufe'
  | 'essen'
  | 'familie'
  | 'ferien'
  | 'freizeit'
  | 'sport'
  | 'freunde'
  | 'geburtstag'
  | 'haustiere'
  | 'kleidung'
  | 'musik'
  | 'ostern'
  | 'schule'
  | 'weihnachten'
  | 'wohnen'
  | 'laender_kontinente'
  | 'land_praesentieren';

export interface VocabWord {
  id: string;
  de: string;
  es: string;
  category: Exclude<VocabCategoryId, 'all'>;
  kind: 'noun' | 'verb' | 'adj' | 'phrase';
  article?: 'der' | 'die' | 'das' | 'die (Pl.)';
  plural?: string;
  isCustom?: boolean;
}

export interface VocabCategoryMeta {
  id: Exclude<VocabCategoryId, 'all'>;
  labelDe: string;
  labelEs: string;
  examPart: 'schriftlich_muendlich_1' | 'muendlich_2';
  quizletUrl?: string;
  keywords: string[];
}

export const VOCAB_CATEGORIES: VocabCategoryMeta[] = [
  {
    id: 'berufe',
    labelDe: 'Berufe',
    labelEs: 'Profesiones',
    examPart: 'schriftlich_muendlich_1',
    quizletUrl: 'https://quizlet.com/_b9t887?x=1qqt&i=28wogb',
    keywords: ['beruf', 'berufe', 'profesion', 'profesiones', 'profession', 'job', 'jobs', 'arbeit'],
  },
  {
    id: 'essen',
    labelDe: 'Essen und Kochen',
    labelEs: 'Comida y cocinar',
    examPart: 'schriftlich_muendlich_1',
    quizletUrl: 'https://quizlet.com/_baqiqi?x=1qqt&i=28wogb',
    keywords: ['essen', 'kochen', 'comida', 'cocinar', 'food', 'cooking', 'lebensmittel', 'obst', 'gemüse'],
  },
  {
    id: 'familie',
    labelDe: 'Familie',
    labelEs: 'La familia',
    examPart: 'schriftlich_muendlich_1',
    quizletUrl: 'https://quizlet.com/_bbnn50?x=1qqt&i=28wogb',
    keywords: ['familie', 'familia', 'family', 'eltern', 'verwandte'],
  },
  {
    id: 'ferien',
    labelDe: 'Ferien und Reisen',
    labelEs: 'Vacaciones y viajes',
    examPart: 'schriftlich_muendlich_1',
    quizletUrl: 'https://quizlet.com/_bay7wr?x=1qqt&i=28wogb',
    keywords: ['ferien', 'reisen', 'urlaub', 'vacaciones', 'viajes', 'travel', 'vacation', 'holiday'],
  },
  {
    id: 'freizeit',
    labelDe: 'Freizeit und Hobbys',
    labelEs: 'Tiempo libre y hobbys',
    examPart: 'schriftlich_muendlich_1',
    quizletUrl: 'https://quizlet.com/_bgefxs?x=1qqt&i=28wogb',
    keywords: ['freizeit', 'hobby', 'hobbys', 'hobbies', 'tiempo libre', 'free time'],
  },
  {
    id: 'sport',
    labelDe: 'Sport',
    labelEs: 'Deporte',
    examPart: 'schriftlich_muendlich_1',
    keywords: ['sport', 'deporte', 'deportes', 'sports'],
  },
  {
    id: 'freunde',
    labelDe: 'Freunde',
    labelEs: 'Los amigos',
    examPart: 'schriftlich_muendlich_1',
    quizletUrl: 'https://quizlet.com/_bgeiq6?x=1qqt&i=28wogb',
    keywords: ['freund', 'freunde', 'freundschaft', 'amigo', 'amigos', 'friends', 'friendship'],
  },
  {
    id: 'geburtstag',
    labelDe: 'Geburtstag & Feiern',
    labelEs: 'Cumpleaños y celebrar',
    examPart: 'schriftlich_muendlich_1',
    quizletUrl: 'https://quizlet.com/_bgel1p?x=1qqt&i=28wogb',
    keywords: ['geburtstag', 'party', 'feier', 'festtage', 'cumpleaños', 'birthday', 'celebrar'],
  },
  {
    id: 'haustiere',
    labelDe: 'Haustiere',
    labelEs: 'Mascotas',
    examPart: 'schriftlich_muendlich_1',
    quizletUrl: 'https://quizlet.com/_bgeqlz?x=1qqt&i=28wogb',
    keywords: ['haustier', 'haustiere', 'tier', 'tiere', 'mascota', 'mascotas', 'pet', 'pets', 'animals'],
  },
  {
    id: 'kleidung',
    labelDe: 'Kleidung',
    labelEs: 'Ropa',
    examPart: 'schriftlich_muendlich_1',
    quizletUrl: 'https://quizlet.com/_bgexgx?x=1qqt&i=28wogb',
    keywords: ['kleidung', 'mode', 'ropa', 'clothes', 'clothing'],
  },
  {
    id: 'musik',
    labelDe: 'Musik',
    labelEs: 'Música',
    examPart: 'schriftlich_muendlich_1',
    quizletUrl: 'https://quizlet.com/_bgiwbr?x=1qqt&i=28wogb',
    keywords: ['musik', 'música', 'musica', 'music', 'instrument', 'instrumente'],
  },
  {
    id: 'ostern',
    labelDe: 'Ostern',
    labelEs: 'Pascua / Semana Santa',
    examPart: 'schriftlich_muendlich_1',
    quizletUrl: 'https://quizlet.com/_bgjisp?x=1qqt&i=28wogb',
    keywords: ['ostern', 'pascua', 'easter', 'osterhase'],
  },
  {
    id: 'schule',
    labelDe: 'Schule',
    labelEs: 'El colegio',
    examPart: 'schriftlich_muendlich_1',
    quizletUrl: 'https://quizlet.com/_bgja1n?x=1qqt&i=28wogb',
    keywords: ['schule', 'colegio', 'escuela', 'school', 'unterricht', 'klassenzimmer'],
  },
  {
    id: 'weihnachten',
    labelDe: 'Weihnachten',
    labelEs: 'Navidad',
    examPart: 'schriftlich_muendlich_1',
    quizletUrl: 'https://quizlet.com/_bgjooh?x=1qqt&i=28wogb',
    keywords: ['weihnachten', 'advent', 'navidad', 'christmas'],
  },
  {
    id: 'wohnen',
    labelDe: 'Stadt und Wohnen',
    labelEs: 'Ciudad y Vivir',
    examPart: 'schriftlich_muendlich_1',
    quizletUrl: 'https://quizlet.com/_bgjf9o?x=1qqt&i=28wogb',
    keywords: ['wohnen', 'stadt', 'haus', 'wohnung', 'ciudad', 'vivir', 'living', 'city', 'house'],
  },
  {
    id: 'laender_kontinente',
    labelDe: 'Länder und Kontinente',
    labelEs: 'Países y continentes',
    examPart: 'muendlich_2',
    quizletUrl: 'https://quizlet.com/_b6ia4e?x=1qqt&i=28wogb',
    keywords: ['länder', 'laender', 'kontinent', 'kontinente', 'países', 'paises', 'continente', 'countries', 'continents'],
  },
  {
    id: 'land_praesentieren',
    labelDe: 'Ein Land präsentieren',
    labelEs: 'Presentar un país',
    examPart: 'muendlich_2',
    quizletUrl: 'https://quizlet.com/_bebwrx?x=1qqt&i=28wogb',
    keywords: ['land präsentieren', 'präsentieren', 'geografie', 'geografía', 'sehenswürdigkeiten', 'hauptstadt', 'mündlich teil 2', 'country presentation'],
  },
];

export const VOCAB_CATEGORY_MAP: Record<Exclude<VocabCategoryId, 'all'>, VocabCategoryMeta> = VOCAB_CATEGORIES.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<Exclude<VocabCategoryId, 'all'>, VocabCategoryMeta>
);

export const VOCAB_CATEGORY_SELECT_OPTIONS: { value: VocabCategoryId; label: string }[] = [
  { value: 'all', label: 'Alle Kategorien (A2 Standard)' },
  ...VOCAB_CATEGORIES.map((c) => ({
    value: c.id as VocabCategoryId,
    label: `${c.labelDe} (${c.labelEs})`,
  })),
];

function w(
  category: Exclude<VocabCategoryId, 'all'>,
  idx: number,
  de: string,
  es: string,
  kind: VocabWord['kind'],
  article?: VocabWord['article'],
  plural?: string
): VocabWord {
  return {
    id: `def_${category}_${idx}`,
    de,
    es,
    category,
    kind,
    article,
    plural,
  };
}

/**
 * Default A2 Vocabulary Bank seeded directly from the 16 official Quizlet sets
 * in 26-27_Themenliste_A2_-_Lista_de_temas_A2.pdf (+ Sport).
 */
export const DEFAULT_GERMAN_VOCAB: VocabWord[] = [
  // 1. Berufe (https://quizlet.com/_b9t887)
  w('berufe', 1, 'Beruf', 'la profesión', 'noun', 'der', 'die Berufe'),
  w('berufe', 2, 'Lehrer', 'el profesor', 'noun', 'der', 'die Lehrer'),
  w('berufe', 3, 'Lehrerin', 'la profesora', 'noun', 'die', 'die Lehrerinnen'),
  w('berufe', 4, 'Polizist', 'el policía', 'noun', 'der', 'die Polizisten'),
  w('berufe', 5, 'Polizistin', 'la mujer policía', 'noun', 'die', 'die Polizistinnen'),
  w('berufe', 6, 'Architekt', 'el arquitecto', 'noun', 'der', 'die Architekten'),
  w('berufe', 7, 'Tischler', 'el carpintero', 'noun', 'der', 'die Tischler'),
  w('berufe', 8, 'Elektriker', 'el electricista', 'noun', 'der', 'die Elektriker'),
  w('berufe', 9, 'Maurer', 'el albañil', 'noun', 'der', 'die Maurer'),
  w('berufe', 10, 'Feuerwehrmann', 'el bombero', 'noun', 'der', 'die Feuerwehrleute'),
  w('berufe', 11, 'Krankenpfleger', 'el enfermero', 'noun', 'der', 'die Krankenpfleger'),
  w('berufe', 12, 'Arzt', 'el doctor', 'noun', 'der', 'die Ärzte'),
  w('berufe', 13, 'Ärztin', 'la doctora', 'noun', 'die', 'die Ärztinnen'),
  w('berufe', 14, 'Ingenieur', 'el ingeniero', 'noun', 'der', 'die Ingenieure'),
  w('berufe', 15, 'Anwalt', 'el abogado', 'noun', 'der', 'die Anwälte'),
  w('berufe', 16, 'Pilot', 'el piloto', 'noun', 'der', 'die Piloten'),
  w('berufe', 17, 'Flugbegleiter', 'el auxiliar de vuelo', 'noun', 'der', 'die Flugbegleiter'),
  w('berufe', 18, 'Tierarzt', 'el veterinario', 'noun', 'der', 'die Tierärzte'),

  // 2. Essen (https://quizlet.com/_baqiqi)
  w('essen', 1, 'Essen', 'la comida', 'noun', 'das', '—'),
  w('essen', 2, 'Gemüse', 'las verduras', 'noun', 'das', '—'),
  w('essen', 3, 'Obst', 'las frutas', 'noun', 'das', '—'),
  w('essen', 4, 'Fleisch', 'la carne', 'noun', 'das', '—'),
  w('essen', 5, 'Schweinefleisch', 'la carne de cerdo', 'noun', 'das', '—'),
  w('essen', 6, 'Rindfleisch', 'la carne de res', 'noun', 'das', '—'),
  w('essen', 7, 'Hühnerfleisch', 'la carne de pollo', 'noun', 'das', '—'),
  w('essen', 8, 'Fisch', 'el pescado', 'noun', 'der', 'die Fische'),
  w('essen', 9, 'Meeresfrüchte', 'los mariscos', 'noun', 'die (Pl.)', 'die Meeresfrüchte'),
  w('essen', 10, 'Reis', 'el arroz', 'noun', 'der', '—'),
  w('essen', 11, 'Kartoffel', 'la papa', 'noun', 'die', 'die Kartoffeln'),
  w('essen', 12, 'Nudeln', 'los fideos', 'noun', 'die (Pl.)', 'die Nudeln'),
  w('essen', 13, 'Mais', 'el maíz', 'noun', 'der', '—'),
  w('essen', 14, 'Salat', 'la ensalada', 'noun', 'der', 'die Salate'),
  w('essen', 15, 'Gericht', 'el plato', 'noun', 'das', 'die Gerichte'),
  w('essen', 16, 'kochen', 'cocinar', 'verb'),

  // 3. Familie (https://quizlet.com/_bbnn50)
  w('familie', 1, 'Familie', 'la familia', 'noun', 'die', 'die Familien'),
  w('familie', 2, 'Eltern', 'los padres', 'noun', 'die (Pl.)', 'die Eltern'),
  w('familie', 3, 'Geschwister', 'los hermanos', 'noun', 'die (Pl.)', 'die Geschwister'),
  w('familie', 4, 'Bruder', 'el hermano', 'noun', 'der', 'die Brüder'),
  w('familie', 5, 'Schwester', 'la hermana', 'noun', 'die', 'die Schwestern'),
  w('familie', 6, 'Vater', 'el padre', 'noun', 'der', 'die Väter'),
  w('familie', 7, 'Mutter', 'la madre', 'noun', 'die', 'die Mütter'),
  w('familie', 8, 'Großvater', 'el abuelo', 'noun', 'der', 'die Großväter'),
  w('familie', 9, 'Großmutter', 'la abuela', 'noun', 'die', 'die Großmütter'),
  w('familie', 10, 'Großeltern', 'los abuelos', 'noun', 'die (Pl.)', 'die Großeltern'),
  w('familie', 11, 'Onkel', 'el tío', 'noun', 'der', 'die Onkel'),
  w('familie', 12, 'Tante', 'la tía', 'noun', 'die', 'die Tanten'),
  w('familie', 13, 'Cousin', 'el primo', 'noun', 'der', 'die Cousins'),
  w('familie', 14, 'Cousine', 'la prima', 'noun', 'die', 'die Cousinen'),
  w('familie', 15, 'Enkel', 'el nieto', 'noun', 'der', 'die Enkel'),

  // 4. Ferien (https://quizlet.com/_bay7wr)
  w('ferien', 1, 'Schulferien', 'las vacaciones escolares', 'noun', 'die (Pl.)', 'die Schulferien'),
  w('ferien', 2, 'Sommerferien', 'las vacaciones de verano', 'noun', 'die (Pl.)', 'die Sommerferien'),
  w('ferien', 3, 'Weihnachtsferien', 'las vacaciones de Navidad', 'noun', 'die (Pl.)', 'die Weihnachtsferien'),
  w('ferien', 4, 'Herbstferien', 'las vacaciones de otoño', 'noun', 'die (Pl.)', 'die Herbstferien'),
  w('ferien', 5, 'Osterferien', 'las vacaciones de Semana Santa', 'noun', 'die (Pl.)', 'die Osterferien'),
  w('ferien', 6, 'in den Urlaub fahren', 'ir de vacaciones', 'phrase'),
  w('ferien', 7, 'ins Ausland fliegen', 'ir en avión al extranjero', 'phrase'),
  w('ferien', 8, 'zum Strand fahren', 'ir a la playa', 'phrase'),
  w('ferien', 9, 'mit der Familie Zeit verbringen', 'pasar tiempo con la familia', 'phrase'),
  w('ferien', 10, 'in den Bergen wandern', 'hacer senderismo en la montaña', 'phrase'),
  w('ferien', 11, 'im Schnee spielen', 'jugar en la nieve', 'phrase'),
  w('ferien', 12, 'im Meer schwimmen', 'nadar en el mar', 'phrase'),
  w('ferien', 13, 'auf dem See rudern', 'remar en el lago', 'phrase'),
  w('ferien', 14, 'im Fluss baden', 'nadar en el río', 'phrase'),
  w('ferien', 15, 'Land', 'el país', 'noun', 'das', 'die Länder'),
  w('ferien', 16, 'Strand', 'la playa', 'noun', 'der', 'die Strände'),
  w('ferien', 17, 'Urlaub', 'las vacaciones', 'noun', 'der', 'die Urlaube'),

  // 5. Freizeit (https://quizlet.com/_bgefxs)
  w('freizeit', 1, 'Netflix schauen', 'ver Netflix', 'phrase'),
  w('freizeit', 2, 'ins Kino gehen', 'ir al cine', 'phrase'),
  w('freizeit', 3, 'Sport machen', 'practicar deportes', 'phrase'),
  w('freizeit', 4, 'in den Park gehen', 'ir al parque', 'phrase'),
  w('freizeit', 5, 'Videospiele spielen', 'jugar a los videojuegos', 'phrase'),
  w('freizeit', 6, 'sich mit Freunden treffen', 'reunirse con los amigos', 'phrase'),
  w('freizeit', 7, 'Skateboard fahren', 'ir en monopatín', 'phrase'),
  w('freizeit', 8, 'Tennis spielen', 'jugar al tenis', 'phrase'),
  w('freizeit', 9, 'Fußball spielen', 'jugar al fútbol', 'phrase'),
  w('freizeit', 10, 'Schach spielen', 'jugar al ajedrez', 'phrase'),
  w('freizeit', 11, 'Brettspiele spielen', 'jugar a juegos de mesa', 'phrase'),
  w('freizeit', 12, 'mit Freunden chatten', 'chatear con amigos', 'phrase'),
  w('freizeit', 13, 'Kino', 'el cine', 'noun', 'das', 'die Kinos'),
  w('freizeit', 14, 'Park', 'el parque', 'noun', 'der', 'die Parks'),
  w('freizeit', 15, 'Hobby', 'el pasatiempo / hobby', 'noun', 'das', 'die Hobbys'),

  // 6. Sport (from PDF Themenliste)
  w('sport', 1, 'Sport', 'el deporte', 'noun', 'der', '—'),
  w('sport', 2, 'Fußball', 'el fútbol', 'noun', 'der', 'die Fußbälle'),
  w('sport', 3, 'Basketball', 'el baloncesto', 'noun', 'der', 'die Basketbälle'),
  w('sport', 4, 'Schwimmbad', 'la piscina', 'noun', 'das', 'die Schwimmbäder'),
  w('sport', 5, 'Mannschaft', 'el equipo', 'noun', 'die', 'die Mannschaften'),
  w('sport', 6, 'Trainer', 'el entrenador', 'noun', 'der', 'die Trainer'),
  w('sport', 7, 'Training', 'el entrenamiento', 'noun', 'das', 'die Trainings'),
  w('sport', 8, 'Fahrrad', 'la bicicleta', 'noun', 'das', 'die Fahrräder'),
  w('sport', 9, 'schwimmen', 'nadar', 'verb'),
  w('sport', 10, 'laufen', 'correr', 'verb'),
  w('sport', 11, 'trainieren', 'entrenar', 'verb'),
  w('sport', 12, 'gewinnen', 'ganar', 'verb'),
  w('sport', 13, 'verlieren', 'perder', 'verb'),
  w('sport', 14, 'Turnhalle', 'el gimnasio escolar', 'noun', 'die', 'die Turnhallen'),

  // 7. Freunde (https://quizlet.com/_bgeiq6)
  w('freunde', 1, 'Freund', 'el amigo', 'noun', 'der', 'die Freunde'),
  w('freunde', 2, 'Freundin', 'la amiga', 'noun', 'die', 'die Freundinnen'),
  w('freunde', 3, 'Freundschaft', 'la amistad', 'noun', 'die', 'die Freundschaften'),
  w('freunde', 4, 'zusammen spielen', 'jugar juntos', 'phrase'),
  w('freunde', 5, 'zusammen Zeit verbringen', 'pasar tiempo juntos', 'phrase'),
  w('freunde', 6, 'zusammen Spaß haben', 'divertirse juntos', 'phrase'),
  w('freunde', 7, 'etwas Lustiges machen', 'hacer algo divertido', 'phrase'),
  w('freunde', 8, 'nett', 'amable', 'adj'),
  w('freunde', 9, 'freundlich', 'amigable', 'adj'),
  w('freunde', 10, 'zuverlässig', 'fiable / confiable', 'adj'),
  w('freunde', 11, 'befreundet sein mit', 'ser amigo de', 'phrase'),
  w('freunde', 12, 'Freunde finden', 'hacer amigos', 'phrase'),
  w('freunde', 13, 'sich anfreunden', 'hacerse amigos', 'verb'),
  w('freunde', 14, 'sich kennenlernen', 'conocerse mutuamente', 'verb'),
  w('freunde', 15, 'helfen', 'ayudar', 'verb'),

  // 8. Geburtstag (https://quizlet.com/_bgel1p)
  w('geburtstag', 1, 'Geburtstag', 'el cumpleaños', 'noun', 'der', 'die Geburtstage'),
  w('geburtstag', 2, 'viele Freunde einladen', 'invitar a muchos amigos', 'phrase'),
  w('geburtstag', 3, 'Party', 'la fiesta', 'noun', 'die', 'die Partys'),
  w('geburtstag', 4, 'Feier', 'la celebración / fiesta', 'noun', 'die', 'die Feiern'),
  w('geburtstag', 5, 'feiern', 'celebrar', 'verb'),
  w('geburtstag', 6, 'Torte', 'la tarta', 'noun', 'die', 'die Torten'),
  w('geburtstag', 7, 'Kuchen', 'el pastel', 'noun', 'der', 'die Kuchen'),
  w('geburtstag', 8, 'Geburtstagstorte', 'el pastel de cumpleaños', 'noun', 'die', 'die Geburtstagstorten'),
  w('geburtstag', 9, 'Gast', 'el invitado', 'noun', 'der', 'die Gäste'),
  w('geburtstag', 10, 'Geschenk', 'el regalo', 'noun', 'das', 'die Geschenke'),
  w('geburtstag', 11, 'zu Hause bleiben', 'quedarse en casa', 'phrase'),
  w('geburtstag', 12, 'ins Einkaufszentrum gehen', 'ir al centro comercial', 'phrase'),
  w('geburtstag', 13, 'im Restaurant essen', 'comer en un restaurante', 'phrase'),
  w('geburtstag', 14, 'einladen', 'invitar', 'verb'),

  // 9. Haustiere (https://quizlet.com/_bgeqlz)
  w('haustiere', 1, 'Haustier', 'la mascota', 'noun', 'das', 'die Haustiere'),
  w('haustiere', 2, 'Hund', 'el perro', 'noun', 'der', 'die Hunde'),
  w('haustiere', 3, 'Katze', 'el gato', 'noun', 'die', 'die Katzen'),
  w('haustiere', 4, 'Hamster', 'el hámster', 'noun', 'der', 'die Hamster'),
  w('haustiere', 5, 'Kaninchen', 'el conejo', 'noun', 'das', 'die Kaninchen'),
  w('haustiere', 6, 'Hase', 'la liebre', 'noun', 'der', 'die Hasen'),
  w('haustiere', 7, 'Maus', 'el ratón', 'noun', 'die', 'die Mäuse'),
  w('haustiere', 8, 'Schlange', 'la serpiente', 'noun', 'die', 'die Schlangen'),
  w('haustiere', 9, 'Vogel', 'el pájaro', 'noun', 'der', 'die Vögel'),
  w('haustiere', 10, 'Spinne', 'la araña', 'noun', 'die', 'die Spinnen'),
  w('haustiere', 11, 'füttern', 'alimentar', 'verb'),
  w('haustiere', 12, 'Futter', 'la comida (de animales)', 'noun', 'das', '—'),
  w('haustiere', 13, 'das Futter fressen', 'comer la comida (animales)', 'phrase'),
  w('haustiere', 14, 'den Käfig sauber machen', 'limpiar la jaula', 'phrase'),
  w('haustiere', 15, 'mit dem Hund spazieren gehen', 'sacar al perro a pasear', 'phrase'),

  // 10. Kleidung (https://quizlet.com/_bgexgx)
  w('kleidung', 1, 'Kleidung', 'la ropa', 'noun', 'die', '—'),
  w('kleidung', 2, 'Mode', 'la moda', 'noun', 'die', '—'),
  w('kleidung', 3, 'Hose', 'el pantalón', 'noun', 'die', 'die Hosen'),
  w('kleidung', 4, 'Jeans', 'el vaquero / jean', 'noun', 'die', 'die Jeans'),
  w('kleidung', 5, 'Rock', 'la falda', 'noun', 'der', 'die Röcke'),
  w('kleidung', 6, 'Kleid', 'el vestido', 'noun', 'das', 'die Kleider'),
  w('kleidung', 7, 'Pullover', 'la chompa / el suéter', 'noun', 'der', 'die Pullover'),
  w('kleidung', 8, 'T-Shirt', 'la camiseta', 'noun', 'das', 'die T-Shirts'),
  w('kleidung', 9, 'Poloshirt', 'la camiseta polo', 'noun', 'das', 'die Poloshirts'),
  w('kleidung', 10, 'Bluse', 'la blusa', 'noun', 'die', 'die Blusen'),
  w('kleidung', 11, 'Hemd', 'la camisa', 'noun', 'das', 'die Hemden'),
  w('kleidung', 12, 'Unterhemd', 'la camiseta interior', 'noun', 'das', 'die Unterhemden'),
  w('kleidung', 13, 'Unterhose', 'el calzón / ropa interior', 'noun', 'die', 'die Unterhosen'),
  w('kleidung', 14, 'Badehose', 'el bañador (hombre)', 'noun', 'die', 'die Badehosen'),
  w('kleidung', 15, 'Badeanzug', 'el traje de baño', 'noun', 'der', 'die Badeanzüge'),

  // 11. Musik (https://quizlet.com/_bgiwbr)
  w('musik', 1, 'Musik', 'la música', 'noun', 'die', '—'),
  w('musik', 2, 'Lied', 'la canción', 'noun', 'das', 'die Lieder'),
  w('musik', 3, 'Instrument', 'el instrumento', 'noun', 'das', 'die Instrumente'),
  w('musik', 4, 'Musik machen', 'hacer música', 'phrase'),
  w('musik', 5, 'ein Lied hören', 'escuchar una canción', 'phrase'),
  w('musik', 6, 'ein Lied singen', 'cantar una canción', 'phrase'),
  w('musik', 7, 'ein Instrument spielen', 'tocar un instrumento', 'phrase'),
  w('musik', 8, 'Lieblingslied', 'la canción favorita', 'noun', 'das', 'die Lieblingslieder'),
  w('musik', 9, 'Lieblingsband', 'la banda favorita', 'noun', 'die', 'die Lieblingsbands'),
  w('musik', 10, 'Band', 'la banda', 'noun', 'die', 'die Bands'),
  w('musik', 11, 'in einer Band spielen', 'tocar en una banda', 'phrase'),
  w('musik', 12, 'Sänger', 'el cantante', 'noun', 'der', 'die Sänger'),
  w('musik', 13, 'Sängerin', 'la cantante', 'noun', 'die', 'die Sängerinnen'),
  w('musik', 14, 'Gitarre', 'la guitarra', 'noun', 'die', 'die Gitarren'),
  w('musik', 15, 'Geige', 'el violín', 'noun', 'die', 'die Geigen'),
  w('musik', 16, 'Klavier', 'el piano', 'noun', 'das', 'die Klaviere'),

  // 12. Ostern (https://quizlet.com/_bgjisp)
  w('ostern', 1, 'Ostern', 'la Pascua', 'noun', 'das', '—'),
  w('ostern', 2, 'Karfreitag', 'Viernes Santo', 'noun', 'der', 'die Karfreitage'),
  w('ostern', 3, 'Ostersonntag', 'Domingo de Pascua', 'noun', 'der', 'die Ostersonntage'),
  w('ostern', 4, 'Ostermontag', 'Lunes de Pascua', 'noun', 'der', 'die Ostermontage'),
  w('ostern', 5, 'Osterhase', 'el conejo de Pascua', 'noun', 'der', 'die Osterhasen'),
  w('ostern', 6, 'Familienfest', 'la fiesta familiar', 'noun', 'das', 'die Familienfeste'),
  w('ostern', 7, 'Eier anmalen', 'pintar huevos', 'phrase'),
  w('ostern', 8, 'Ostereier verstecken', 'esconder los huevos de Pascua', 'phrase'),
  w('ostern', 9, 'ein Geschenk bekommen', 'recibir un regalo', 'phrase'),
  w('ostern', 10, 'die Großeltern besuchen', 'visitar a los abuelos', 'phrase'),
  w('ostern', 11, 'Festmahl', 'el banquete festivo', 'noun', 'das', 'die Festmahle'),
  w('ostern', 12, 'religiöses Fest', 'la fiesta religiosa', 'noun', 'das', 'die religiösen Feste'),

  // 13. Schule (https://quizlet.com/_bgja1n)
  w('schule', 1, 'Schule', 'la escuela / el colegio', 'noun', 'die', 'die Schulen'),
  w('schule', 2, 'Grundschule', 'la escuela primaria', 'noun', 'die', 'die Grundschulen'),
  w('schule', 3, 'Sekundarschule', 'la escuela secundaria', 'noun', 'die', 'die Sekundarschulen'),
  w('schule', 4, 'Gymnasium', 'el colegio superior', 'noun', 'das', 'die Gymnasien'),
  w('schule', 5, 'Schulhof', 'el patio de la escuela', 'noun', 'der', 'die Schulhöfe'),
  w('schule', 6, 'Schulbus', 'el autobús escolar', 'noun', 'der', 'die Schulbusse'),
  w('schule', 7, 'Schulstunde', 'la hora escolar', 'noun', 'die', 'die Schulstunden'),
  w('schule', 8, 'Schuluniform', 'el uniforme escolar', 'noun', 'die', 'die Schuluniformen'),
  w('schule', 9, 'Unterricht', 'las clases', 'noun', 'der', '—'),
  w('schule', 10, 'Klasse', 'el grado / la clase', 'noun', 'die', 'die Klassen'),
  w('schule', 11, 'Klassenzimmer', 'el aula', 'noun', 'das', 'die Klassenzimmer'),
  w('schule', 12, 'Rektor', 'el director', 'noun', 'der', 'die Rektoren'),
  w('schule', 13, 'Rektorin', 'la directora', 'noun', 'die', 'die Rektorinnen'),
  w('schule', 14, 'Hausaufgabe', 'la tarea / deber', 'noun', 'die', 'die Hausaufgaben'),
  w('schule', 15, 'Lieblingsfach', 'la materia favorita', 'noun', 'das', 'die Lieblingsfächer'),

  // 14. Weihnachten (https://quizlet.com/_bgjooh)
  w('weihnachten', 1, 'Weihnachten', 'la Navidad', 'noun', 'das', '—'),
  w('weihnachten', 2, 'Advent', 'el Adviento', 'noun', 'der', '—'),
  w('weihnachten', 3, 'Adventskranz', 'la corona de Adviento', 'noun', 'der', 'die Adventskränze'),
  w('weihnachten', 4, 'Kerze', 'la vela', 'noun', 'die', 'die Kerzen'),
  w('weihnachten', 5, 'Adventskalender', 'el calendario de Adviento', 'noun', 'der', 'die Adventskalender'),
  w('weihnachten', 6, 'ein Türchen vom Adventskalender öffnen', 'abrir una puerta del calendario de Adviento', 'phrase'),
  w('weihnachten', 7, 'Krippe', 'el pesebre', 'noun', 'die', 'die Krippen'),
  w('weihnachten', 8, 'die Krippe aufbauen', 'armar el pesebre', 'phrase'),
  w('weihnachten', 9, 'Christkind', 'el Niño Jesús', 'noun', 'das', '—'),
  w('weihnachten', 10, 'in die Kirche gehen', 'ir a la iglesia', 'phrase'),
  w('weihnachten', 11, 'Weihnachtsmarkt', 'el mercado de Navidad', 'noun', 'der', 'die Weihnachtsmärkte'),
  w('weihnachten', 12, 'Weihnachtsbaum', 'el árbol de Navidad', 'noun', 'der', 'die Weihnachtsbäume'),

  // 15. Wohnen (https://quizlet.com/_bgjf9o)
  w('wohnen', 1, 'Haus', 'la casa', 'noun', 'das', 'die Häuser'),
  w('wohnen', 2, 'Wohnung', 'el departamento', 'noun', 'die', 'die Wohnungen'),
  w('wohnen', 3, 'Apartment', 'el apartamento', 'noun', 'das', 'die Apartments'),
  w('wohnen', 4, 'Wohnanlage', 'el conjunto residencial', 'noun', 'die', 'die Wohnanlagen'),
  w('wohnen', 5, 'Wohnsiedlung', 'la urbanización', 'noun', 'die', 'die Wohnsiedlungen'),
  w('wohnen', 6, 'Reihenhaus', 'la casa adosada', 'noun', 'das', 'die Reihenhäuser'),
  w('wohnen', 7, 'Garten', 'el jardín', 'noun', 'der', 'die Gärten'),
  w('wohnen', 8, 'erste Stock', 'el primer piso', 'noun', 'der', '—'),
  w('wohnen', 9, 'zweite Stock', 'el segundo piso', 'noun', 'der', '—'),
  w('wohnen', 10, 'Erdgeschoss', 'la planta baja', 'noun', 'das', 'die Erdgeschosse'),
  w('wohnen', 11, 'Dach', 'el techo', 'noun', 'das', 'die Dächer'),
  w('wohnen', 12, 'Keller', 'la bodega / el sótano', 'noun', 'der', 'die Keller'),
  w('wohnen', 13, 'Garage', 'el garaje', 'noun', 'die', 'die Garagen'),
  w('wohnen', 14, 'Dachboden', 'el ático', 'noun', 'der', 'die Dachböden'),
  w('wohnen', 15, 'Kamin', 'la chimenea', 'noun', 'der', 'die Kamine'),

  // 16. Länder und Kontinente (https://quizlet.com/_b6ia4e)
  w('laender_kontinente', 1, 'Afrika', 'África', 'noun'),
  w('laender_kontinente', 2, 'Asien', 'Asia', 'noun'),
  w('laender_kontinente', 3, 'Europa', 'Europa', 'noun'),
  w('laender_kontinente', 4, 'Nordamerika', 'América del Norte', 'noun'),
  w('laender_kontinente', 5, 'Südamerika', 'América del Sur', 'noun'),
  w('laender_kontinente', 6, 'Antarktis', 'la Antártida', 'noun', 'die'),
  w('laender_kontinente', 7, 'Australien und Ozeanien', 'Australia y Oceanía', 'noun'),
  w('laender_kontinente', 8, 'Kanada', 'Canadá', 'noun'),
  w('laender_kontinente', 9, 'Dominikanische Republik', 'República Dominicana', 'noun', 'die'),
  w('laender_kontinente', 10, 'Kolumbien', 'Colombia', 'noun'),
  w('laender_kontinente', 11, 'Venezuela', 'Venezuela', 'noun'),
  w('laender_kontinente', 12, 'Ecuador', 'Ecuador', 'noun'),
  w('laender_kontinente', 13, 'Deutschland', 'Alemania', 'noun'),
  w('laender_kontinente', 14, 'Spanien', 'España', 'noun'),
  w('laender_kontinente', 15, 'Schweiz', 'Suiza', 'noun', 'die'),
  w('laender_kontinente', 16, 'Österreich', 'Austria', 'noun'),

  // 17. Ein Land präsentieren (https://quizlet.com/_bebwrx)
  w('land_praesentieren', 1, 'Land', 'el país', 'noun', 'das', 'die Länder'),
  w('land_praesentieren', 2, 'Stadt', 'la ciudad', 'noun', 'die', 'die Städte'),
  w('land_praesentieren', 3, 'Bevölkerung', 'la población', 'noun', 'die', '—'),
  w('land_praesentieren', 4, 'Fläche', 'la superficie', 'noun', 'die', 'die Flächen'),
  w('land_praesentieren', 5, 'Einwohnerzahl', 'el número de habitantes', 'noun', 'die', 'die Einwohnerzahlen'),
  w('land_praesentieren', 6, 'Hauptstadt', 'la capital', 'noun', 'die', 'die Hauptstädte'),
  w('land_praesentieren', 7, 'Meer', 'el mar', 'noun', 'das', 'die Meere'),
  w('land_praesentieren', 8, 'Ozean', 'el océano', 'noun', 'der', 'die Ozeane'),
  w('land_praesentieren', 9, 'Berg', 'la montaña', 'noun', 'der', 'die Berge'),
  w('land_praesentieren', 10, 'Vulkan', 'el volcán', 'noun', 'der', 'die Vulkane'),
  w('land_praesentieren', 11, 'Wüste', 'el desierto', 'noun', 'die', 'die Wüsten'),
  w('land_praesentieren', 12, 'See', 'el lago', 'noun', 'der', 'die Seen'),
  w('land_praesentieren', 13, 'Fluss', 'el río', 'noun', 'der', 'die Flüsse'),
  w('land_praesentieren', 14, 'Grenze', 'la frontera', 'noun', 'die', 'die Grenzen'),
  w('land_praesentieren', 15, 'Nachbarland', 'el país vecino', 'noun', 'das', 'die Nachbarländer'),
  w('land_praesentieren', 16, 'Sehenswürdigkeit', 'el lugar turístico', 'noun', 'die', 'die Sehenswürdigkeiten'),
  w('land_praesentieren', 17, 'Küste', 'la costa', 'noun', 'die', 'die Küsten'),
  w('land_praesentieren', 18, 'Sprache', 'el idioma', 'noun', 'die', 'die Sprachen'),
];

const CUSTOM_VOCAB_KEY = 'mfc.testmaker.germanVocab.v1';

export function getCustomVocabWords(): VocabWord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_VOCAB_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomVocabWords(words: VocabWord[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CUSTOM_VOCAB_KEY, JSON.stringify(words));
  } catch {
    // ignore storage errors
  }
}

export function addCustomVocabWords(
  category: Exclude<VocabCategoryId, 'all'>,
  entries: {
    de: string;
    es: string;
    article?: 'der' | 'die' | 'das' | 'die (Pl.)';
    plural?: string;
    kind?: 'noun' | 'verb' | 'adj' | 'phrase';
  }[]
): VocabWord[] {
  const existing = getCustomVocabWords();
  const added: VocabWord[] = [];

  for (const raw of entries) {
    let de = raw.de.trim();
    const es = raw.es.trim();
    if (!de || !es) continue;

    // Auto-extract leading article if teacher typed "der Koch" without separate article field
    let article = raw.article;
    if (!article) {
      const m = de.match(/^(der|die|das)\s+(.+)$/i);
      if (m) {
        const art = m[1].toLowerCase() as 'der' | 'die' | 'das';
        article = art;
        de = m[2].trim();
      }
    }

    const kind: VocabWord['kind'] = raw.kind ?? (article ? 'noun' : de.includes(' ') ? 'phrase' : /^[A-ZÄÖÜ]/.test(de) ? 'noun' : 'verb');

    const newWord: VocabWord = {
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      de,
      es,
      category,
      article,
      plural: raw.plural?.trim() || undefined,
      kind,
      isCustom: true,
    };

    // Replace if same German word already exists in custom list for this category
    const idx = existing.findIndex(
      (x) => x.category === category && x.de.toLowerCase() === newWord.de.toLowerCase()
    );
    if (idx >= 0) {
      existing[idx] = newWord;
    } else {
      existing.unshift(newWord);
    }
    added.push(newWord);
  }

  saveCustomVocabWords(existing);
  return added;
}

export function removeCustomVocabWord(id: string) {
  const next = getCustomVocabWords().filter((x) => x.id !== id);
  saveCustomVocabWords(next);
}

export function clearCustomVocabWords() {
  saveCustomVocabWords([]);
}

/**
 * Returns all vocabulary words (custom teacher words first so prompt-added words
 * are prioritized, followed by the default Quizlet A2 vocabulary).
 */
export function getAllVocabWords(): VocabWord[] {
  const custom = getCustomVocabWords();
  return [...custom, ...DEFAULT_GERMAN_VOCAB];
}

/**
 * Strictly returns ONLY words belonging to the requested category (or all if 'all').
 */
export function getVocabByCategory(category: VocabCategoryId = 'all'): VocabWord[] {
  const all = getAllVocabWords();
  if (!category || category === 'all') return all;
  return all.filter((item) => item.category === category);
}

export function formatVocabGerman(word: VocabWord): string {
  if (word.article === 'die (Pl.)') return `die ${word.de} (Pl.)`;
  if (word.article) return `${word.article} ${word.de}`;
  return word.de;
}

export function detectVocabCategoryFromText(text: string): VocabCategoryId | null {
  const lower = text.toLowerCase();
  // Check longer multi-word keywords first
  const sorted = [...VOCAB_CATEGORIES].sort((a, b) => {
    const maxA = Math.max(...a.keywords.map((k) => k.length));
    const maxB = Math.max(...b.keywords.map((k) => k.length));
    return maxB - maxA;
  });

  for (const cat of sorted) {
    for (const kw of cat.keywords) {
      if (lower.includes(kw)) return cat.id;
    }
  }
  return null;
}
