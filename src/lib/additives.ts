export interface AdditiveInfo {
  code: string;
  name: string;
  function: string;
  notes: string;
}

const ADDITIVES_TABLE: Record<string, AdditiveInfo> = {
  E100: {
    code: "E100",
    name: "Curcumin",
    function: "Colour (yellow-orange)",
    notes: "Extracted from turmeric root. Generally suitable for vegan and vegetarian diets.",
  },
  E120: {
    code: "E120",
    name: "Cochineal / Carminic acid",
    function: "Colour (red)",
    notes: "Derived from scale insects. Not suitable for vegetarian or vegan diets.",
  },
  E140: {
    code: "E140",
    name: "Chlorophylls",
    function: "Colour (green)",
    notes: "Plant-derived green pigment extracted from leaves and grasses.",
  },
  E150a: {
    code: "E150a",
    name: "Plain caramel",
    function: "Colour (brown)",
    notes: "Made by controlled heating of sugars without ammonium or sulfite compounds.",
  },
  E150d: {
    code: "E150d",
    name: "Sulfite ammonia caramel",
    function: "Colour (dark brown)",
    notes: "Caramel colouring made with sulfite and ammonium compounds; commonly used in colas.",
  },
  E160a: {
    code: "E160a",
    name: "Carotenes",
    function: "Colour (orange-yellow)",
    notes: "Plant or synthetically produced pigments; provitamin A carotenoids.",
  },
  E160b: {
    code: "E160b",
    name: "Annatto",
    function: "Colour (yellow-orange)",
    notes: "Natural colouring extracted from seeds of the achiote tree.",
  },
  E160bii: {
    code: "E160bii",
    name: "Annatto norbixin",
    function: "Colour (yellow-orange)",
    notes: "Water-soluble extract from annatto seeds used in savoury snacks and cheeses.",
  },
  E202: {
    code: "E202",
    name: "Potassium sorbate",
    function: "Preservative",
    notes: "Inhibits moulds and yeasts in baked goods, spreads, and drinks.",
  },
  E211: {
    code: "E211",
    name: "Sodium benzoate",
    function: "Preservative",
    notes: "Used in acidic foods and soft drinks to prevent microbial growth.",
  },
  E250: {
    code: "E250",
    name: "Sodium nitrite",
    function: "Preservative / colour fixative",
    notes: "Used in cured meats to preserve pink colour and inhibit bacterial growth.",
  },
  E296: {
    code: "E296",
    name: "Malic acid",
    function: "Acidity regulator / flavouring",
    notes: "Organic acid naturally occurring in apples and many fruits.",
  },
  E300: {
    code: "E300",
    name: "Ascorbic acid (Vitamin C)",
    function: "Antioxidant / acidity regulator",
    notes: "Prevents browning and oxidation in juices, breads, and processed foods.",
  },
  E304: {
    code: "E304",
    name: "Fatty acid esters of ascorbic acid",
    function: "Antioxidant",
    notes: "Fat-soluble form of vitamin C used to protect oils and fats from rancidity.",
  },
  E306: {
    code: "E306",
    name: "Tocopherol-rich extract (Vitamin E)",
    function: "Antioxidant",
    notes: "Naturally sourced from vegetable oils (often soya); protects fats from oxidation.",
  },
  E322: {
    code: "E322",
    name: "Lecithins",
    function: "Emulsifier",
    notes: "Usually derived from soy, sunflower, or egg yolk; check pack allergen declaration for soy or egg.",
  },
  E322i: {
    code: "E322i",
    name: "Lecithin (crude/standard)",
    function: "Emulsifier",
    notes: "Commonly sourced from soya or sunflower oil to blend fat and water ingredients smoothly.",
  },
  E330: {
    code: "E330",
    name: "Citric acid",
    function: "Acidity regulator / antioxidant",
    notes: "Organic acid found naturally in citrus fruits; commercially produced by fermentation.",
  },
  E331: {
    code: "E331",
    name: "Sodium citrates",
    function: "Acidity regulator / emulsifier",
    notes: "Sodium salts of citric acid used to buffer acidity in drinks and plant alternatives.",
  },
  E338: {
    code: "E338",
    name: "Phosphoric acid",
    function: "Acidity regulator",
    notes: "Provides sharp tartness in cola soft drinks.",
  },
  E407: {
    code: "E407",
    name: "Carrageenan",
    function: "Thickener / gelling agent",
    notes: "Extracted from red seaweeds; used in dairy and plant-based drinks for texture.",
  },
  E412: {
    code: "E412",
    name: "Guar gum",
    function: "Thickener / stabilizer",
    notes: "Plant-derived polysaccharide from guar beans.",
  },
  E415: {
    code: "E415",
    name: "Xanthan gum",
    function: "Thickener / stabilizer",
    notes: "Produced by bacterial fermentation; stabilizes sauces, dressings, and gluten-free bakes.",
  },
  E418: {
    code: "E418",
    name: "Gellan gum",
    function: "Stabilizer / gelling agent",
    notes: "Fermentation-derived gum used to keep minerals and fibres suspended in plant milks.",
  },
  E420: {
    code: "E420",
    name: "Sorbitol",
    function: "Sweetener / humectant",
    notes: "Sugar alcohol (polyol) used for sweetness and moisture retention.",
  },
  E422: {
    code: "E422",
    name: "Glycerol",
    function: "Humectant / sweetener",
    notes: "Keeps baked goods and snacks moist; can be plant- or animal-derived.",
  },
  E440: {
    code: "E440",
    name: "Pectins",
    function: "Gelling agent / stabilizer",
    notes: "Plant fibre naturally found in apples and citrus peels.",
  },
  E450: {
    code: "E450",
    name: "Diphosphates",
    function: "Raising agent / stabilizer",
    notes: "Phosphate salts used in baking powders and processed foods.",
  },
  E460: {
    code: "E460",
    name: "Cellulose",
    function: "Bulking agent / anti-caking agent",
    notes: "Insoluble plant fibre derived from wood pulp or cotton.",
  },
  E466: {
    code: "E466",
    name: "Carboxymethyl cellulose",
    function: "Thickener / stabilizer",
    notes: "Modified plant cellulose used for viscosity in sauces and ice cream.",
  },
  E471: {
    code: "E471",
    name: "Mono- and diglycerides of fatty acids",
    function: "Emulsifier / stabilizer",
    notes: "Synthetic fats made from glycerol and fatty acids (often plant oils like palm/rapeseed, occasionally animal fat; check vegan label).",
  },
  E472e: {
    code: "E472e",
    name: "DATEM (diacetyl tartaric acid esters of mono- and diglycerides)",
    function: "Emulsifier / dough conditioner",
    notes: "Strengthens gluten networks in commercial breads and pastries.",
  },
  E500: {
    code: "E500",
    name: "Sodium carbonates",
    function: "Raising agent / acidity regulator",
    notes: "Includes sodium carbonate and baking soda (E500ii).",
  },
  E500ii: {
    code: "E500ii",
    name: "Sodium hydrogen carbonate (Baking soda)",
    function: "Raising agent",
    notes: "Releases carbon dioxide during baking to leaven biscuits and cakes.",
  },
  E551: {
    code: "E551",
    name: "Silicon dioxide",
    function: "Anti-caking agent",
    notes: "Keeps powdered seasonings, salts, and mixes free-flowing.",
  },
  E621: {
    code: "E621",
    name: "Monosodium glutamate (MSG)",
    function: "Flavour enhancer",
    notes: "Sodium salt of glutamic acid used to boost savoury (umami) flavour.",
  },
  E950: {
    code: "E950",
    name: "Acesulfame K",
    function: "Artificial sweetener",
    notes: "Calorie-free high-intensity sweetener often blended with aspartame or sucralose.",
  },
  E951: {
    code: "E951",
    name: "Aspartame",
    function: "Artificial sweetener",
    notes: "Low-calorie sweetener; products containing it carry a phenylalanine source warning.",
  },
  E955: {
    code: "E955",
    name: "Sucralose",
    function: "Artificial sweetener",
    notes: "Zero-calorie sweetener made from sucrose, about 600x sweeter than sugar.",
  },
};

export function normalizeAdditiveCode(raw: string): string {
  const cleaned = raw.trim().replace(/^en:/i, "").replace(/[-\s]/g, "").toUpperCase();
  if (/^\d+[A-Z]*$/.test(cleaned)) return `E${cleaned}`;
  return cleaned.replace(/^E(\d+)([A-Z]*)$/, (_, num, suffix) => `E${num}${suffix.toLowerCase()}`);
}

export function lookupAdditive(rawCode: string): AdditiveInfo {
  const code = normalizeAdditiveCode(rawCode);
  const hit = ADDITIVES_TABLE[code];
  if (hit) return hit;

  // Fallback stripping letter suffix (e.g. E322i -> E322)
  const base = code.replace(/^(E\d+)[a-z]+$/i, "$1");
  if (base !== code && ADDITIVES_TABLE[base]) {
    return {
      ...ADDITIVES_TABLE[base],
      code,
    };
  }

  return {
    code,
    name: `${code} (food additive)`,
    function: "Listed food additive",
    notes: "Not in the bundled common E-number reference table. Check the product label for its declared role.",
  };
}

export const BUNDLED_ADDITIVE_COUNT = Object.keys(ADDITIVES_TABLE).length;
