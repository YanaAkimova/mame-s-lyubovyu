export type Motif =
  | "atelier"
  | "embrace"
  | "arch"
  | "velvet"
  | "botanical"
  | "diptych"
  | "horizon"
  | "oval"
  | "gallery"
  | "editorial"
  | "linen"
  | "deco"
  | "triptych"
  | "letter"
  | "panorama"
  | "album-light"
  | "silk"
  | "duet"
  | "keepsake"
  | "correspondence"
  | "moonlight"
  | "lilac"
  | "herbarium"
  | "mosaic"
  | "harmony";
export type FontStyle = "serif" | "hand" | "sans";
export type PhotoLayout = "auto" | "single" | "duo" | "collage";
export type PhotoMode = "portrait" | "together";
export type PhotoFit = "cover" | "contain";

export interface Photo {
  id: string;
  src: string;
  name: string;
  x: number;
  y: number;
  zoom: number;
  fit?: PhotoFit;
  cropConfirmed?: boolean;
  width?: number;
  height?: number;
}

export interface Template {
  id: string;
  name: string;
  category: string;
  motif: Motif;
  palette: string;
  font: FontStyle;
  subject: PhotoMode;
  photoSlots: number;
  greeting: string;
  wish: string;
  detail: string;
  isNew?: boolean;
}

export interface EditorState {
  templateId: string;
  paletteId: string;
  font: FontStyle;
  greeting: string;
  wish: string;
  signature: string;
  photos: Photo[];
  layout: PhotoLayout;
  photoMode: PhotoMode;
  customGreeting: boolean;
  customWish: boolean;
}

export interface Draft {
  id: string;
  name: string;
  savedAt: string;
  state: EditorState;
}

export const palettes = [
  {
    id: "sand",
    name: "Слоновая кость",
    swatch: "#c9b89c",
    background: "#f8f4ed",
    ink: "#51483f",
    accent: "#ae9164",
    soft: "#ddd1bb",
    deep: "#38332d",
  },
  {
    id: "peach",
    name: "Шампань",
    swatch: "#c6a56f",
    background: "#f5eee1",
    ink: "#685039",
    accent: "#ad8552",
    soft: "#dfcdb0",
    deep: "#43372b",
  },
  {
    id: "rose",
    name: "Пыльная роза",
    swatch: "#c7a3a3",
    background: "#f4eaea",
    ink: "#754b53",
    accent: "#b58c85",
    soft: "#dec7c5",
    deep: "#482f37",
  },
  {
    id: "sage",
    name: "Оливковый шёлк",
    swatch: "#a0ab91",
    background: "#eef0e8",
    ink: "#4e5a44",
    accent: "#9d9c72",
    soft: "#ccd2bd",
    deep: "#2d3830",
  },
  {
    id: "sky",
    name: "Дымчатый голубой",
    swatch: "#9eafb7",
    background: "#edf0f1",
    ink: "#455965",
    accent: "#9d9b8c",
    soft: "#c9d3d8",
    deep: "#283641",
  },
  {
    id: "lavender",
    name: "Лавандовый туман",
    swatch: "#afa2b4",
    background: "#f1edf2",
    ink: "#66536c",
    accent: "#b19d9c",
    soft: "#d4cad8",
    deep: "#37303e",
  },
];

export const templates: Template[] = [
  {
    id: "atelier",
    name: "Портрет в ателье",
    category: "Портрет мамы",
    motif: "atelier",
    palette: "sand",
    font: "serif",
    subject: "portrait",
    photoSlots: 1,
    greeting: "Мама,\nты прекрасна",
    wish: "Пусть в твоих глазах всегда живёт счастье,\nа в сердце будет столько же тепла,\nсколько ты даришь мне.",
    detail: "Крупный портрет · тонкая рамка",
  },
  {
    id: "embrace",
    name: "Тёплые объятия",
    category: "Мама + ребёнок",
    motif: "embrace",
    palette: "rose",
    font: "serif",
    subject: "together",
    photoSlots: 1,
    greeting: "Счастье\nбыть рядом",
    wish: "Твои объятия делают мир добрее.\nСпасибо, что всегда рядом, мамочка.\nС тобой любой день особенный.",
    detail: "Совместное фото · мягкие линии",
  },
  {
    id: "velvet",
    name: "Бархатный вечер",
    category: "Портрет мамы",
    motif: "velvet",
    palette: "sage",
    font: "serif",
    subject: "portrait",
    photoSlots: 1,
    greeting: "Моё сердце.\nМоя мама.",
    wish: "За твою доброту, терпение и веру в меня.\nЗа свет, который ты приносишь в мою жизнь.\nСпасибо, моя самая родная.",
    detail: "Чёрно-белый портрет · глубокий цвет",
  },
  {
    id: "arch",
    name: "Золотая арка",
    category: "Портрет мамы",
    motif: "arch",
    palette: "peach",
    font: "serif",
    subject: "portrait",
    photoSlots: 1,
    greeting: "Самой\nлюбимой маме",
    wish: "Желаю тебе лёгких дней, добрых новостей\nи времени на свои мечты.\nТы заслуживаешь самого прекрасного.",
    detail: "Большая арка · оттенок шампань",
  },
  {
    id: "botanical",
    name: "Тихий сад",
    category: "Портрет мамы",
    motif: "botanical",
    palette: "sage",
    font: "serif",
    subject: "portrait",
    photoSlots: 1,
    greeting: "Ты наполняешь\nмир красотой",
    wish: "Пусть каждый день расцветает для тебя\nнежностью, радостью и улыбками.\nМама, ты моя самая красивая весна.",
    detail: "Крупный портрет · ботанические линии",
  },
  {
    id: "diptych",
    name: "Ты и я",
    category: "Коллажи",
    motif: "diptych",
    palette: "sand",
    font: "serif",
    subject: "together",
    photoSlots: 2,
    greeting: "Ты и я.\nОдна любовь.",
    wish: "Из всех счастливых совпадений на свете\nсамое главное для меня: ты моя мама.\nСпасибо за наше маленькое большое счастье.",
    detail: "Два отдельных фото · диптих",
  },
  {
    id: "horizon",
    name: "Весь мой мир",
    category: "Мама + ребёнок",
    motif: "horizon",
    palette: "sky",
    font: "sans",
    subject: "together",
    photoSlots: 1,
    greeting: "Рядом с тобой\nмой целый мир",
    wish: "С тобой я смелее мечтаю и верю в себя.\nПусть у тебя будет тысяча поводов улыбаться.\nА я всегда буду рядом.",
    detail: "Широкое фото · безопасные поля для печати",
  },
  {
    id: "oval",
    name: "Жемчужный овал",
    category: "Портрет мамы",
    motif: "oval",
    palette: "rose",
    font: "serif",
    subject: "portrait",
    photoSlots: 1,
    greeting: "Моя нежность.\nМоя мама.",
    wish: "Пусть забота, которую ты даришь мне,\nвозвращается к тебе каждый день.\nБудь здорова, спокойна и счастлива.",
    detail: "Большой овальный портрет · классика",
  },
  {
    id: "gallery",
    name: "Семейная галерея",
    category: "Коллажи",
    motif: "gallery",
    palette: "sand",
    font: "sans",
    subject: "together",
    photoSlots: 3,
    greeting: "Наши лучшие\nмгновения",
    wish: "В каждом нашем снимке столько любви.\nСпасибо за счастливое детство,\nмаленькие традиции и большие объятия.",
    detail: "Главное фото и два воспоминания",
  },
  {
    id: "editorial",
    name: "Обложка истории",
    category: "Портрет мамы",
    motif: "editorial",
    palette: "lavender",
    font: "serif",
    subject: "portrait",
    photoSlots: 1,
    greeting: "Самая\nродная\nна свете",
    wish: "Мама, ты главная героиня моей счастливой\nистории. Пусть в твоей жизни будет\nмного удивительных и светлых страниц.",
    detail: "Высокий портрет · журнальная композиция",
  },
  {
    id: "linen",
    name: "Льняное утро",
    category: "Мама + ребёнок",
    motif: "linen",
    palette: "peach",
    font: "serif",
    subject: "together",
    photoSlots: 1,
    greeting: "В твоих объятиях\nживёт счастье",
    wish: "Желаю тебе тёплых встреч, тихой радости\nи дней без спешки. Спасибо за уют,\nкоторый ты создаёшь одним своим присутствием.",
    detail: "Фото на первом плане · льняная фактура",
  },
  {
    id: "deco",
    name: "Золотое сечение",
    category: "Портрет мамы",
    motif: "deco",
    palette: "peach",
    font: "serif",
    subject: "portrait",
    photoSlots: 1,
    greeting: "Маме,\nс восхищением",
    wish: "Ты умеешь быть сильной и нежной,\nмудрой и озорной. Я так горжусь тобой.\nПусть исполняются твои самые смелые мечты.",
    detail: "Портрет · геометрия ар-деко",
  },
  {
    id: "triptych",
    name: "Три мгновения",
    category: "Коллажи",
    motif: "triptych",
    palette: "sage",
    font: "serif",
    subject: "together",
    photoSlots: 3,
    greeting: "Любовь\nв каждом мгновении",
    wish: "Наши прогулки, разговоры и смешные истории\nя храню в самом сердце. Пусть впереди\nбудет ещё столько счастливых дней вместе.",
    detail: "Три фотографии · ритм и симметрия",
  },
  {
    id: "letter",
    name: "Письмо маме",
    category: "Портрет мамы",
    motif: "letter",
    palette: "sand",
    font: "hand",
    subject: "portrait",
    photoSlots: 1,
    greeting: "Мамочка,\nэто всё для тебя",
    wish: "За твою улыбку, за руки, которые обнимают,\nза слова, которые поддерживают.\nТы для меня больше, чем целый мир.",
    detail: "Большая фотография · личное письмо",
  },
  {
    id: "panorama",
    name: "Дом там, где ты",
    category: "Мама + ребёнок",
    motif: "panorama",
    palette: "lavender",
    font: "serif",
    subject: "together",
    photoSlots: 1,
    greeting: "С тобой\nя дома",
    wish: "Где бы мы ни были, рядом с тобой уютно.\nЖелаю тебе столько счастья, сколько\nты подарила мне за все эти годы.",
    detail: "Широкий совместный снимок · крупные слова",
  },
  {
    id: "album-light",
    name: "Светлый альбом",
    category: "Портрет мамы",
    motif: "album-light",
    palette: "sand",
    font: "serif",
    subject: "portrait",
    photoSlots: 1,
    isNew: true,
    greeting: "Самое светлое\nв моей жизни",
    wish: "Ты превращаешь обычные дни\nв тёплые воспоминания. Пусть в твоей жизни\nбудет столько же света, сколько ты даришь мне.",
    detail: "Крупное фото целиком · широкое паспарту",
  },
  {
    id: "silk",
    name: "Шёлковая лента",
    category: "Портрет мамы",
    motif: "silk",
    palette: "rose",
    font: "serif",
    subject: "portrait",
    photoSlots: 1,
    isNew: true,
    greeting: "Пусть забота\nобнимает тебя",
    wish: "Сегодня я хочу позаботиться о тебе.\nПусть у тебя будет время для отдыха,\nлюбимых дел и маленьких радостей.",
    detail: "Портрет без обрезки · тонкий цветовой акцент",
  },
  {
    id: "duet",
    name: "Две счастливые главы",
    category: "Коллажи",
    motif: "duet",
    palette: "sky",
    font: "serif",
    subject: "together",
    photoSlots: 2,
    isNew: true,
    greeting: "Мы с тобой.\nИ целый мир впереди.",
    wish: "Спасибо за наши приключения\nи за то, что дома всегда ждёт тепло.\nПусть счастливых историй становится больше!",
    detail: "Два широких снимка · каждый виден полностью",
  },
  {
    id: "keepsake",
    name: "Семейная шкатулка",
    category: "Коллажи",
    motif: "keepsake",
    palette: "peach",
    font: "sans",
    subject: "together",
    photoSlots: 4,
    isNew: true,
    greeting: "Собираю счастье\nпо кусочкам",
    wish: "Твоя улыбка, наши прогулки,\nвечерние разговоры и смешные секреты.\nМамочка, всё самое дорогое связано с тобой.",
    detail: "Четыре воспоминания · ровные поля",
  },
  {
    id: "correspondence",
    name: "Слова для мамы",
    category: "Портрет мамы",
    motif: "correspondence",
    palette: "sand",
    font: "hand",
    subject: "portrait",
    photoSlots: 1,
    isNew: true,
    greeting: "Есть самое важное\nслово: мама",
    wish: "В нём и уют, и поддержка, и любовь.\nПусть рядом с тобой всегда будут люди,\nкоторые берегут твоё большое сердце.",
    detail: "Личное письмо · фотография на первом плане",
  },
  {
    id: "moonlight",
    name: "Лунный перламутр",
    category: "Портрет мамы",
    motif: "moonlight",
    palette: "sky",
    font: "serif",
    subject: "portrait",
    photoSlots: 1,
    isNew: true,
    greeting: "Пусть мечты\nнаходят дорогу",
    wish: "Мама, желаю тебе смело мечтать\nи чаще говорить себе: «У меня получится».\nЯ верю в тебя так же, как ты веришь в меня.",
    detail: "Глубокий синий · светлая тонкая рамка",
  },
  {
    id: "lilac",
    name: "Лавандовая открытка",
    category: "Мама + ребёнок",
    motif: "lilac",
    palette: "lavender",
    font: "serif",
    subject: "together",
    photoSlots: 1,
    isNew: true,
    greeting: "Ты умеешь делать\nжизнь добрее",
    wish: "Спасибо за добрые слова,\nза терпение и любовь без условий.\nПусть каждый новый день радует тебя, мамочка.",
    detail: "Общий снимок целиком · нежная лаванда",
  },
  {
    id: "herbarium",
    name: "Бережная нежность",
    category: "Портрет мамы",
    motif: "herbarium",
    palette: "sage",
    font: "serif",
    subject: "portrait",
    photoSlots: 1,
    isNew: true,
    greeting: "С нежностью\nк самой родной",
    wish: "Желаю тебе здоровья и спокойствия,\nдобрых встреч и душевного тепла.\nА мои объятия всегда будут рядом.",
    detail: "Ботанический рисунок · нетронутый портрет",
  },
  {
    id: "mosaic",
    name: "Лента воспоминаний",
    category: "Коллажи",
    motif: "mosaic",
    palette: "peach",
    font: "serif",
    subject: "together",
    photoSlots: 3,
    isNew: true,
    greeting: "Из этих мгновений\nсостоит моя любовь",
    wish: "Пусть у нас будет ещё много\nсовместных открытий и поводов посмеяться.\nТы мой самый близкий человек, мама.",
    detail: "Главный кадр и два маленьких воспоминания",
  },
  {
    id: "harmony",
    name: "Тихая гармония",
    category: "Мама + ребёнок",
    motif: "harmony",
    palette: "sand",
    font: "serif",
    subject: "together",
    photoSlots: 1,
    isNew: true,
    greeting: "В тебе столько\nтихого света",
    wish: "Рядом с тобой мир становится спокойнее.\nПусть и твоё сердце всегда чувствует\nлюбовь, поддержку и счастье.",
    detail: "Фото целиком · воздушная журнальная композиция",
  },
];

export const categories = [
  "Все макеты",
  "Новинки",
  "Портрет мамы",
  "Мама + ребёнок",
  "Коллажи",
];
export const fontStyles: FontStyle[] = ["serif", "hand", "sans"];
export const DESIGN_COMBINATIONS =
  templates.length * palettes.length * fontStyles.length;

export const wishes = [
  ...templates
    .filter((template) => template.isNew)
    .map((template) => ({ category: "Новые", text: template.wish })),
  ...templates
    .slice(0, 6)
    .map((template) => ({ category: "Нежные", text: template.wish })),
  {
    category: "Весёлые",
    text: "Мама, ты мой супергерой! Только вместо плаща у тебя самые тёплые объятия, а вместо суперсилы бесконечная любовь.",
  },
  {
    category: "Весёлые",
    text: "Обещаю чаще обнимать, меньше разбрасывать носки и всегда делиться вкусняшками. Ну, почти всегда! Люблю тебя!",
  },
  {
    category: "Весёлые",
    text: "Если бы мамам вручали медали, у тебя не осталось бы места на полке! Ты самая лучшая мама во Вселенной.",
  },
  {
    category: "Весёлые",
    text: "Мама, сегодня твой день! Обнимашки без ограничений, поцелуи по первому требованию и ни одного грустного момента.",
  },
  {
    category: "Весёлые",
    text: "Спасибо, что находишь мои вещи даже там, где я уже сто раз смотрел. Это настоящая мамина магия!",
  },
  {
    category: "Весёлые",
    text: "Ты круче всех супергероев вместе! Ведь только ты умеешь лечить коленки поцелуями и печь самое вкусное счастье.",
  },
  {
    category: "В стихах",
    text: "Мама, солнышко родное,\nМне так хорошо с тобою!\nОбниму тебя любя.\nОчень я люблю тебя!",
  },
  {
    category: "В стихах",
    text: "Для любимой мамочки\nНарисую я цветы.\nПусть сбываются, родная,\nВсе заветные мечты!",
  },
  {
    category: "В стихах",
    text: "Для тебя цветы и краски,\nДля тебя улыбки, сказки.\nДля тебя, моя родная,\nВся любовь моя большая!",
  },
  {
    category: "В стихах",
    text: "Мамины объятия\nСогревают нас.\nСчастья, моя мамочка,\nКаждый день и час!",
  },
  {
    category: "В стихах",
    text: "Пусть сияют твои глазки,\nБудут дни добры, как сказки.\nУлыбайся, не грусти,\nМного счастья впереди!",
  },
  {
    category: "В стихах",
    text: "Мама, милая, родная,\nЯ тебя так обожаю!\nНарисую я цветы,\nЧтобы улыбнулась ты.",
  },
];

export const wishCategories = ["Новые", "Нежные", "Весёлые", "В стихах"];

export const initialState: EditorState = {
  templateId: templates[0].id,
  paletteId: templates[0].palette,
  font: templates[0].font,
  greeting: templates[0].greeting,
  wish: templates[0].wish,
  signature: "С любовью, твой ребёнок",
  photos: [],
  layout: "auto",
  photoMode: "portrait",
  customGreeting: false,
  customWish: false,
};

const portraitExample: Photo = {
  id: "sample-portrait",
  src: `${import.meta.env.BASE_URL}images/mother-portrait.jpg`,
  name: "Портрет для примера",
  x: 50,
  y: 35,
  zoom: 1,
  fit: "contain",
};
const togetherExample: Photo = {
  id: "sample-together",
  src: `${import.meta.env.BASE_URL}images/mother-together.jpg`,
  name: "Мама с ребёнком, пример",
  x: 43,
  y: 50,
  zoom: 1,
  fit: "contain",
};

export function getDemoPhotos(template: Template, mode: PhotoMode): Photo[] {
  if (template.photoSlots === 1)
    return [mode === "portrait" ? portraitExample : togetherExample];
  const family: Photo = {
    ...togetherExample,
    id: "sample-family",
    src: `${import.meta.env.BASE_URL}images/mother-hug.jpg`,
  };
  if (template.photoSlots === 2) return [portraitExample, family];
  if (template.photoSlots === 4)
    return [
      togetherExample,
      portraitExample,
      family,
      { ...togetherExample, id: "sample-fourth" },
    ];
  return [togetherExample, portraitExample, family];
}

export function safePhoto(photo: Photo): Photo {
  return {
    ...photo,
    fit: "contain",
    cropConfirmed: false,
    x: 50,
    y: 50,
    zoom: 1,
  };
}

export function isPhotoCropped(photo: Photo) {
  return photo.fit === "cover" && photo.cropConfirmed === true;
}

const legacyTemplates: Record<string, string> = {
  flowers: "botanical",
  bloom: "arch",
  peonies: "oval",
  spring: "botanical",
  sun: "arch",
  daisy: "botanical",
  rainbow: "panorama",
  warmth: "linen",
  love: "velvet",
  hugs: "embrace",
  kisses: "letter",
  dear: "oval",
  simple: "atelier",
  air: "editorial",
  only: "deco",
  letter: "letter",
  moments: "gallery",
  album: "diptych",
  story: "triptych",
  together: "embrace",
  garden: "botanical",
  olive: "botanical",
  meadow: "botanical",
};

export function getTemplate(id: string) {
  return (
    templates.find((template) => template.id === id) ||
    templates.find((template) => template.id === legacyTemplates[id]) ||
    templates[0]
  );
}

export function getPalette(id: string) {
  return palettes.find((palette) => palette.id === id) || palettes[0];
}

export function applyTemplate(
  state: EditorState,
  template: Template,
  variation: Partial<EditorState> = {},
): EditorState {
  return {
    ...state,
    templateId: template.id,
    paletteId: template.palette,
    font: template.font,
    photoMode: template.subject,
    photos: state.photos.map(safePhoto),
    greeting: state.customGreeting ? state.greeting : template.greeting,
    wish: state.customWish ? state.wish : template.wish,
    ...variation,
  };
}

export function getClassDesign(className: string, studentNumber: number) {
  const number = Number.isFinite(studentNumber)
    ? Math.max(1, Math.min(DESIGN_COMBINATIONS, Math.trunc(studentNumber)))
    : 1;
  const hash = [...className.trim().toLowerCase().replace(/\s/g, "")].reduce(
    (value, char) => (value * 31 + char.charCodeAt(0)) >>> 0,
    0,
  );
  const combination =
    ((hash % DESIGN_COMBINATIONS) + number - 1) % DESIGN_COMBINATIONS;
  return {
    templateId: templates[combination % templates.length].id,
    paletteId:
      palettes[Math.floor(combination / templates.length) % palettes.length].id,
    font: fontStyles[
      Math.floor(combination / (templates.length * palettes.length))
    ],
  };
}
