import { lookupAdditive } from "./additives";
import type { ProductSummary } from "./off";
import {
  EU_ALLERGENS,
  isDefaultPerson,
  isPersonConfigured,
  matchProductAgainstPerson,
  normalizeForMatch,
  personDisplayName,
  personMidName,
  personVerb,
  type HouseholdPerson,
  type HouseholdProfile,
  type MatchableProduct,
} from "./profile";
import type { IngredientToken } from "./touch";
import type { TrafficKey } from "./glance";

/** One tap on the label or on a person; the app turns it into an instant (0 model call) answer. */
export type TouchEvent =
  | { kind: "nutrient"; key: TrafficKey; product: ProductSummary }
  | { kind: "nutriscore"; product: ProductSummary }
  | { kind: "allergen"; word: string; product: ProductSummary }
  | { kind: "ingredient"; token: IngredientToken; product: ProductSummary }
  | { kind: "person"; personId: string | null; product: ProductSummary };

export interface InstantAnswer {
  question: string;
  program: string;
  /** Small tag flashed near the answer. */
  tag: string;
}

export const TAG_OFF = "0 model calls, from Open Food Facts";
export const TAG_LABEL = "0 model calls, from your label";

const q = (s: string) => JSON.stringify(s);

const NUTRIENT_META: Record<TrafficKey, { label: string; sort: string; value: (p: ProductSummary) => number | null }> = {
  sugars: { label: "sugars", sort: "sugars_asc", value: (p) => p.nutriments.sugars },
  fat: { label: "fat", sort: "fat_asc", value: (p) => p.nutriments.fat },
  saturatedFat: { label: "saturated fat", sort: "satfat_asc", value: (p) => p.nutriments.saturatedFat },
  salt: { label: "salt", sort: "salt_asc", value: (p) => p.nutriments.salt },
};

function alternativesProgram(intro: string, category: string, sortBy: string, filters: string): string {
  return [
    `root = Stack([card])`,
    `card = Card([intro, filters, list])`,
    `intro = Text(${q(intro)}, "lead")`,
    `$selected = ${q(filters)}`,
    `q = Query("similar", {category: ${q(category)}, sortBy: ${q(sortBy)}, filters: $selected}, {products: [], category: ${q(category)}, totalFetched: 0})`,
    `filters = FilterChips(["no_palm_oil", "vegan", "nutriscore_ab", "low_sugar"], $selected)`,
    `list = ProductList(q)`,
  ].join("\n");
}

/** Traffic-light pill: same category, sorted by that nutrient. */
export function nutrientAnswer(key: TrafficKey, product: ProductSummary): InstantAnswer {
  const m = NUTRIENT_META[key];
  const v = m.value(product);
  const here = v != null ? ` than ${Math.round(v * 10) / 10} g` : "";
  return {
    question: `Lower in ${m.label}${here}`,
    program: alternativesProgram(
      `Same category, lowest ${m.label} first. ${product.name} has ${v != null ? `${Math.round(v * 10) / 10} g` : "no value"} per 100 g.`,
      product.primaryCategory || "foods",
      m.sort,
      "",
    ),
    tag: TAG_OFF,
  };
}

/** Nutri-Score letter: A and B alternatives. */
export function nutriScoreAnswer(product: ProductSummary): InstantAnswer {
  return {
    question: `Nutri-Score A or B instead of ${(product.nutriscore ?? "?").toUpperCase()}`,
    program: alternativesProgram(
      `Nutri-Score A and B products in the same category as ${product.name}.`,
      product.primaryCategory || "foods",
      "nutriscore",
      "nutriscore_ab",
    ),
    tag: TAG_OFF,
  };
}

function configuredPeople(profile: HouseholdProfile): HouseholdPerson[] {
  return profile.people.filter(isPersonConfigured);
}

function personName(p: HouseholdPerson): string {
  return personDisplayName(p);
}

/** Household verdict for one allergen word that is on the label. */
export function allergenAnswer(word: string, product: ProductSummary, profile: HouseholdProfile): InstantAnswer {
  const w = normalizeForMatch(word);
  const ids = EU_ALLERGENS.filter((a) => a.synonyms.some((s) => normalizeForMatch(s) === w)).map((a) => a.id);
  const people = configuredPeople(profile);
  const affected = people.filter(
    (p) => p.allergies.some((a) => ids.includes(a)) || p.avoidWords.some((x) => normalizeForMatch(x) === w),
  );
  let status: "contains" | "clear" | "info";
  let reasons: string[];
  let title: string;
  if (people.length === 0) {
    status = "info";
    title = `${word.toUpperCase()} IS ON THE LABEL`;
    reasons = [`${product.name} lists ${word}.`, "Add your household to see who this affects."];
  } else if (affected.length > 0) {
    status = "contains";
    title = `${affected.map(personName).join(" AND ").toUpperCase()} CAN'T HAVE ${word.toUpperCase()}`;
    reasons = [
      ...affected.map((p) => `${personName(p)} ${personVerb(p, "avoids", "avoid")} ${word}`),
      ...people
        .filter((p) => !affected.includes(p))
        .map((p) => `${personName(p)} ${personVerb(p, "is", "are")} not affected by ${word}`),
    ];
  } else {
    status = "clear";
    title = `NOBODY AT HOME AVOIDS ${word.toUpperCase()}`;
    reasons = people.map((p) => `${personName(p)} ${personVerb(p, "is", "are")} not affected by ${word}`);
  }
  return {
    question: `Who does ${word} affect?`,
    program: [
      `root = Stack([verdict, ingredients])`,
      `verdict = Verdict(${q(status)}, ${q(title)}, [${reasons.slice(0, 4).map(q).join(", ")}], "Check the pack; labels change.")`,
      `ingredients = IngredientText(${q(product.ingredientsText)}, [${q(word)}])`,
    ].join("\n"),
    tag: TAG_LABEL,
  };
}

const GLOSSARY: Array<[RegExp, string]> = [
  [/palm/, "A vegetable fat pressed from oil palm fruit, solid at room temperature and cheap, so it is common in spreads and biscuits. It is high in saturated fat."],
  [/hazelnut/, "Tree nuts and one of the 14 EU allergens. They give spreads their flavour and texture."],
  [/skim|milk|whey|lactose|cream|butter/, "A dairy ingredient and one of the 14 EU allergens. It is not vegan."],
  [/sugar|glucose|syrup|dextrose|fructose/, "A sweetener. Sugars are counted together on the nutrition table, and the traffic light applies to the total."],
  [/cocoa|cacao/, "Ground cocoa beans, giving chocolate flavour and colour."],
  [/lecithin/, "An emulsifier that keeps fat and water mixed. Soy and sunflower are the usual sources."],
  [/vanill/, "A flavouring. Vanillin is the synthetic form of the vanilla aroma."],
  [/soy|soya/, "Soybeans or a soy derivative, and one of the 14 EU allergens."],
  [/wheat|flour|gluten|barley|rye|oat/, "A cereal ingredient. Wheat, barley, rye and oats contain gluten, one of the 14 EU allergens."],
  [/salt|sodium/, "Salt, which the traffic light rates per 100 g (low up to 0.3 g, high above 1.5 g)."],
  [/starch|maltodextrin/, "A thickener or bulking carbohydrate made from plants such as maize, potato or wheat."],
  [/oil|fat/, "A vegetable fat or oil used for texture and shelf life."],
  [/egg/, "Eggs, one of the 14 EU allergens. Not vegan."],
  [/peanut|groundnut/, "Peanuts, a legume and one of the 14 EU allergens."],
  [/almond|walnut|cashew|pistachio/, "Tree nuts, one of the 14 EU allergens."],
  [/yeast/, "A raising agent or flavour base. Yeast extract is rich in savoury flavour."],
];

function whatIs(label: string): string {
  const hit = GLOSSARY.find(([re]) => re.test(label));
  return hit ? hit[1] : "A declared ingredient on this label. Open Food Facts has no further detail on it.";
}

function affectedBy(label: string, code: string | null, product: ProductSummary, profile: HouseholdProfile): HouseholdPerson[] {
  const fake: MatchableProduct = {
    allergens: [],
    traces: [],
    additives: code ? [code.toUpperCase()] : [],
    ingredientsText: label,
    palmOil: /palm/.test(label) ? "yes" : "unknown",
    vegan: "unknown",
  };
  void product;
  return configuredPeople(profile).filter((p) => matchProductAgainstPerson(fake, p).status === "red");
}

/** Short answer for a tapped ingredient word (an additive opens the AdditiveCard). */
export function ingredientAnswer(token: IngredientToken, product: ProductSummary, profile: HouseholdProfile): InstantAnswer {
  const affected = affectedBy(token.label, token.additiveCode, product, profile);
  const people = configuredPeople(profile);
  const whoLine =
    people.length === 0
      ? "Add your household to see who this affects."
      : affected.length > 0
        ? `Affects ${affected.map(personName).join(", ")}.`
        : "None of your people avoid it.";

  if (token.additiveCode) {
    const info = lookupAdditive(token.additiveCode);
    return {
      question: `What is ${info.code}?`,
      program: [
        `root = Stack([verdict, additive, ingredients])`,
        `verdict = Verdict("info", ${q(`${info.code}, ${info.function.toUpperCase()}`)}, [${q(`${info.name} (${info.code})`)}, ${q(whoLine)}])`,
        `additive = AdditiveCard(${q(info.code)}, ${q(info.name)}, ${q(info.function)}, ${q(info.notes)})`,
        `ingredients = IngredientText(${q(product.ingredientsText)}, [${q(info.code)}])`,
      ].join("\n"),
      tag: TAG_LABEL,
    };
  }
  const title = token.label.charAt(0).toUpperCase() + token.label.slice(1);
  return {
    question: `What is ${token.label}?`,
    program: [
      `root = Stack([verdict, ingredients])`,
      `verdict = Verdict(${q(affected.length > 0 ? "may_contain" : "info")}, ${q(title.toUpperCase())}, [${q(whatIs(token.label))}, ${q(whoLine)}], "Label facts, not medical advice.")`,
      `ingredients = IngredientText(${q(product.ingredientsText)}, [${q(token.label)}])`,
    ].join("\n"),
    tag: TAG_LABEL,
  };
}

/** Person-safe filter string for the similar Query, e.g. "safe:nuts+milk,diet:vegan". */
export function safeFilterFor(person: HouseholdPerson): string {
  const parts: string[] = [];
  if (person.allergies.length) parts.push(`safe:${person.allergies.join("+")}`);
  for (const d of person.diets) parts.push(`diet:${d}`);
  for (const w of person.avoidWords) {
    const clean = w.toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
    if (clean) parts.push(`avoid:${clean}`);
  }
  return parts.join(",");
}

/** The answer area from one person's view: why not, and what to pick instead. */
export function personAnswer(person: HouseholdPerson, product: ProductSummary): InstantAnswer {
  const name = personName(person);
  const m = matchProductAgainstPerson(product, person);
  const you = isDefaultPerson(person);
  const words = [...new Set([...m.allergenMatches, ...m.ingredientMatches, ...m.traceMatches])].filter((w) => !/\(OFF analysis\)|^may /.test(w));
  const base = `root = Stack([verdict, ingredients${m.status === "green" ? "" : ", card"}])`;
  const lines = [base];
  if (m.status === "red") {
    lines.push(
      `verdict = Verdict("contains", ${q(`${name} CAN'T HAVE THIS`)}, [${q(m.headline)}, ${q(`Matched: ${m.matchedLabels.join(", ") || "profile rule"}`)}], "Check the pack; labels change.")`,
    );
  } else if (m.status === "amber") {
    lines.push(
      `verdict = Verdict("may_contain", ${q(`CHECK THIS FOR ${name.toUpperCase()}`)}, [${q(m.headline)}], "Check the pack; labels change.")`,
    );
  } else {
    lines.push(
      `verdict = Verdict("clear", ${q(`${name.toUpperCase()} ${personVerb(person, "IS", "ARE")} FINE WITH THIS`)}, [${q(m.headline)}], "Check the pack; labels change.")`,
    );
  }
  lines.push(`ingredients = IngredientText(${q(product.ingredientsText)}, [${words.map(q).join(", ")}])`);
  if (m.status !== "green") {
    const filters = safeFilterFor(person);
    lines.push(
      `card = Card([pick, list])`,
      `pick = Text(${q(`Pick instead, safe for ${personMidName(person)}`)}, "lead")`,
      `q = Query("similar", {category: ${q(product.primaryCategory || "foods")}, sortBy: "nutriscore", filters: ${q(filters)}}, {products: [], category: ${q(product.primaryCategory || "foods")}, totalFetched: 0})`,
      `list = ProductList(q)`,
    );
  }
  return {
    question: you ? "Your view" : `${name}'s view`,
    program: lines.join("\n"),
    tag: m.status === "green" ? TAG_LABEL : TAG_OFF,
  };
}

/** Back to the household view: everyone against this product. */
export function everyoneAnswer(product: ProductSummary, profile: HouseholdProfile): InstantAnswer {
  const people = configuredPeople(profile);
  if (people.length === 0) {
    return {
      question: "Everyone",
      program: [
        `root = Stack([verdict])`,
        `verdict = Verdict("info", "SET UP YOUR HOUSEHOLD", ["Add people and their allergies to check this product for everyone."])`,
      ].join("\n"),
      tag: TAG_LABEL,
    };
  }
  const cells: string[] = [];
  const issues: string[] = [];
  for (const p of people) {
    const m = matchProductAgainstPerson(product, p);
    if (m.status === "red") {
      cells.push(`contains: ${m.matchedLabels[0] ?? "match"}`);
      issues.push(`${personName(p)}: ${m.headline}`);
    } else if (m.status === "amber") cells.push(`may_contain: ${m.matchedLabels[0] ?? "check"}`);
    else cells.push("ok");
  }
  return {
    question: "Everyone",
    program: [
      `root = Stack([verdict, matrix])`,
      `verdict = Verdict(${q(issues.length ? "contains" : "clear")}, ${q(issues.length ? "NOT OK FOR EVERYONE" : "OK FOR EVERYONE")}, [${(issues.length ? issues.slice(0, 4) : ["No conflicts listed for your household"]).map(q).join(", ")}], "Check the pack; labels change.")`,
      `matrix = PeopleMatrix([${people.map((p) => q(personName(p))).join(", ")}], [${q(product.name)}], [${cells.map(q).join(", ")}])`,
    ].join("\n"),
    tag: TAG_LABEL,
  };
}

export function instantAnswerFor(e: TouchEvent, profile: HouseholdProfile): InstantAnswer | null {
  switch (e.kind) {
    case "nutrient":
      return nutrientAnswer(e.key, e.product);
    case "nutriscore":
      return nutriScoreAnswer(e.product);
    case "allergen":
      return allergenAnswer(e.word, e.product, profile);
    case "ingredient":
      return ingredientAnswer(e.token, e.product, profile);
    case "person": {
      if (!e.personId) return everyoneAnswer(e.product, profile);
      const person = profile.people.find((p) => p.id === e.personId);
      return person ? personAnswer(person, e.product) : null;
    }
  }
}
