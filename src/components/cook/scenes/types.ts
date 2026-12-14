import type React from "react";

export const COOK_SCENE_IDS = [
  "boil",
  "chop",
  "fry",
  "stir",
  "bake",
  "serve",
  "simmer",
  "grill",
  "whisk",
  "knead",
  "blend",
  "drain",
  "season",
  "pour",
  "peel",
  "grate",
  "crack-egg",
  "rest",
] as const;

export type CookSceneId = (typeof COOK_SCENE_IDS)[number];

export interface CookSceneProps {
  className?: string;
  isFinal?: boolean;
  isStatic?: boolean;
}

export interface CookSceneMeta {
  id: CookSceneId;
  label: string;
  motionSummary: string;
  Component: React.FC<CookSceneProps>;
}
