// Nutrient facts per 100 g. See README for attribution and dataset versions.
import indian from "./data/indb.js";
import legacy from "./data/usda.js";
import extra from "./data/usda-extra.js";
const clean = (s) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\d]+/gu, " ")
    .trim();
const records = [...indian, ...extra, ...legacy].map(
  ([id, label, calories, protein, carbs, fat]) => ({
    key: clean(label),
    row: {
      id,
      label,
      source: typeof id === "number" ? "USDA" : "INDB",
      macros: { calories, protein, carbs, fat },
    },
  }),
);
const byName = new Map();
for (const { key, row } of records) {
  if (!byName.has(key)) byName.set(key, row);
}
const byId = new Map(records.map((r) => [String(r.row.id), r.row]));
const names = new Map();
// Editable default edible weights, not claims about a particular kitchen.
function alias(id, grams, list) {
  const row = byId.get(String(id));
  if (!row) throw Error("Unknown food code " + id);
  for (const name of list.split("|")) names.set(clean(name), { row, grams });
}
alias(
  "ASC096",
  36,
  "roti|rotis|chapati|chapatis|chapatti|chapattis|phulka|phulkas|rotiyan|rotiyaan|रोटी|रोटियां|रोटियाँ",
);
alias("ASC155", 150, "dal|daal|dhal|dal tadka|mixed dal|दाल");
alias("ASC151", 150, "moong dal|mung dal");
alias("ASC157", 150, "masoor dal");
alias("OSR139", 150, "dal makhani|daal makhani");
alias("OSR142", 150, "chana dal|channa dal");
alias(
  "ASC113",
  150,
  "rice|cooked rice|white rice|boiled rice|chawal|chaval|चावल|steamed rice",
);
alias("ASC126", 180, "curd rice|dahi chawal");
alias("ASC165", 150, "rajma|rajmah|rajma curry");
alias("ASC162", 150, "chole|chana masala|chhole|chana curry");
alias("ASC097", 65, "paratha|parathas|parantha|plain paratha");
alias("ASC098", 100, "aloo paratha|aloo parathas|aloo parantha");
alias("ASC105", 100, "paneer paratha|paneer parathas");
alias("ASC142", 55, "naan|naans");
alias("ASC144", 30, "idli|idlis|idly|idlys|इडली");
alias("ASC146", 210, "masala dosa|masala dosas");
alias("BFP148", 60, "dosa|plain dosa|dosas|dosa plain");
alias("ASC167", 150, "sambar|sambhar|sambaar");
alias("ASC001", 150, "chai|tea|milk tea|चाय");
alias("ASC021", 250, "sweet lassi|meethi lassi");
alias("ASC022", 250, "salted lassi|namkeen lassi");
alias("ASC059", 70, "egg bhurji|anda bhurji");
alias("ASC061", 140, "omelette|omelet");
alias("ASC123", 250, "veg biryani|vegetable biryani");
alias("ASC122", 250, "mutton biryani");
alias("ASC129", 180, "fried rice");
alias("ASC124", 180, "lemon rice");
alias("ASC191", 150, "matar paneer|mutter paneer");
alias("ASC195", 150, "paneer curry");
alias("ASC215", 150, "palak paneer");
alias("ASC222", 150, "paneer butter masala|butter paneer");
alias("ASC240", 180, "chicken curry");
alias("ASC242", 180, "butter chicken");
alias("ASC361", 90, "samosa|samosas|aloo samosa");
alias("ASC474", 40, "dhokla");
alias("BFP039", 110, "upma|rava upma");
alias("BFP044", 65, "poha|pohe");
alias("BFP144", 180, "khichdi|khichri|khichadi");
alias("OSR112", 250, "pav bhaji|pao bhaji");
alias(169910, 165, "mango|mangos|mangoes|aam|आम|raw mango|mango raw");
alias(173944, 118, "banana|bananas|kela|kele|केला");
alias(
  173424,
  50,
  "egg|eggs|boiled eggs|boiled egg|hard boiled egg|hard boiled eggs|anda|ande|अंडे",
);
alias(171688, 180, "apple|apples|seb");
alias(171284, 150, "curd|curds|dahi|yogurt|yoghurt|दही");
alias(171265, 200, "milk|doodh|dudh|दूध");
alias(
  171477,
  100,
  "roasted chicken breast|chicken breast roasted|cooked chicken breast",
);
alias(170567, 1.2, "almond|almonds|badam");
alias(172430, 1, "peanuts|peanut");
alias(173412, 5, "ghee");
alias(169705, 40, "oats|dry oats");
alias(2708357, 150, "cooked pasta|plain cooked pasta");
alias(2705393, 200, "buttermilk|chaas|chhaas|chaach");
alias("OSR100", 70, "besan chilla|besan cheela|gram flour chilla");
alias(2706538, 250, "chicken biryani|chicken biriyani|biryani with chicken");
alias("BFP176", 150, "rasam|tamarind rasam|puli rasam");
alias("BFP177", 150, "lemon rasam");
alias("BFP269", 120, "bhindi sabzi|bhindi sabji|okra fry");
alias("ASC184", 120, "bharwa bhindi|stuffed okra");
alias("OSR099", 150, "sabudana khichdi|sago khichdi");
alias("ASC217", 150, "sarson ka saag|sarson da saag");

const suggestedFirst = new Map([["pasta", byId.get("2708357")]]);

export function exactMatch(query) {
  const key = clean(query);
  return names.has(key) || byName.has(key);
}

// Phrase searches tolerate word order and common English plurals.
const token = (word) =>
  word.length > 3 && /s$/.test(word) && !/(ss|us|as)$/.test(word)
    ? word.slice(0, -1)
    : word;
const terms = (key) => key.split(" ").map(token);
const indexed = records.map(({ key, row }) => ({
  key,
  row,
  terms: new Set(terms(key)),
}));
export function findFoods(query) {
  const q = clean(query);
  if (!q) return [];
  const hit = names.get(q)?.row;
  const words = terms(q);
  const list = [];
  for (const { key, row, terms: match } of indexed) {
    if (hit === row || !words.every((w) => match.has(w))) continue;
    const rank =
      row === suggestedFirst.get(q) || key === q
        ? 0
        : key.startsWith(q + " ")
          ? 1
          : key.split(" ").includes(q)
            ? 2
            : 3;
    list.push({ rank, row });
  }
  list.sort(
    (a, b) => a.rank - b.rank || a.row.label.length - b.row.label.length,
  );
  return [hit, ...list.slice(0, 8).map((r) => r.row)].filter(Boolean);
}
const counts = {
  a: 1,
  an: 1,
  one: 1,
  ek: 1,
  एक: 1,
  two: 2,
  do: 2,
  दो: 2,
  three: 3,
  teen: 3,
  four: 4,
  chaar: 4,
  five: 5,
  paanch: 5,
  half: 0.5,
  aadha: 0.5,
  adhi: 0.5,
  aadhi: 0.5,
  "1/2": 0.5,
  "½": 0.5,
};
const units = {
  g: 1,
  gm: 1,
  gms: 1,
  gram: 1,
  grams: 1,
  kg: 1000,
  ml: 1,
  katori: 150,
  katoris: 150,
  bowl: 180,
  bowls: 180,
  cup: 200,
  cups: 200,
  glass: 250,
  glasses: 250,
  tsp: 5,
  tbsp: 15,
  plate: 250,
  plates: 250,
};
function parseItem(raw) {
  let s = raw
    .trim()
    .replace(/^(?:i (?:had|ate)|maine|for lunch|for dinner)\s+/, "")
    .replace(/\s+(?:khaya|khayi|khaye)$/, "");
  const qty = s.match(/^(1\/2|½|\d+(?:\.\d+)?|[^\s]+)\s*(.*)$/u);
  if (!qty) return;
  let n = 1;
  if (Object.hasOwn(counts, qty[1]) || /^\d/.test(qty[1])) {
    n = Object.hasOwn(counts, qty[1]) ? counts[qty[1]] : Number(qty[1]);
    s = qty[2].replace(/^a /, "");
  }
  const unit = s.split(" ")[0];
  const weight = Object.hasOwn(units, unit) ? units[unit] : 0;
  if (weight) s = s.slice(unit.length).trim().replace(/^of /, "");
  if (
    /^[+\-]|^\d+\s*\//.test(s) ||
    /[\d]\s*[-/]/.test(raw) ||
    /^[-.]/.test(raw.trim())
  )
    return;
  const key = clean(s.replace(/^(small|medium|large) /, ""));
  const item = names.get(key);
  const literal = byName.get(key);
  const row = item?.row || literal;
  const choices = row || weight ? findFoods(key) : [];
  if (!choices.length || !n || (!weight && n > 30)) return;
  const grams = Math.round(n * (weight || item?.grams || 100) * 100) / 100;
  if (!(grams > 0 && grams <= 5000)) return;
  return {
    catalogFood: true,
    name: row?.label || key,
    portion: raw.trim() + " · " + grams + " g",
    question: weight === 1 && unit !== "ml" ? "" : "Estimated portion.",
    parts: [{ query: key, grams, choices, uncertain: !row }],
  };
}
export function quickMeal(text) {
  const input = text.replace(/\b1\/2\b/g,"½").toLowerCase().replace(/\s+/g, " ").trim();
  const meal = input.match(/^(breakfast|lunch|dinner|snack)[: ]+/);
  const list = input
    .slice(meal?.[0].length || 0)
    .replace(/\b(dal|rajma|chole) chawal\b/g, "$1 and chawal")
    .split(/\s*(?:[,;+&]|\b(?:and|aur|with|plus)\b| और )\s*/)
    .filter(Boolean);
  if (!list.length || list.length > 10) return;
  const foods = list.map(parseItem);
  if (foods.every(Boolean))
    return {
      foods,
      meal: meal ? meal[1][0].toUpperCase() + meal[1].slice(1) : "",
      local: true,
    };
}
