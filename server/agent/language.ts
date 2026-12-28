// Canonical tokens are internal. Never normalize IDs as numbers or translate
// the words inside a named restaurant into a preference.
const aliases = new Map<string, string>();
for (const group of [
  "rice चावल चावाल chawal chaawal chaval",
  "biryani बिरयानी बिरियानी biriyani biriani बिर्यानी biryanee",
  "dosa डोसा दोसा डोसे dosai dosha",
  "idli इडली idly",
  "paneer पनीर panir paneeer",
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
  "veg शाकाहारी shakahari shaakahari vegetarian शाकाहार",
  "jain जैन",
  "nonveg मांसाहारी mansahari",
  "egg अंडा अंडे अण्डा anda ande eggs",
  "peanut peanuts groundnut groundnuts moongfali mungfali moongphali mungphali मूंगफली मूँगफली",
  "tree_nut almond almonds काजू kaju बादाम badam cashew cashews walnut walnuts",
  "dairy दूध doodh dudh milk डेयरी",
  "soy soya सोया सोय",
  "gluten ग्लूटेन",
  "shellfish शेलफिश",
  "without बिना bina bagair बगैर",
  "no नहीं नही nahi nahin",
  "mat मत",
  "daalna डालना डालो dalna daalo dalo",
  "allergy एलर्जी",
  "and और aur एवं",
  "or या ya",
  "ke के",
  "andar अंदर अन्दर",
  "mein में mey",
  "se से",
  "tak तक",
  "rupees रुपये रुपए रुपया rupaye rupay rupaiye rupee",
  "minutes मिनट मिनिट mins minute",
  "budget बजट",
  "servings प्लेट प्लेटें plates plate portions portion सर्विंग serving",
  "one एक ek",
  "two दो",
  "three तीन teen tin",
  "four चार chaar char",
  "five पांच पाँच paanch panch",
  "six छह छः chhah",
  "seven सात saat",
  "eight आठ aath",
  "nine नौ nau",
  "ten दस das",
  "spicy तीखा तीखी तीखे teekha tikha teekhi",
  "less कम kam",
  "mild हल्का halka",
  "cheaper सस्ता सस्ती सस्ते sasta sasti saste cheap",
  "faster जल्दी jaldi fast जल्दीवाला",
  "same वही उसी usi wahi",
  "restaurant रेस्टोरेंट रेस्तरां",
  "show दिखाओ दिखाइए dikhao",
  "first पहला पहली pehla pahla pehli",
  "second दूसरा दूसरी dusra doosra dusri doosri",
  "third तीसरा तीसरी teesra tisra",
  "fourth चौथा chautha",
  "fifth पाँचवाँ",
  "sixth छठा",
  "add जोड़ो जोड़ो जोडो jodo डालें ऐड",
  "kar कर",
  "do_verb करो karo दीजिए दीजिये",
  "yes हाँ हां haan",
  "please कृपया",
]) {
  const [value, ...words] = group.normalize("NFC").split(" ");
  for (const word of words) aliases.set(word, value);
}

export function interpret(input: string) {
  const raw = input
    .slice(0, 500)
    .normalize("NFC")
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966))
    .replace(/[।!?]+$/g, "")
    .replace(/[।;，]/g, ",")
    .replace(/[’]/g, "'")
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  const venue =
    raw.match(/\b(?:at|from)\s+([a-z]+ [a-z]+ \d{1,3})\b/) ??
    raw.match(/\b(r\d{3})\b/);
  const body = venue ? raw.replace(venue[0], " ") : raw;
  const text = body
    .replace(/\bnon[ -]?(?:veg|vegetarian)\b|नॉन[ -]?वेज/g, "nonveg")
    .replace(/\btree[ _-]nuts?\b|ट्री नट्स?/g, "tree_nut")
    .replace(/[\p{L}\p{M}_]+/gu, (w) => aliases.get(w) ?? w)
    .replace(/\b(?:no|without) nonveg\b|\bnonveg no\b/g, "veg")
    .replace(/\b(\d+(?:\.\d{1,2})?)\s*(?:rupees|rs)\b/g, "₹$1")
    .replace(/\b(\d+) (?:ke andar|se (?:less|below)|tak)\b/g, "₹$1")
    .replace(/\bbudget (?:of|is)\s+/g, "budget ")
    .replace(/\b(?:kam|less) spicy\b|\bspicy (?:less|no)\b/g, "mild")
    .replace(/\b(?:do|two) kar (?:do|two|do_verb)\b/g, "make it two")
    .replace(/\badd(?: kar)? (?:do|two|do_verb)$/, "add")
    .replace(/^(.+?) (?:wala |wali )?add$/, "add $1")
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "")
    .trim();
  return { text, restaurant: venue?.[1] };
}

const numbers = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];
export function servings(text: string) {
  // Strip amounts, time and ordinal references before interpreting counts.
  const body = text
    .replace(
      /(?:₹|under|within|budget|below|max|rs\.?)\s*₹?\s*\d+(?:\.\d+)?|\d+\s*min\w*|\b(?:first|second|third|fourth|fifth|sixth|milder|expensive) one\b/g,
      " ",
    )
    .replace(
      /\bdo (?=(?:servings|dosa|paneer|rice|biryani|idli|thali|roll|chicken|dessert|egg|masala|dal|naan|paratha|d\d+|veg|spicy|mild)\b)/g,
      "two ",
    );
  const counts = Array.from(
    body.matchAll(
      /(?<![\w.])(?:\d+(?:\.\d+)?|zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/g,
    ),
    (m) => (/^\d/.test(m[0]) ? Number(m[0]) : numbers.indexOf(m[0])),
  );
  if (
    counts.length > 1 ||
    /(?:^|\s)-\d|\b(?:eleven|twelve|half|dozen)\b/.test(body)
  )
    return 0;
  return counts[0];
}
