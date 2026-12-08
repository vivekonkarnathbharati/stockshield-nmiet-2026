import type { PoRecommendation } from "@/lib/types";

export type DraftIntent = "expedite" | "split" | "confirm";
export type DraftLang = "en" | "hinglish" | "mr";

function formatSplitText(qty: number): { lot1: number; lot2: number } {
  const lot1 = Math.ceil(qty / 2);
  return { lot1, lot2: qty - lot1 };
}

function draftEnglish(rec: PoRecommendation, intent: DraftIntent): string {
  const qty = rec.orderQty.toLocaleString("en-IN");
  const cost = `₹${rec.totalCostInr.toLocaleString("en-IN")}`;
  const mode = rec.isExpedited ? "expedited" : "standard";
  const head = `Dear ${rec.supplierId} Dispatch Team,\nRegarding ${rec.skuId} (${rec.skuName}) — PO Qty: ${qty} units, Value: ${cost}, Mode: ${mode}, Target ETA: ${rec.etaDays} days.`;

  if (intent === "expedite") {
    return `${head}\n\nDue to urgent assembly line requirements, please prioritize this ${mode} order and confirm if dispatch can meet the ${rec.etaDays}-day ETA.`;
  }
  if (intent === "split") {
    const { lot1, lot2 } = formatSplitText(rec.orderQty);
    const splitLine = lot2 > 0
      ? `Lot 1 of ${lot1.toLocaleString("en-IN")} units immediately and Lot 2 of ${lot2.toLocaleString("en-IN")} units within ${rec.etaDays} days`
      : `${qty} unit in a single immediate lot within ${rec.etaDays} days`;
    return `${head}\n\nIf full quantity cannot ship together, please split delivery into ${splitLine}. Kindly confirm availability.`;
  }
  return `${head}\n\nPlease confirm dispatch readiness, packing status, and expected transit timeline for all ${qty} units within ${rec.etaDays} days.`;
}

function draftHinglish(rec: PoRecommendation, intent: DraftIntent): string {
  const qty = rec.orderQty.toLocaleString("en-IN");
  const cost = `₹${rec.totalCostInr.toLocaleString("en-IN")}`;
  const mode = rec.isExpedited ? "Expedited" : "Standard";
  const head = `Namaste ${rec.supplierId} team,\n${rec.skuId} (${rec.skuName}) ke liye ${qty} units (${cost}, ${mode} mode, ${rec.etaDays} din ETA) ka order schedule karna hai.`;

  if (intent === "expedite") {
    return `${head}\n\nProduction line urgent hai — please is order ko priority par expedite kijiye aur confirm kijiye ki ${rec.etaDays} din me dispatch ho jayega.`;
  }
  if (intent === "split") {
    const { lot1, lot2 } = formatSplitText(rec.orderQty);
    const splitLine = lot2 > 0
      ? `pehle ${lot1.toLocaleString("en-IN")} units aur baaki ${lot2.toLocaleString("en-IN")} units ${rec.etaDays} din ke andar`
      : `${qty} unit single lot me ${rec.etaDays} din ke andar`;
    return `${head}\n\nAgar poora stock ek saath ready nahi hai toh please split delivery bhejiye: ${splitLine}. Confirm kijiye.`;
  }
  return `${head}\n\nPlease dispatch schedule aur readiness confirm kijiye ki ${qty} units ${rec.etaDays} din ke ETA me mil jayenge.`;
}

function draftMarathi(rec: PoRecommendation, intent: DraftIntent): string {
  const qty = rec.orderQty.toLocaleString("en-IN");
  const cost = `₹${rec.totalCostInr.toLocaleString("en-IN")}`;
  const mode = rec.isExpedited ? "जलद (Expedited)" : "नियमित (Standard)";
  const head = `नमस्कार ${rec.supplierId} टीम,\n${rec.skuId} (${rec.skuName}) साठी ${qty} नग (एकूण किंमत ${cost}, ${mode}, ${rec.etaDays} दिवस ETA) ऑर्डरबाबत संपर्क करत आहोत.`;

  if (intent === "expedite") {
    return `${head}\n\nआमच्या असेंब्ली लाईनची तातडीची गरज असल्याने कृपया ही ऑर्डर प्राधान्याने ${rec.etaDays} दिवसांत पाठवता येईल का ते कळवा.`;
  }
  if (intent === "split") {
    const { lot1, lot2 } = formatSplitText(rec.orderQty);
    const splitLine = lot2 > 0
      ? `पहिला टप्पा ${lot1.toLocaleString("en-IN")} नग त्वरित आणि उर्वरित ${lot2.toLocaleString("en-IN")} नग ${rec.etaDays} दिवसांत`
      : `${qty} नग एकाच टप्प्यात ${rec.etaDays} दिवसांत`;
    return `${head}\n\nपूर्ण माल एकाच वेळी तयार नसल्यास कृपया दोन टप्प्यांत पाठवा: ${splitLine}. कृपया खात्री द्या.`;
  }
  return `${head}\n\nकृपया सर्व ${qty} नगांच्या डिस्पॅचची स्थिती आणि ${rec.etaDays} दिवसांत डिलिव्हरीची वेळ कळवा.`;
}

export function buildDraftText(rec: PoRecommendation, intent: DraftIntent, lang: DraftLang): string {
  if (lang === "hinglish") return draftHinglish(rec, intent);
  if (lang === "mr") return draftMarathi(rec, intent);
  return draftEnglish(rec, intent);
}
