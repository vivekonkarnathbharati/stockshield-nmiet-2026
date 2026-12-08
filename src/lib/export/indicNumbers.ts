type IndicLang = "hi-IN" | "mr-IN";

const MR_0_TO_99: readonly string[] = [
  "शून्य", "एक", "दोन", "तीन", "चार", "पाच", "सहा", "सात", "आठ", "नऊ",
  "दहा", "अकरा", "बारा", "तेरा", "चौदा", "पंधरा", "सोळा", "सतरा", "अठरा", "एकोणीस",
  "वीस", "एकवीस", "बावीस", "तेवीस", "चोवीस", "पंचवीस", "सव्वीस", "सत्तावीस", "अठ्ठावीस", "एकोणतीस",
  "तीस", "एकतीस", "बत्तीस", "तेहतीस", "चौतीस", "पस्तीस", "छत्तीस", "सदतीस", "अडतीस", "एकोणचाळीस",
  "चाळीस", "एकेचाळीस", "बेचाळीस", "त्रेचाळीस", "चव्वेचाळीस", "पंचेचाळीस", "सेहेचाळीस", "सत्तेचाळीस", "अठ्ठेचाळीस", "एकोणपन्नास",
  "पन्नास", "एकावन्न", "बावन्न", "त्रेपन्न", "चोपन्न", "पंचावन्न", "छप्पन्न", "सत्तावन्न", "अठ्ठावन्न", "एकोणसाठ",
  "साठ", "एकसष्ट", "बासष्ट", "त्रेसष्ट", "चौसष्ट", "पासष्ट", "सहासष्ट", "सदुसष्ट", "अडुसष्ट", "एकोणसत्तर",
  "सत्तर", "एकाहत्तर", "बाहत्तर", "त्र्याहत्तर", "चौऱ्याहत्तर", "पंच्याहत्तर", "शहात्तर", "सत्याहत्तर", "अठ्ठ्याहत्तर", "एकोणऐंशी",
  "ऐंशी", "एक्याऐंशी", "ब्याऐंशी", "त्र्याऐंशी", "चौऱ्याऐंशी", "पंच्याऐंशी", "शहाऐंशी", "सत्याऐंशी", "अठ्ठ्याऐंशी", "एकोणनव्वद",
  "नव्वद", "एक्याण्णव", "ब्याण्णव", "त्र्याण्णव", "चौऱ्याण्णव", "पंच्याण्णव", "शहाण्णव", "सत्याण्णव", "अठ्ठ्याण्णव", "नव्व्याण्णव",
];

const HI_0_TO_99: readonly string[] = [
  "शून्य", "एक", "दो", "तीन", "चार", "पांच", "छह", "सात", "आठ", "नौ",
  "दस", "ग्यारह", "बारह", "तेरह", "चौदह", "पंद्रह", "सोलह", "सत्रह", "अठारह", "उन्नीस",
  "बीस", "इक्कीस", "बाईस", "तेईस", "चौबीस", "पच्चीस", "छब्बीस", "सत्ताईस", "अठ्ठाईस", "उनतीस",
  "तीस", "इकतीस", "बत्तीस", "तैंतीस", "चौंतीस", "पैंतीस", "छत्तीस", "सैंतीस", "अड़तीस", "उनतालीस",
  "चालीस", "इकतालीस", "बयालीस", "तैंतालीस", "चवालीस", "पैंतालीस", "छियालीस", "सैंतालीस", "अड़तालीस", "उनचास",
  "पचास", "इक्यावन", "बावन", "तिरपन", "चौवन", "पचपन", "छप्पन", "सत्तावन", "अठावन", "उनसठ",
  "साठ", "इकसठ", "बासठ", "तिरसठ", "चौंसठ", "पैंसठ", "छियासठ", "सड़सठ", "अड़सठ", "उनहत्तर",
  "सत्तर", "इकहत्तर", "बहत्तर", "तिहत्तर", "चौहत्तर", "पचहत्तर", "छिहत्तर", "सतहत्तर", "अठहत्तर", "उनासी",
  "अस्सी", "इक्यासी", "बयासी", "तिरासी", "चौरासी", "पचासी", "छियासी", "सतासी", "अठासी", "नवासी",
  "नब्बे", "इक्यानवे", "बानवे", "तिरानवे", "चौरानवे", "पचानवे", "छियानवे", "सत्तानवे", "अठानवे", "निन्यानवे",
];

function formatHundreds(hundreds: number, remainder: number, lang: IndicLang): string {
  const words = lang === "mr-IN" ? MR_0_TO_99 : HI_0_TO_99;
  if (lang === "hi-IN") {
    return `${words[hundreds]} सौ`;
  }
  if (hundreds === 1) return remainder === 0 ? "शंभर" : "एकशे";
  if (hundreds === 9) return "नऊशे";
  return `${words[hundreds]}शे`;
}

/** Converts a non-negative integer into Indian-system Hindi or Marathi spoken words. */
export function integerToIndicWords(value: number, lang: IndicLang): string {
  const n = Math.max(0, Math.round(value));
  const words = lang === "mr-IN" ? MR_0_TO_99 : HI_0_TO_99;
  if (n < 100) return words[n];

  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  const lakh = Math.floor((n % 10_000_000) / 100_000);
  const thousand = Math.floor((n % 100_000) / 1_000);
  const hundreds = Math.floor((n % 1_000) / 100);
  const remainder = n % 100;

  if (crore > 0) parts.push(`${integerToIndicWords(crore, lang)} ${lang === "mr-IN" ? "कोटी" : "करोड़"}`);
  if (lakh > 0) parts.push(`${integerToIndicWords(lakh, lang)} लाख`);
  if (thousand > 0) parts.push(`${integerToIndicWords(thousand, lang)} हजार`);
  if (hundreds > 0) parts.push(formatHundreds(hundreds, remainder, lang));
  if (remainder > 0) parts.push(words[remainder]);
  return parts.join(" ");
}

/** Formats an integer or decimal number into natural Marathi or Hindi speech words. */
export function formatSpokenNumber(value: number, lang: IndicLang): string {
  const sign = value < 0 ? (lang === "mr-IN" ? "उणे " : "माइनस ") : "";
  const absVal = Math.abs(value);
  const fixed = Number.isInteger(absVal) ? String(absVal) : String(Math.round(absVal * 10) / 10);
  const [intStr, fracStr] = fixed.split(".");
  const intWords = integerToIndicWords(Number(intStr), lang);
  if (!fracStr || Number(fracStr) === 0) return `${sign}${intWords}`;
  const dotWord = lang === "mr-IN" ? "दशांश" : "दशमलव";
  const fracWords = fracStr
    .split("")
    .map((d) => (lang === "mr-IN" ? MR_0_TO_99 : HI_0_TO_99)[Number(d)] ?? d)
    .join(" ");
  return `${sign}${intWords} ${dotWord} ${fracWords}`;
}

/** Formats an INR amount into natural spoken Marathi or Hindi words ending with रुपये. */
export function formatSpokenInr(amount: number, lang: IndicLang): string {
  return `${integerToIndicWords(Math.max(0, Math.round(amount)), lang)} रुपये`;
}

/** Replaces any remaining ASCII digits inside mixed English/ID labels for clean Indic TTS. */
export function replaceAsciiDigitsForSpeech(text: string, lang: IndicLang): string {
  return text.replace(/\d+(?:\.\d+)?/g, (match) => ` ${formatSpokenNumber(Number(match), lang)} `).replace(/\s+/g, " ").trim();
}
