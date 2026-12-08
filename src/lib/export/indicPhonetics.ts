type IndicLang = "hi-IN" | "mr-IN";

const MR_PHONETIC_0_TO_99: readonly string[] = [
  "shoonya", "ek", "don", "teen", "chaar", "paach", "saha", "saat", "aath", "nau",
  "daha", "akra", "baara", "tera", "chauda", "pandhra", "sola", "satra", "athra", "ekonis",
  "vees", "ekvees", "baavees", "tevees", "chovees", "panchvees", "savvees", "sattaavees", "atthavees", "ekontees",
  "tees", "ektees", "battees", "tehtees", "chautees", "pastees", "chattees", "sadtees", "adtees", "ekonchaalis",
  "chaalis", "ekechaalis", "bechaalis", "trechaalis", "chavvechaalis", "panchechaalis", "sehechaalis", "sattechaalis", "atthechaalis", "ekonpannaas",
  "pannaas", "ekaavanna", "baavanna", "trepanna", "chopanna", "panchaavanna", "chappanna", "sattavanna", "atthavanna", "ekonsaath",
  "saath", "eksashta", "baasashta", "tresashta", "chausashta", "paasashta", "sahasashta", "sadusashta", "adusashta", "ekonsattar",
  "sattar", "ekaahattar", "baahattar", "tryaahattar", "chauryahattar", "panchyahattar", "shahaattar", "satyahattar", "atthyaahattar", "ekon-ainshi",
  "ainshi", "ekya-ainshi", "bya-ainshi", "trya-ainshi", "chaurya-ainshi", "panchya-ainshi", "shaha-ainshi", "satya-ainshi", "atthya-ainshi", "ekonnavvad",
  "navvad", "ekyannav", "byannav", "tryannav", "chauryannav", "panchyannav", "shahannav", "satyannav", "atthyannav", "navvyannav",
];

const HI_PHONETIC_0_TO_99: readonly string[] = [
  "shoonya", "ek", "do", "teen", "chaar", "paanch", "chhah", "saat", "aath", "nau",
  "das", "gyaarah", "baarah", "terah", "chaudah", "pandrah", "solah", "satrah", "atharah", "unnees",
  "bees", "ikkees", "baaees", "teees", "chaubees", "pachchees", "chhabbees", "sattaaees", "atthaaees", "untees",
  "tees", "ikattees", "battees", "taintees", "chauntees", "paintees", "chattees", "saintees", "adtees", "untaalis",
  "chaalis", "iktaalis", "bayaalis", "taintaalis", "chawaalis", "paintaalis", "chiyaalis", "saintaalis", "adtaalis", "unchaas",
  "pachaas", "ikyaavan", "baavan", "tirpan", "chauvan", "pachpan", "chhappan", "sattaavan", "atthaavan", "unsath",
  "saath", "iksath", "baasath", "tirsath", "chaunsath", "painsath", "chiyaasath", "sadsath", "adsath", "unhattar",
  "sattar", "ikhattar", "bahattar", "tihattar", "chauhattar", "pachhattar", "chhihattar", "sathattar", "athhattar", "unaasi",
  "assi", "ikyaasi", "bayaasi", "tiraasi", "chauraasi", "pachaasi", "chiyaasi", "sataasi", "athaasi", "navaasi",
  "nabbe", "ikyaanve", "baanve", "tiraanve", "chauraanve", "pachaanve", "chiyaanve", "sattaanve", "atthaanve", "ninyaanve",
];

function formatPhoneticHundreds(hundreds: number, remainder: number, lang: IndicLang): string {
  const words = lang === "mr-IN" ? MR_PHONETIC_0_TO_99 : HI_PHONETIC_0_TO_99;
  if (lang === "hi-IN") return `${words[hundreds]} sau`;
  if (hundreds === 1) return remainder === 0 ? "shambhar" : "ek-she";
  return `${words[hundreds]}-she`;
}

/** Converts a non-negative integer into Latin phonetic Marathi or Hindi words for en-IN fallback TTS. */
export function integerToPhoneticWords(value: number, lang: IndicLang): string {
  const n = Math.max(0, Math.round(value));
  const words = lang === "mr-IN" ? MR_PHONETIC_0_TO_99 : HI_PHONETIC_0_TO_99;
  if (n < 100) return words[n];

  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  const lakh = Math.floor((n % 10_000_000) / 100_000);
  const thousand = Math.floor((n % 100_000) / 1_000);
  const hundreds = Math.floor((n % 1_000) / 100);
  const remainder = n % 100;

  if (crore > 0) parts.push(`${integerToPhoneticWords(crore, lang)} ${lang === "mr-IN" ? "koti" : "karod"}`);
  if (lakh > 0) parts.push(`${integerToPhoneticWords(lakh, lang)} laakh`);
  if (thousand > 0) parts.push(`${integerToPhoneticWords(thousand, lang)} hazaar`);
  if (hundreds > 0) parts.push(formatPhoneticHundreds(hundreds, remainder, lang));
  if (remainder > 0) parts.push(words[remainder]);
  return parts.join(" ");
}

/** Formats an integer or decimal into phonetic Marathi/Hindi words safe for English TTS engines. */
export function formatPhoneticNumber(value: number, lang: IndicLang): string {
  const absVal = Math.abs(value);
  const fixed = Number.isInteger(absVal) ? String(absVal) : String(Math.round(absVal * 10) / 10);
  const [intStr, fracStr] = fixed.split(".");
  const intWords = integerToPhoneticWords(Number(intStr), lang);
  if (!fracStr || Number(fracStr) === 0) return intWords;
  const words = lang === "mr-IN" ? MR_PHONETIC_0_TO_99 : HI_PHONETIC_0_TO_99;
  const dotWord = lang === "mr-IN" ? "point" : "dashamlav";
  const fracWords = fracStr.split("").map((d) => words[Number(d)] ?? d).join(" ");
  return `${intWords} ${dotWord} ${fracWords}`;
}

/** Formats an INR amount into phonetic Marathi or Hindi words ending with rupaye. */
export function formatPhoneticInr(amount: number, lang: IndicLang): string {
  return `${integerToPhoneticWords(Math.max(0, Math.round(amount)), lang)} rupaye`;
}

/** Replaces digits inside mixed labels into phonetic Marathi/Hindi words. */
export function replaceDigitsPhonetic(text: string, lang: IndicLang): string {
  return text.replace(/\d+(?:\.\d+)?/g, (m) => ` ${formatPhoneticNumber(Number(m), lang)} `).replace(/\s+/g, " ").trim();
}
