// Curated, exact food tokens shared across chat and catalog discovery.
// Never use synonyms for authorization, IDs, dietary labels or exclusions.
export const foodAliases = [
  "egg अंडा अंडे अण्डा anda ande eggs",
  "peanut peanuts groundnut groundnuts moongfali mungfali moongphali mungphali मूंगफली मूँगफली",
  "rice चावल चावाल chawal chaawal chaval",
  "biryani बिरयानी बिरियानी biriyani biriani बिर्यानी biryanee",
  "dosa डोसा दोसा डोसे dosai dosha",
  "idli इडली idly",
  "paneer पनीर panir paneeer",
  "tikka टिक्का",
  "sambar सांभर sambhar",
  "vada वडा वड़ा वड़ा",
  "upma उपमा",
  "paratha परांठा",
  "salad सलाद",
  "pasta पास्ता",
  "burger बर्गर",
  "khichdi खिचड़ी khichri",
  "pizza पिज्जा पिज़्ज़ा",
  "butter बटर मक्खन",
  "chaat चाट",
  "lemon नींबू",
  "hakka हक्का",
  "manchurian मंचूरियन",
  "chinese चाइनीज चाइनीज़",
  "schezwan शेजवान",
  "special स्पेशल",
  "large बड़ा बड़ी",
  "regular रेगुलर",
  "combo कॉम्बो",
  "roll रोल रोल्स",
  "thali थाली",
  "dal दाल daal",
  "naan नान",
  "chole छोले",
  "paratha पराठा पराठे parantha",
  "masala मसाला",
  "fried फ्राइड",
  "chilli चिली chili",
  "noodles नूडल्स noodle",
  "schezwan schezuan schezhuan",
  "chicken चिकन murgh",
  "fish मछली machhli",
  "prawn झींगा shrimp prawns",
  "mutton मटन",
  "curry करी",
  "dessert मिठाई मिठाइयाँ मिठाइयां meetha mitha mithai mitthai",
  "gulab गुलाब",
  "jamun जामुन",
  "rasmalai रसमलाई",
  "custard कस्टर्ड",
  "chikki चिक्की",
  "brownie ब्राउनी",
  "chocolate चॉकलेट",
  "fruit फल",
  "pani पानी paani",
  "puri पूरी पुरी poori",
  "pav पाव paav",
  "bhaji भाजी",
  "bhel भेल",
  "dabeli दाबेली",
  "aloo आलू alu",
  "makhani मखनी makhni",
  "kadai कड़ाई कढ़ाई kadhai karahi",
  "medu मेदु",
  "rava रवा rawa",
  "mysore मैसूर mysuru",
  "jeera जीरा jira",
  "bhature भटूरे bhatura",
  "dum दम",
  "sprouts स्प्राउट्स",
  "rogan रोगन",
  "josh जोश",
  "kathi काठी",
  "kung कुंग",
  "pao पाओ",
  "grilled ग्रिल्ड",
  "bowl बाउल",
  "millet मिलेट",
  "quinoa क्विनोआ",
  "crab केकड़ा",
  "chettinad चेट्टिनाड",
  "hyderabadi हैदराबादी",
  "fry फ्राई",
  "biryani biriyanis biryanis",
  "dessert desserts mithais sweets",
  "dosa dosas",
  "idli idlis",
  "brownie brownies",
];
const tokens = new Map<string, string>();
for (const group of foodAliases) {
  const [key, ...aliases] = group.normalize("NFC").split(" ");
  for (const alias of aliases) tokens.set(alias, key);
}
export const dessertName =
  /^(?:gulab jamun|rasmalai|fruit custard|chocolate brownie|peanut chikki)(?: \((?:regular|large|combo|special)\))?$/i;

export function normalizeSearch(input: string) {
  return input
    .normalize("NFC")
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966))
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim()
    .replace(/\bras malai\b/g, "rasmalai")
    .replace(/[\p{L}\p{M}\p{N}]+/gu, (w) => tokens.get(w) ?? w);
}

// Keep dish descriptors separate from restaurant names and preference clauses.
export const dishTerms = new Set(
  `chicken paneer biryani egg fried rice prawn curry dosa pizza burger special
   idli dal naan pasta thali mutton fish crab chilli manchurian schezwan hakka
   noodles masala butter chettinad lemon jeera tikka salad upma sambar vada
   bhaji chaat roll khichdi quinoa chole paratha jamun rasmalai custard brownie
   chikki chocolate gulab fruit corn regular combo large
   pani puri pav bhel dabeli aloo makhani kadai medu rava mysore bhature dum
   sprouts rogan josh kathi kung pao grilled bowl millet hyderabadi fry`.split(
    /\s+/,
  ),
);
