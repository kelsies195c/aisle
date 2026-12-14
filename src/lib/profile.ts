import type { ProductSummary } from "./off";

export type EuAllergenId =
  | "celery"
  | "gluten"
  | "crustaceans"
  | "eggs"
  | "fish"
  | "lupin"
  | "milk"
  | "molluscs"
  | "mustard"
  | "peanuts"
  | "sesame"
  | "soybeans"
  | "sulphites"
  | "nuts";

export type DietId =
  | "vegan"
  | "vegetarian"
  | "halal"
  | "no_pork"
  | "no_alcohol"
  | "gluten_free"
  | "lactose_free";

export interface HouseholdProfile {
  names: string;
  allergies: EuAllergenId[];
  diets: DietId[];
  avoidWords: string[];
}

export const EMPTY_PROFILE: HouseholdProfile = {
  names: "",
  allergies: [],
  diets: [],
  avoidWords: [],
};

export interface AllergenDef {
  id: EuAllergenId;
  label: string;
  synonyms: string[];
}

export const EU_ALLERGENS: AllergenDef[] = [
  {
    id: "celery",
    label: "Celery",
    synonyms: ["celery", "celeriac", "celeri", "sellerie", "apio"],
  },
  {
    id: "gluten",
    label: "Gluten cereals",
    synonyms: [
      "gluten",
      "cereals containing gluten",
      "wheat",
      "barley",
      "rye",
      "oat",
      "oats",
      "spelt",
      "kamut",
      "triticale",
      "semolina",
      "durum",
      "bulgur",
      "couscous",
      "farro",
      "einkorn",
      "ble",
      "farine de ble",
      "orge",
      "seigle",
      "avoine",
      "weizen",
      "gerste",
      "roggen",
      "trigo",
      "cebada",
    ],
  },
  {
    id: "crustaceans",
    label: "Crustaceans",
    synonyms: [
      "crustacean",
      "crustaceans",
      "shrimp",
      "shrimps",
      "prawn",
      "prawns",
      "crab",
      "crabs",
      "lobster",
      "crayfish",
      "krill",
      "langoustine",
      "scampi",
      "crevette",
      "crevettes",
      "crustaces",
      "gamba",
      "gambas",
    ],
  },
  {
    id: "eggs",
    label: "Eggs",
    synonyms: [
      "egg",
      "eggs",
      "albumin",
      "albumen",
      "ovalbumin",
      "ovomucoid",
      "lysozyme",
      "oeuf",
      "oeufs",
      "ei",
      "eier",
      "huevo",
      "huevos",
    ],
  },
  {
    id: "fish",
    label: "Fish",
    synonyms: [
      "fish",
      "cod",
      "salmon",
      "tuna",
      "anchovy",
      "anchovies",
      "sardine",
      "sardines",
      "mackerel",
      "herring",
      "trout",
      "haddock",
      "pollock",
      "halibut",
      "tilapia",
      "poisson",
      "poissons",
      "fisch",
      "pescado",
    ],
  },
  {
    id: "lupin",
    label: "Lupin",
    synonyms: ["lupin", "lupine", "lupini", "altramuz"],
  },
  {
    id: "milk",
    label: "Milk",
    synonyms: [
      "milk",
      "dairy",
      "lactose",
      "whey",
      "casein",
      "caseinate",
      "butter",
      "buttermilk",
      "cream",
      "cheese",
      "yogurt",
      "yoghurt",
      "skimmed milk",
      "milk powder",
      "ghee",
      "kefir",
      "lait",
      "lactoserum",
      "beurre",
      "creme",
      "fromage",
      "milch",
      "molke",
      "sahne",
      "leche",
      "suero lacteo",
    ],
  },
  {
    id: "molluscs",
    label: "Molluscs",
    synonyms: [
      "mollusc",
      "molluscs",
      "mollusk",
      "mollusks",
      "mussel",
      "mussels",
      "oyster",
      "oysters",
      "clam",
      "clams",
      "squid",
      "calamari",
      "octopus",
      "scallop",
      "scallops",
      "snail",
      "whelk",
      "moule",
      "moules",
      "huitre",
      "calamar",
      "pulpo",
    ],
  },
  {
    id: "mustard",
    label: "Mustard",
    synonyms: ["mustard", "moutarde", "senf", "mostaza"],
  },
  {
    id: "peanuts",
    label: "Peanuts",
    synonyms: [
      "peanut",
      "peanuts",
      "groundnut",
      "groundnuts",
      "arachide",
      "arachides",
      "erdnuss",
      "erdnusse",
      "cacahuete",
      "cacahuetes",
    ],
  },
  {
    id: "sesame",
    label: "Sesame",
    synonyms: ["sesame", "sesame seeds", "tahini", "gingelly", "sesam", "ajonjoli"],
  },
  {
    id: "soybeans",
    label: "Soybeans",
    synonyms: ["soy", "soya", "soybean", "soybeans", "soja", "tofu", "edamame", "tempeh", "miso", "tamari"],
  },
  {
    id: "sulphites",
    label: "Sulphites",
    synonyms: [
      "sulphite",
      "sulphites",
      "sulfite",
      "sulfites",
      "sulphur dioxide",
      "sulfur dioxide",
      "metabisulphite",
      "metabisulfite",
      "bisulphite",
      "bisulfite",
      "e220",
      "e221",
      "e222",
      "e223",
      "e224",
      "e226",
      "e227",
      "e228",
      "anhydride sulfureux",
    ],
  },
  {
    id: "nuts",
    label: "Tree nuts",
    synonyms: [
      "nuts",
      "tree nuts",
      "nut",
      "hazelnut",
      "hazelnuts",
      "almond",
      "almonds",
      "walnut",
      "walnuts",
      "cashew",
      "cashews",
      "pecan",
      "pecans",
      "pistachio",
      "pistachios",
      "macadamia",
      "brazil nut",
      "brazil nuts",
      "pine nut",
      "pine nuts",
      "chestnut",
      "chestnuts",
      "noisette",
      "noisettes",
      "amande",
      "amandes",
      "noix",
      "haselnuss",
      "haselnusse",
      "mandel",
      "mandeln",
      "fruits a coque",
      "frutos de cascara",
      "avellana",
      "avellanas",
    ],
  },
];

export interface DietDef {
  id: DietId;
  label: string;
  redTerms: string[];
  amberTerms: string[];
}

export const DIET_OPTIONS: DietDef[] = [
  {
    id: "vegan",
    label: "Vegan",
    redTerms: [
      "milk",
      "dairy",
      "lactose",
      "whey",
      "casein",
      "caseinate",
      "butter",
      "buttermilk",
      "cream",
      "cheese",
      "yogurt",
      "yoghurt",
      "ghee",
      "lait",
      "lactoserum",
      "beurre",
      "egg",
      "eggs",
      "oeuf",
      "oeufs",
      "albumin",
      "ovalbumin",
      "honey",
      "miel",
      "beeswax",
      "e901",
      "gelatin",
      "gelatine",
      "e441",
      "carmine",
      "cochineal",
      "e120",
      "shellac",
      "e904",
      "lard",
      "tallow",
      "meat",
      "beef",
      "pork",
      "chicken",
      "turkey",
      "lamb",
      "duck",
      "bacon",
      "ham",
      "fish",
      "poisson",
      "salmon",
      "tuna",
      "cod",
      "anchovy",
      "anchovies",
      "shrimp",
      "prawn",
      "crab",
      "lobster",
      "mussel",
      "oyster",
      "squid",
      "rennet",
      "isinglass",
      "collagen",
    ],
    amberTerms: ["e471", "e472", "e472e", "e422", "glycerol", "glycerin", "mono and diglycerides"],
  },
  {
    id: "vegetarian",
    label: "Vegetarian",
    redTerms: [
      "meat",
      "beef",
      "pork",
      "chicken",
      "turkey",
      "lamb",
      "duck",
      "bacon",
      "ham",
      "salami",
      "pepperoni",
      "lard",
      "tallow",
      "suet",
      "gelatin",
      "gelatine",
      "e441",
      "carmine",
      "cochineal",
      "e120",
      "isinglass",
      "fish",
      "poisson",
      "salmon",
      "tuna",
      "cod",
      "anchovy",
      "anchovies",
      "shrimp",
      "prawn",
      "crab",
      "lobster",
      "mussel",
      "oyster",
      "squid",
    ],
    amberTerms: ["rennet", "e471", "e472", "e472e"],
  },
  {
    id: "halal",
    label: "Halal",
    redTerms: [
      "pork",
      "porc",
      "schwein",
      "cerdo",
      "bacon",
      "ham",
      "lard",
      "prosciutto",
      "pancetta",
      "salami",
      "pepperoni",
      "chorizo",
      "porcine",
      "gammon",
      "alcohol",
      "alcool",
      "ethanol",
      "ethyl alcohol",
      "wine",
      "vin",
      "beer",
      "rum",
      "whisky",
      "whiskey",
      "vodka",
      "brandy",
      "cognac",
      "gin",
      "liqueur",
      "carmine",
      "cochineal",
      "e120",
    ],
    amberTerms: ["gelatin", "gelatine", "e441", "rennet", "e471", "vanilla extract"],
  },
  {
    id: "no_pork",
    label: "No pork",
    redTerms: [
      "pork",
      "porc",
      "schwein",
      "cerdo",
      "bacon",
      "ham",
      "lard",
      "prosciutto",
      "pancetta",
      "salami",
      "pepperoni",
      "chorizo",
      "porcine",
      "gammon",
    ],
    amberTerms: ["gelatin", "gelatine", "e441"],
  },
  {
    id: "no_alcohol",
    label: "No alcohol",
    redTerms: [
      "alcohol",
      "alcool",
      "ethanol",
      "ethyl alcohol",
      "wine",
      "vin",
      "beer",
      "cider",
      "rum",
      "whisky",
      "whiskey",
      "vodka",
      "brandy",
      "cognac",
      "gin",
      "liqueur",
      "sherry",
      "mirin",
      "sake",
      "prosecco",
      "champagne",
    ],
    amberTerms: ["vanilla extract", "flavouring"],
  },
  {
    id: "gluten_free",
    label: "Gluten-free",
    redTerms: [
      "gluten",
      "cereals containing gluten",
      "wheat",
      "barley",
      "rye",
      "spelt",
      "kamut",
      "triticale",
      "semolina",
      "durum",
      "bulgur",
      "couscous",
      "malt",
      "ble",
      "farine de ble",
      "orge",
      "seigle",
      "weizen",
      "gerste",
      "roggen",
      "trigo",
      "cebada",
    ],
    amberTerms: ["oat", "oats", "avoine", "hafer"],
  },
  {
    id: "lactose_free",
    label: "Lactose-free",
    redTerms: [
      "lactose",
      "milk",
      "dairy",
      "whey",
      "casein",
      "caseinate",
      "butter",
      "buttermilk",
      "cream",
      "cheese",
      "yogurt",
      "yoghurt",
      "skimmed milk",
      "milk powder",
      "lait",
      "lactoserum",
      "beurre",
      "creme",
      "fromage",
      "milch",
      "molke",
      "leche",
    ],
    amberTerms: [],
  },
];

export interface ProfileMatchResult {
  configured: boolean;
  status: "red" | "amber" | "green" | "none";
  headline: string;
  allergenMatches: string[];
  traceMatches: string[];
  ingredientMatches: string[];
  matchedLabels: string[];
  note: string;
}

const STORAGE_KEY = "aisle:profile:v1";

/** Normalizes text for case-insensitive, diacritic-insensitive matching (with œ/æ expansion). */
export function normalizeForMatch(input: string): string {
  return input
    .replace(/[œŒ]/g, "oe")
    .replace(/[æÆ]/g, "ae")
    .replace(/[ß]/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findMatchedTerm(normalizedHaystack: string, terms: string[]): string | null {
  if (!normalizedHaystack) return null;
  for (const rawTerm of terms) {
    const term = normalizeForMatch(rawTerm).trim();
    if (!term) continue;
    // Word-boundary regex prevents "nut" from matching "coconut" or "nutmeg" or "peanut".
    const re = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(term)}(?:$|[^a-z0-9])`, "i");
    if (re.test(normalizedHaystack)) {
      return rawTerm;
    }
  }
  return null;
}

function findAllMatchedTerms(normalizedHaystack: string, terms: string[]): string[] {
  const hits: string[] = [];
  if (!normalizedHaystack) return hits;
  for (const rawTerm of terms) {
    const term = normalizeForMatch(rawTerm).trim();
    if (!term) continue;
    const re = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(term)}(?:$|[^a-z0-9])`, "i");
    if (re.test(normalizedHaystack)) {
      hits.push(rawTerm);
    }
  }
  return hits;
}

/** Splits an inline "May contain..." / "Traces of..." tail out of raw ingredients text. */
function splitIngredientsAndTraces(ingredientsText: string): { main: string; inlineTraces: string } {
  const norm = normalizeForMatch(ingredientsText);
  const markers = [
    "may contain traces of",
    "may contain:",
    "may contain",
    "traces of",
    "traces:",
    "peut contenir des traces de",
    "peut contenir",
    "puede contener",
    "kann spuren von",
  ];
  let splitIdx = -1;
  for (const m of markers) {
    const idx = norm.indexOf(m);
    if (idx !== -1 && (splitIdx === -1 || idx < splitIdx)) {
      splitIdx = idx;
    }
  }
  if (splitIdx === -1) {
    return { main: norm, inlineTraces: "" };
  }
  return {
    main: norm.slice(0, splitIdx),
    inlineTraces: norm.slice(splitIdx),
  };
}

function dedupe(arr: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of arr) {
    const k = normalizeForMatch(item);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(item);
    }
  }
  return out;
}

export function isProfileConfigured(profile: HouseholdProfile): boolean {
  return (
    profile.allergies.length > 0 ||
    profile.diets.length > 0 ||
    profile.avoidWords.some((w) => w.trim().length > 0)
  );
}

/** Deterministic household profile check against a scanned or OCR product (0 model calls). */
export function matchProductAgainstProfile(
  product: Pick<
    ProductSummary,
    "allergens" | "traces" | "ingredientsText" | "additives" | "palmOil" | "vegan"
  >,
  profile: HouseholdProfile,
): ProfileMatchResult {
  const note = "Always check the pack — recipes and labels change.";
  if (!isProfileConfigured(profile)) {
    return {
      configured: false,
      status: "none",
      headline: "No household profile set",
      allergenMatches: [],
      traceMatches: [],
      ingredientMatches: [],
      matchedLabels: [],
      note,
    };
  }

  const allergenMatches: string[] = [];
  const traceMatches: string[] = [];
  const ingredientMatches: string[] = [];
  const matchedLabels: string[] = [];
  const amberFlags: string[] = [];

  const normAllergens = normalizeForMatch(product.allergens.join(" , "));
  const { main: normIngMain, inlineTraces } = splitIngredientsAndTraces(product.ingredientsText);
  const normAdditives = normalizeForMatch(product.additives.join(" , "));
  const normMainCombined = [normIngMain, normAdditives].filter(Boolean).join(" , ");
  const normTraces = normalizeForMatch(
    [product.traces.join(" , "), inlineTraces].filter(Boolean).join(" , "),
  );

  // 1. EU 14 Allergens
  for (const allergenId of profile.allergies) {
    const def = EU_ALLERGENS.find((a) => a.id === allergenId);
    if (!def) continue;
    const hitAllergen = findMatchedTerm(normAllergens, def.synonyms);
    const hitIng = findMatchedTerm(normMainCombined, def.synonyms);
    const hitTrace = findMatchedTerm(normTraces, def.synonyms);

    if (hitAllergen) allergenMatches.push(hitAllergen);
    if (hitIng) ingredientMatches.push(hitIng);
    if (!hitAllergen && !hitIng && hitTrace) traceMatches.push(hitTrace);
    if (hitAllergen || hitIng || hitTrace) {
      matchedLabels.push(def.label);
    }
  }

  // 2. Diets
  for (const dietId of profile.diets) {
    const diet = DIET_OPTIONS.find((d) => d.id === dietId);
    if (!diet) continue;

    let hitRed = false;
    let hitAmber = false;

    if (dietId === "vegan") {
      if (product.vegan === "no") {
        hitRed = true;
        ingredientMatches.push("non-vegan (OFF analysis)");
      } else if (product.vegan === "may-be") {
        hitAmber = true;
        amberFlags.push("may-be vegan (OFF analysis)");
      }
    }

    const redAllergen = findAllMatchedTerms(normAllergens, diet.redTerms);
    const redIng = findAllMatchedTerms(normMainCombined, diet.redTerms);
    const redTrace = findAllMatchedTerms(normTraces, diet.redTerms);

    if (redAllergen.length) {
      allergenMatches.push(...redAllergen);
      hitRed = true;
    }
    if (redIng.length) {
      ingredientMatches.push(...redIng);
      hitRed = true;
    }
    if (!hitRed && redTrace.length) {
      traceMatches.push(...redTrace);
      hitAmber = true;
    }

    // Only apply ambiguous amber additives when product isn't already explicitly vegan=yes for vegan diet
    if (!hitRed && !(dietId === "vegan" && product.vegan === "yes")) {
      const amberHits = findAllMatchedTerms(normMainCombined, diet.amberTerms);
      if (amberHits.length) {
        amberFlags.push(...amberHits);
        hitAmber = true;
      }
    }

    if (hitRed || hitAmber) {
      matchedLabels.push(diet.label);
    }
  }

  // 3. Custom avoid-list words
  for (const rawWord of profile.avoidWords) {
    const w = rawWord.trim();
    if (!w) continue;
    const nw = normalizeForMatch(w);

    if ((nw === "palm oil" || nw === "palm") && product.palmOil === "yes") {
      ingredientMatches.push("palm oil");
      matchedLabels.push(w);
      continue;
    }
    if ((nw === "palm oil" || nw === "palm") && product.palmOil === "may-be") {
      traceMatches.push("may contain palm oil");
      matchedLabels.push(w);
      continue;
    }

    const hitA = findMatchedTerm(normAllergens, [w]);
    const hitI = findMatchedTerm(normMainCombined, [w]);
    const hitT = findMatchedTerm(normTraces, [w]);
    if (hitA) allergenMatches.push(hitA);
    if (hitI) ingredientMatches.push(hitI);
    if (!hitA && !hitI && hitT) traceMatches.push(hitT);
    if (hitA || hitI || hitT) {
      matchedLabels.push(w);
    }
  }

  const cleanAllergens = dedupe(allergenMatches);
  const cleanIngredients = dedupe(ingredientMatches);
  const cleanTraces = dedupe(traceMatches);
  const cleanAmber = dedupe([...cleanTraces, ...amberFlags]);
  const cleanLabels = dedupe(matchedLabels);

  const hasRed = cleanAllergens.length > 0 || cleanIngredients.length > 0;
  const hasAmber = !hasRed && cleanAmber.length > 0;

  if (hasRed) {
    const words = dedupe([...cleanAllergens, ...cleanIngredients]);
    return {
      configured: true,
      status: "red",
      headline: `Matched: ${words.slice(0, 4).join(", ")}${words.length > 4 ? ` +${words.length - 4}` : ""}`,
      allergenMatches: cleanAllergens,
      traceMatches: cleanTraces,
      ingredientMatches: cleanIngredients,
      matchedLabels: cleanLabels,
      note,
    };
  }

  if (hasAmber) {
    return {
      configured: true,
      status: "amber",
      headline:
        cleanTraces.length > 0
          ? `May contain traces: ${cleanTraces.slice(0, 4).join(", ")}`
          : `Check ingredient source: ${cleanAmber.slice(0, 3).join(", ")}`,
      allergenMatches: [],
      traceMatches: cleanAmber,
      ingredientMatches: [],
      matchedLabels: cleanLabels,
      note,
    };
  }

  const noIngNote =
    !product.ingredientsText.trim() && product.allergens.length === 0
      ? "No ingredients listed on Open Food Facts — check the pack."
      : note;

  if (!product.ingredientsText.trim() && product.allergens.length === 0) {
    return {
      configured: true,
      status: "amber",
      headline: "No ingredients text listed to verify profile",
      allergenMatches: [],
      traceMatches: [],
      ingredientMatches: [],
      matchedLabels: [],
      note: noIngNote,
    };
  }

  return {
    configured: true,
    status: "green",
    headline: `No ${profile.names.trim() ? `${profile.names.trim()} ` : ""}profile conflicts listed`,
    allergenMatches: [],
    traceMatches: [],
    ingredientMatches: [],
    matchedLabels: [],
    note,
  };
}

export function loadProfile(): HouseholdProfile {
  if (typeof window === "undefined" || !window.localStorage) return { ...EMPTY_PROFILE };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...EMPTY_PROFILE };
    const parsed = JSON.parse(raw) as Partial<HouseholdProfile>;
    return {
      names: typeof parsed.names === "string" ? parsed.names : "",
      allergies: Array.isArray(parsed.allergies)
        ? parsed.allergies.filter((id): id is EuAllergenId => EU_ALLERGENS.some((a) => a.id === id))
        : [],
      diets: Array.isArray(parsed.diets)
        ? parsed.diets.filter((id): id is DietId => DIET_OPTIONS.some((d) => d.id === id))
        : [],
      avoidWords: Array.isArray(parsed.avoidWords)
        ? parsed.avoidWords.filter((w): w is string => typeof w === "string" && w.trim().length > 0).slice(0, 30)
        : [],
    };
  } catch {
    return { ...EMPTY_PROFILE };
  }
}

export function saveProfile(profile: HouseholdProfile): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export interface TrimmedProfile {
  names?: string;
  allergies: string[];
  diets: string[];
  avoidWords: string[];
}

export function trimProfileForModel(profile: HouseholdProfile): TrimmedProfile | null {
  if (!isProfileConfigured(profile)) return null;
  const allergyLabels = profile.allergies
    .map((id) => EU_ALLERGENS.find((a) => a.id === id)?.label ?? id)
    .slice(0, 14);
  const dietLabels = profile.diets
    .map((id) => DIET_OPTIONS.find((d) => d.id === id)?.label ?? id)
    .slice(0, 7);
  const avoidWords = profile.avoidWords.map((w) => w.trim()).filter(Boolean).slice(0, 20);

  return {
    ...(profile.names.trim() ? { names: profile.names.trim().slice(0, 60) } : {}),
    allergies: allergyLabels,
    diets: dietLabels,
    avoidWords,
  };
}
