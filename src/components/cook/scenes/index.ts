import React from "react";
import { BakeScene } from "./BakeScene";
import { BlendScene } from "./BlendScene";
import { BoilScene } from "./BoilScene";
import { ChopScene } from "./ChopScene";
import { CrackEggScene } from "./CrackEggScene";
import { DrainScene } from "./DrainScene";
import { FryScene } from "./FryScene";
import { GrateScene } from "./GrateScene";
import { GrillScene } from "./GrillScene";
import { KneadScene } from "./KneadScene";
import { PeelScene } from "./PeelScene";
import { PourScene } from "./PourScene";
import { RestScene } from "./RestScene";
import { SeasonScene } from "./SeasonScene";
import { ServeScene } from "./ServeScene";
import { SimmerScene } from "./SimmerScene";
import { StirScene } from "./StirScene";
import { WhiskScene } from "./WhiskScene";
import { COOK_SCENE_IDS, type CookSceneId, type CookSceneMeta, type CookSceneProps } from "./types";

export { COOK_SCENE_IDS, type CookSceneId, type CookSceneMeta, type CookSceneProps };

export const COOK_SCENE_REGISTRY: Record<CookSceneId, CookSceneMeta> = {
  boil: {
    id: "boil",
    label: "Boil",
    motionSummary: "Rising bubbles, pops & wavy steam",
    Component: BoilScene,
  },
  chop: {
    id: "chop",
    label: "Chop",
    motionSummary: "Rhythmic knife & sliding slices",
    Component: ChopScene,
  },
  fry: {
    id: "fry",
    label: "Fry",
    motionSummary: "Shaking pan, sizzle & hopping oil",
    Component: FryScene,
  },
  stir: {
    id: "stir",
    label: "Stir",
    motionSummary: "Circling spoon & swirling batter",
    Component: StirScene,
  },
  bake: {
    id: "bake",
    label: "Bake",
    motionSummary: "Breathing oven glow & heat waves",
    Component: BakeScene,
  },
  serve: {
    id: "serve",
    label: "Serve",
    motionSummary: "Steam curls & confetti burst",
    Component: ServeScene,
  },
  simmer: {
    id: "simmer",
    label: "Simmer",
    motionSummary: "Gentle low bubbles & rattling lid",
    Component: SimmerScene,
  },
  grill: {
    id: "grill",
    label: "Grill",
    motionSummary: "Flickering flames & emerging grill marks",
    Component: GrillScene,
  },
  whisk: {
    id: "whisk",
    label: "Whisk",
    motionSummary: "Fast whisking & rising foam",
    Component: WhiskScene,
  },
  knead: {
    id: "knead",
    label: "Knead",
    motionSummary: "Rounded hands pressing & folding dough",
    Component: KneadScene,
  },
  blend: {
    id: "blend",
    label: "Blend",
    motionSummary: "Spinning vortex & vibrating jug",
    Component: BlendScene,
  },
  drain: {
    id: "drain",
    label: "Drain",
    motionSummary: "Tilting colander & falling water drops",
    Component: DrainScene,
  },
  season: {
    id: "season",
    label: "Season",
    motionSummary: "Shaking salt & twisting pepper mill",
    Component: SeasonScene,
  },
  pour: {
    id: "pour",
    label: "Pour",
    motionSummary: "Tilting jug & flowing stream",
    Component: PourScene,
  },
  peel: {
    id: "peel",
    label: "Peel",
    motionSummary: "Gliding peeler & curling peel ribbon",
    Component: PeelScene,
  },
  grate: {
    id: "grate",
    label: "Grate",
    motionSummary: "Box grater & falling shreds",
    Component: GrateScene,
  },
  "crack-egg": {
    id: "crack-egg",
    label: "Crack egg",
    motionSummary: "Opening shell & dropping yolk",
    Component: CrackEggScene,
  },
  rest: {
    id: "rest",
    label: "Rest",
    motionSummary: "Draped cloth, slow clock & fading steam",
    Component: RestScene,
  },
};

export const SCENE_KEYWORDS: Record<CookSceneId, readonly string[]> = {
  boil: ["boil", "cook pasta", "cook spaghetti", "cook penne", "cook noodles", "blanch", "poach"],
  chop: ["chop", "dice", "slice", "mince", "julienne", "halve", "quarter", "cube"],
  fry: ["fry", "sauté", "saute", "pan-fry", "sear", "brown", "skillet", "stir-fry"],
  stir: ["stir", "mix", "toss", "combine", "fold in", "incorporate"],
  bake: ["bake", "roast", "oven", "preheat", "traybake"],
  serve: ["serve", "plate", "garnish", "dish up", "enjoy"],
  simmer: ["simmer", "gentle bubble", "low heat", "stew", "braise", "reduce gently"],
  grill: ["grill", "char", "barbecue", "bbq", "broil", "griddle"],
  whisk: ["whisk", "beat", "whip", "froth", "emulsify"],
  knead: ["knead", "dough", "punch down", "fold and press"],
  blend: ["blend", "puree", "purée", "smoothie", "blitz", "food processor", "blender"],
  drain: ["drain", "colander", "strain", "sieve", "rinse"],
  season: ["season", "sprinkle", "salt and pepper", "black pepper", "sea salt", "pepper mill", "pinch of"],
  pour: ["pour", "drizzle", "splash", "ladle"],
  peel: ["peel", "pare"],
  grate: ["grate", "shred", "zest"],
  "crack-egg": ["crack egg", "crack the egg", "crack an egg", "crack eggs", "break egg", "yolk"],
  rest: ["rest", "stand", "cool", "chill", "marinate", "set aside", "cover with a cloth", "let sit", "proof"],
};

interface SceneMatcherRule {
  scene: CookSceneId;
  primary: RegExp;
  secondary?: RegExp;
}

const SCENE_MATCH_RULES: readonly SceneMatcherRule[] = [
  {
    scene: "whisk",
    primary: /\b(whisk(?:ing)?|beat(?:ing)?|whip(?:ping)?|froth(?:ing)?|emulsify)\b/i,
  },
  {
    scene: "crack-egg",
    primary: /\b(crack(?:ing)?\s+(?:the\s+|an?\s+|\d+\s+)?eggs?|break(?:ing)?\s+(?:the\s+|an?\s+|\d+\s+)?eggs?|crack-egg)\b/i,
    secondary: /\b(egg\s+yolk|yolk|egg\s+white)\b/i,
  },
  {
    scene: "rest",
    primary: /\b(rest(?:ing)?|marinate|chill(?:ing)?|cool(?:ing)?|let\s+(?:it\s+|the\s+\w+\s+)?(?:rest|stand|sit)|set\s+aside|cover\s+with\s+(?:a\s+)?cloth|proof(?:ing)?)\b/i,
    secondary: /\b(stand\s+for)\b/i,
  },
  {
    scene: "knead",
    primary: /\b(knead(?:ing)?|punch\s+down|fold\s+and\s+press)\b/i,
    secondary: /\bdough\b/i,
  },
  {
    scene: "blend",
    primary: /\b(blend(?:ing)?|puree|purée|blitz(?:ing)?|liquefy)\b/i,
    secondary: /\b(blender|smoothie|food\s+processor)\b/i,
  },
  {
    scene: "grate",
    primary: /\b(grate|grating|shred(?:ding)?|zest(?:ing)?)\b/i,
    secondary: /\b(grater|grated|shredded)\b/i,
  },
  {
    scene: "peel",
    primary: /\b(peel(?:ing)?|pare|paring)\b/i,
    secondary: /\b(peeler|peeled)\b/i,
  },
  {
    scene: "drain",
    primary: /\b(drain(?:ing)?|strain(?:ing)?|colander|sieve|rinse)\b/i,
    secondary: /\bdrained\b/i,
  },
  {
    scene: "pour",
    primary: /\b(pour(?:ing)?|drizzle|drizzling|splash|ladle)\b/i,
  },
  {
    scene: "boil",
    primary: /\b(boil(?:ing)?|rolling\s+boil|cook\s+(?:the\s+|[\d.]+\s*\w*\s+)?(?:pasta|penne|spaghetti|noodles|macaroni|fusilli)|blanch(?:ing)?|poach(?:ing)?)\b/i,
    secondary: /\bboiled\b/i,
  },
  {
    scene: "simmer",
    primary: /\b(simmer(?:ing)?|gentle\s+bubble|low\s+heat|stew(?:ing)?|braise|reduce\s+gently)\b/i,
  },
  {
    scene: "fry",
    primary: /\b(fry(?:ing)?|saut[eé](?:ing)?|pan-?fry|sear(?:ing)?|stir-?fry|brown\s+in)\b/i,
    secondary: /\b(skillet|frying\s+pan)\b/i,
  },
  {
    scene: "grill",
    primary: /\b(grill(?:ing)?|char(?:ring)?|barbecue|bbq|broil(?:ing)?|griddle)\b/i,
    secondary: /\bgrilled\b/i,
  },
  {
    scene: "bake",
    primary: /\b(bake|baking|roast(?:ing)?|preheat(?:ing)?|traybake)\b/i,
    secondary: /\b(oven|baked|roasted)\b/i,
  },
  {
    scene: "chop",
    primary: /\b(chop(?:ping)?|dice|dicing|slice|slicing|mince|mincing|julienne|halve|quarter|cube)\b/i,
    secondary: /\b(chopped|diced|sliced|minced)\b/i,
  },
  {
    scene: "season",
    primary: /\b(season(?:ing)?|sprinkle|salt\s+and\s+(?:black\s+)?pepper|black\s+pepper|sea\s+salt|pepper\s+mill|pinch\s+of)\b/i,
    secondary: /\b(salt|pepper)\b/i,
  },
  {
    scene: "serve",
    primary: /\b(serve|serving|plate\s+up|plate\s+the|garnish|dish\s+up|enjoy\s+your\s+meal)\b/i,
  },
  {
    scene: "stir",
    primary: /\b(stir(?:ring)?|mix(?:ing)?|toss(?:ing)?|combine|fold\s+in|incorporate)\b/i,
  },
];

const SCENE_SET = new Set<string>(COOK_SCENE_IDS);

export function isValidCookScene(value: unknown): value is CookSceneId {
  return typeof value === "string" && SCENE_SET.has(value);
}

/** Picks a scene from step instruction text using keyword matching. Defaults to "stir". */
export function matchSceneByKeywords(instruction: string): CookSceneId {
  const text = instruction.trim();
  if (!text) return "stir";

  for (const rule of SCENE_MATCH_RULES) {
    if (rule.primary.test(text)) return rule.scene;
  }
  for (const rule of SCENE_MATCH_RULES) {
    if (rule.secondary && rule.secondary.test(text)) return rule.scene;
  }
  return "stir";
}

/**
 * Resolves the scene for a cooking step.
 * Uses the OpenUI-provided scene when valid, otherwise falls back to keyword matching.
 */
export function pickSceneForStep(
  instruction: string,
  explicitScene?: string | null,
): { scene: CookSceneId; source: "model" | "fallback" } {
  const normalized = typeof explicitScene === "string" ? explicitScene.trim().toLowerCase() : "";
  if (isValidCookScene(normalized)) {
    return { scene: normalized, source: "model" };
  }
  return { scene: matchSceneByKeywords(instruction), source: "fallback" };
}

/** Picks a fitting static scene icon for a mise en place ingredient checklist row. */
export function pickIconSceneForIngredient(name: string, category?: string): CookSceneId {
  const text = `${name} ${category ?? ""}`.toLowerCase();
  if (/\b(egg|eggs)\b/.test(text)) return "crack-egg";
  if (/\b(cheese|parmesan|cheddar|mozzarella|zest)\b/.test(text)) return "grate";
  if (/\b(carrot|potato|sweet potato|ginger|cucumber|squash)\b/.test(text)) return "peel";
  if (/\b(salt|pepper|spice|cumin|paprika|chili|chilli|oregano|thyme|cinnamon)\b/.test(text)) return "season";
  if (/\b(oil|olive oil|milk|oat drink|cream|water|stock|broth|sauce|passata|vinegar|soy sauce|lemon juice)\b/.test(text)) {
    return "pour";
  }
  if (/\b(flour|dough|bread|flatbread|yeast)\b/.test(text)) return "knead";
  if (/\b(pasta|penne|spaghetti|noodle|rice|quinoa|lentil)\b/.test(text)) return "boil";
  if (/\b(chickpea|bean|canned|tinned)\b/.test(text)) return "drain";
  if (/\b(onion|garlic|tomato|basil|herb|spinach|pepper|zucchini|mushroom|broccoli|scallion|parsley|cilantro)\b/.test(text)) {
    return "chop";
  }
  if (/\b(chicken|tofu|steak|halloumi|salmon|fillet)\b/.test(text)) return "grill";
  return "stir";
}

export const CookScene: React.FC<{
  scene: CookSceneId;
  isFinal?: boolean;
  isStatic?: boolean;
  className?: string;
}> = ({ scene, isFinal, isStatic, className }) => {
  const entry = COOK_SCENE_REGISTRY[scene] ?? COOK_SCENE_REGISTRY.stir;
  const SceneComponent = entry.Component;
  return React.createElement(SceneComponent, { isFinal, isStatic, className });
};
