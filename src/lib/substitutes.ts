import { mergeStatements } from "@openuidev/lang-core";
import type { HistoryEntry } from "./history";
import {
  formatScaledQuantity,
  isIngredientHaveIt,
  parseCookStepsFromProgram,
  type CookStepItem,
  type MealIngredient,
} from "./meal";
import {
  matchProductAgainstPerson,
  normalizeForMatch,
  personDisplayName,
  type HouseholdPerson,
  type MatchableProduct,
} from "./profile";
import type { ShoppingListItem } from "./shopping-list";

export type SubstituteDietTag = "vegan" | "dairy-free" | "gluten-free" | "nut-free";

export interface RatioPart {
  factor: number;
  label: string;
}

export interface SubstituteSpec {
  name: string;
  ratio: string;
  ratioParts?: RatioPart[];
  tags: string[];
  note: string;
  ingredientsText?: string;
  allergens?: string[];
  matchTerms?: string[];
}

export interface SubstituteTableEntry {
  key: string;
  label: string;
  aliases: string[];
  substitutes: SubstituteSpec[];
}

export interface EnrichedSubstitute extends SubstituteSpec {
  haveIt: boolean;
  conflicts: string[];
  isSafe: boolean;
}

export const SUBSTITUTES_TABLE: SubstituteTableEntry[] = [
  {
    key: "butter",
    label: "Butter",
    aliases: ["unsalted butter", "salted butter", "melted butter"],
    substitutes: [
      {
        name: "Olive oil",
        ratio: "1 tbsp butter → ¾ tbsp olive oil",
        ratioParts: [{ factor: 0.75, label: "olive oil" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Lighter savoury fruitiness; skips dairy browning in pan sauces.",
      },
      {
        name: "Coconut oil",
        ratio: "1 cup butter → 1 cup solid coconut oil",
        ratioParts: [{ factor: 1, label: "coconut oil" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Matches solid fat structure in baking; mild coconut aroma unless refined.",
      },
      {
        name: "Mashed avocado",
        ratio: "1 cup butter → 1 cup mashed ripe avocado",
        ratioParts: [{ factor: 1, label: "mashed avocado" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Keeps bakes moist and tender; adds a faint green tint.",
      },
    ],
  },
  {
    key: "eggs for baking",
    label: "Eggs (baking)",
    aliases: ["egg for baking", "baking egg", "baking eggs"],
    substitutes: [
      {
        name: "Aquafaba",
        ratio: "1 egg → 3 tbsp chickpea brine (aquafaba)",
        ratioParts: [{ factor: 3, label: "aquafaba" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Whips and binds light cakes or meringues with almost neutral flavour.",
      },
      {
        name: "Applesauce",
        ratio: "1 egg → ¼ cup unsweetened applesauce",
        ratioParts: [{ factor: 0.25, label: "unsweetened applesauce" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Adds moisture and gentle sweetness; cakes turn out slightly denser.",
      },
      {
        name: "Chia egg",
        ratio: "1 egg → 1 tbsp chia seeds + 3 tbsp water",
        ratioParts: [{ factor: 1, label: "chia egg" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Binds muffins and quick breads well; leaves tiny speckled seeds.",
      },
    ],
  },
  {
    key: "egg",
    label: "Egg",
    aliases: ["eggs", "whole egg", "beaten egg"],
    substitutes: [
      {
        name: "Flax egg",
        ratio: "1 egg → 1 tbsp ground flaxseed + 3 tbsp water",
        ratioParts: [{ factor: 1, label: "flax egg" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Great binder with a mild nutty-earthy note; does not aerate soufflés.",
      },
      {
        name: "Silken tofu",
        ratio: "1 egg → ¼ cup blended silken tofu",
        ratioParts: [{ factor: 0.25, label: "blended silken tofu" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Neutral taste and creamy richness; holds custards and dense bakes.",
        ingredientsText: "silken tofu, soybeans",
        allergens: ["soybeans"],
      },
      {
        name: "Mashed banana",
        ratio: "1 egg → ¼ cup mashed ripe banana",
        ratioParts: [{ factor: 0.25, label: "mashed banana" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Sweet and moist; brings noticeable banana flavour to pancakes or bakes.",
      },
    ],
  },
  {
    key: "milk",
    label: "Milk",
    aliases: ["whole milk", "semi-skimmed milk", "skimmed milk", "dairy milk", "oat milk", "oat drink"],
    substitutes: [
      {
        name: "Oat drink",
        ratio: "1 cup milk → 1 cup oat drink",
        ratioParts: [{ factor: 1, label: "oat drink" }],
        tags: ["vegan", "dairy-free", "nut-free"],
        note: "Naturally creamy and slightly sweet; works well in sauces and coffee.",
        matchTerms: ["oat drink", "oat milk", "alpro oat"],
      },
      {
        name: "Soy drink",
        ratio: "1 cup milk → 1 cup unsweetened soy drink",
        ratioParts: [{ factor: 1, label: "soy drink" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Closest protein and browning behaviour to dairy milk in baking.",
        ingredientsText: "soy drink, soybeans",
        allergens: ["soybeans"],
      },
      {
        name: "Almond drink",
        ratio: "1 cup milk → 1 cup unsweetened almond drink",
        ratioParts: [{ factor: 1, label: "almond drink" }],
        tags: ["vegan", "dairy-free", "gluten-free"],
        note: "Thinner texture with a subtle roasted nut note.",
        ingredientsText: "almond drink, almonds",
        allergens: ["nuts"],
      },
    ],
  },
  {
    key: "cream",
    label: "Cream",
    aliases: ["heavy cream", "double cream", "single cream", "whipping cream", "cooking cream"],
    substitutes: [
      {
        name: "oat drink + olive oil",
        ratio: "1 cup cream → ¾ cup oat drink + ¼ cup olive oil",
        ratioParts: [
          { factor: 0.75, label: "oat drink" },
          { factor: 0.25, label: "olive oil" },
        ],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Silky dairy-free richness; simmer gently on lower heat so it stays smooth.",
        matchTerms: ["oat drink", "oat milk", "alpro", "olive oil"],
      },
      {
        name: "Milk + melted butter",
        ratio: "1 cup cream → ¾ cup milk + ¼ cup melted butter",
        ratioParts: [
          { factor: 0.75, label: "milk" },
          { factor: 0.25, label: "melted butter" },
        ],
        tags: ["gluten-free", "nut-free"],
        note: "Rich dairy flavour for soups and pasta; will not whip to stiff peaks.",
        ingredientsText: "milk, butter",
        allergens: ["milk"],
      },
      {
        name: "Cashew cream",
        ratio: "1 cup cream → ¾ cup soaked cashews + ½ cup water, blended",
        ratioParts: [{ factor: 1, label: "cashew cream" }],
        tags: ["vegan", "dairy-free", "gluten-free"],
        note: "Velvety, thick body with mild sweetness; thickens further as it simmers.",
        ingredientsText: "cashew cream, cashews",
        allergens: ["nuts"],
      },
    ],
  },
  {
    key: "sour cream",
    label: "Sour cream",
    aliases: ["soured cream", "creme fraiche"],
    substitutes: [
      {
        name: "Plain yoghurt",
        ratio: "1 cup sour cream → 1 cup thick plain yoghurt",
        ratioParts: [{ factor: 1, label: "plain yoghurt" }],
        tags: ["gluten-free", "nut-free"],
        note: "Similar tang and cool creaminess, slightly lighter fat content.",
        ingredientsText: "milk, yoghurt",
        allergens: ["milk"],
      },
      {
        name: "Oat yoghurt + lemon",
        ratio: "1 cup sour cream → 1 cup plain oat yoghurt + 1 tsp lemon juice",
        ratioParts: [{ factor: 1, label: "oat yoghurt + lemon juice" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Fresh tang without dairy; stir in off the heat so it does not separate.",
      },
      {
        name: "Blended cottage cheese + lemon",
        ratio: "1 cup sour cream → 1 cup blended cottage cheese + 1 tbsp lemon",
        ratioParts: [{ factor: 1, label: "blended cottage cheese + lemon" }],
        tags: ["gluten-free", "nut-free"],
        note: "Higher protein and slightly thicker; blend until completely smooth.",
        ingredientsText: "cottage cheese, milk",
        allergens: ["milk"],
      },
    ],
  },
  {
    key: "yoghurt",
    label: "Yoghurt",
    aliases: ["yogurt", "greek yoghurt", "greek yogurt", "plain yoghurt", "plain yogurt"],
    substitutes: [
      {
        name: "Oat or soy yoghurt",
        ratio: "1 cup yoghurt → 1 cup unsweetened oat or soy yoghurt",
        ratioParts: [{ factor: 1, label: "plant yoghurt" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Matches tang and spoonable texture; choose unsweetened for savoury dishes.",
      },
      {
        name: "Sour cream",
        ratio: "1 cup yoghurt → 1 cup sour cream",
        ratioParts: [{ factor: 1, label: "sour cream" }],
        tags: ["gluten-free", "nut-free"],
        note: "Richer and slightly milder acidity.",
        ingredientsText: "sour cream, milk",
        allergens: ["milk"],
      },
      {
        name: "Buttermilk",
        ratio: "1 cup yoghurt → 1 cup buttermilk",
        ratioParts: [{ factor: 1, label: "buttermilk" }],
        tags: ["gluten-free", "nut-free"],
        note: "Thinner consistency; ideal for marinades and batters rather than toppings.",
        ingredientsText: "buttermilk, milk",
        allergens: ["milk"],
      },
    ],
  },
  {
    key: "buttermilk",
    label: "Buttermilk",
    aliases: [],
    substitutes: [
      {
        name: "Oat drink + apple cider vinegar",
        ratio: "1 cup buttermilk → 1 cup oat drink + 1 tbsp vinegar (rest 5 min)",
        ratioParts: [{ factor: 1, label: "oat drink + vinegar" }],
        tags: ["vegan", "dairy-free", "nut-free"],
        note: "Gives the exact acidity needed to activate baking soda with zero dairy.",
      },
      {
        name: "Milk + lemon juice",
        ratio: "1 cup buttermilk → 1 cup milk + 1 tbsp lemon juice (rest 5 min)",
        ratioParts: [{ factor: 1, label: "milk + lemon juice" }],
        tags: ["gluten-free", "nut-free"],
        note: "Slightly thinner than cultured buttermilk; identical tang in pancakes.",
        ingredientsText: "milk",
        allergens: ["milk"],
      },
      {
        name: "Plain yoghurt + water",
        ratio: "1 cup buttermilk → ¾ cup plain yoghurt + ¼ cup water",
        ratioParts: [
          { factor: 0.75, label: "plain yoghurt" },
          { factor: 0.25, label: "water" },
        ],
        tags: ["gluten-free", "nut-free"],
        note: "Matches cultured thickness and acidity.",
        ingredientsText: "yoghurt, milk",
        allergens: ["milk"],
      },
    ],
  },
  {
    key: "cheese",
    label: "Cheese",
    aliases: ["parmesan", "cheddar", "mozzarella", "grated cheese"],
    substitutes: [
      {
        name: "Nutritional yeast",
        ratio: "¼ cup grated cheese → 2 tbsp nutritional yeast + pinch salt",
        ratioParts: [{ factor: 0.5, label: "nutritional yeast" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Brings savoury umami depth to sauces; does not melt or stretch.",
      },
      {
        name: "Crumbled tofu + olive oil",
        ratio: "100 g cheese → 100 g firm crumbled tofu + 1 tbsp olive oil + salt",
        ratioParts: [{ factor: 1, label: "crumbled tofu + olive oil" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Mimics ricotta or feta crumble cleanly.",
        ingredientsText: "tofu, soybeans",
        allergens: ["soybeans"],
      },
      {
        name: "Almond parmesan",
        ratio: "¼ cup parmesan → 3 tbsp ground almonds + 1 tbsp nutritional yeast",
        ratioParts: [{ factor: 1, label: "almond parmesan" }],
        tags: ["vegan", "dairy-free", "gluten-free"],
        note: "Nutty crunch and savoury finish for pasta or salads.",
        ingredientsText: "almonds",
        allergens: ["nuts"],
      },
    ],
  },
  {
    key: "onion",
    label: "Onion",
    aliases: ["yellow onion", "red onion", "white onion", "onions"],
    substitutes: [
      {
        name: "Shallots",
        ratio: "1 medium onion → 2–3 shallots, finely chopped",
        ratioParts: [{ factor: 2, label: "shallots" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Sweeter and slightly more delicate; browns faster so watch the heat.",
      },
      {
        name: "Leek",
        ratio: "1 medium onion → 1 cup sliced leek (white & light green parts)",
        ratioParts: [{ factor: 1, label: "sliced leek" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Milder, buttery sweetness that melts smoothly into soups and stews.",
      },
      {
        name: "Spring onions",
        ratio: "1 medium onion → 4–5 spring onions, sliced",
        ratioParts: [{ factor: 4, label: "spring onions" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Fresher, crisper bite; cooks in half the time.",
      },
    ],
  },
  {
    key: "garlic",
    label: "Garlic",
    aliases: ["garlic cloves", "cloves garlic", "minced garlic"],
    substitutes: [
      {
        name: "Garlic powder",
        ratio: "1 clove garlic → ⅛ tsp garlic powder",
        ratioParts: [{ factor: 0.125, label: "garlic powder" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Mellow roasted-garlic warmth without sharp bite; add with liquids.",
      },
      {
        name: "Shallot",
        ratio: "1 clove garlic → ½ small shallot, finely minced",
        ratioParts: [{ factor: 0.5, label: "minced shallot" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Gentle savoury aroma without garlic pungency.",
      },
      {
        name: "Asafoetida (hing)",
        ratio: "1 clove garlic → tiny pinch asafoetida warmed in oil",
        ratioParts: [{ factor: 0.1, label: "pinch asafoetida" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Surprisingly savoury allium depth once bloomed in hot oil for 10 sec.",
      },
    ],
  },
  {
    key: "shallot",
    label: "Shallot",
    aliases: ["shallots"],
    substitutes: [
      {
        name: "Onion + garlic",
        ratio: "1 shallot → ¼ small onion + ½ small garlic clove",
        ratioParts: [{ factor: 0.25, label: "finely chopped onion + garlic" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Close aromatic balance; slightly sharper when used raw in dressings.",
      },
      {
        name: "Spring onion whites",
        ratio: "1 shallot → 2 spring onion white bulbs, sliced",
        ratioParts: [{ factor: 2, label: "spring onion whites" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Mild and crisp; softens quickly.",
      },
      {
        name: "Leek",
        ratio: "1 shallot → 3 tbsp finely sliced leek",
        ratioParts: [{ factor: 3, label: "sliced leek" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Soft, gentle sweetness without harshness.",
      },
    ],
  },
  {
    key: "lemon",
    label: "Lemon",
    aliases: ["lemon juice", "fresh lemon", "lemon zest"],
    substitutes: [
      {
        name: "Lime juice",
        ratio: "1 tbsp lemon juice → 1 tbsp lime juice",
        ratioParts: [{ factor: 1, label: "lime juice" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Slightly sharper, floral citrus brightness.",
      },
      {
        name: "White wine vinegar",
        ratio: "1 tbsp lemon juice → ½ tbsp white wine vinegar",
        ratioParts: [{ factor: 0.5, label: "white wine vinegar" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Clean acidity for sauces and dressings without citrus aroma.",
      },
      {
        name: "Apple cider vinegar",
        ratio: "1 tbsp lemon juice → ½ tbsp apple cider vinegar",
        ratioParts: [{ factor: 0.5, label: "apple cider vinegar" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Fruity tang; works well in hearty soups and braised greens.",
      },
    ],
  },
  {
    key: "lime",
    label: "Lime",
    aliases: ["lime juice", "fresh lime"],
    substitutes: [
      {
        name: "Lemon juice",
        ratio: "1 tbsp lime juice → 1 tbsp lemon juice",
        ratioParts: [{ factor: 1, label: "lemon juice" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Bright citrus lift, slightly rounder and less aromatic than lime.",
      },
      {
        name: "Rice vinegar",
        ratio: "1 tbsp lime juice → 2 tsp rice vinegar",
        ratioParts: [{ factor: 0.67, label: "rice vinegar" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Gentle, clean acidity ideal for stir-fries and noodle bowls.",
      },
      {
        name: "Apple cider vinegar",
        ratio: "1 tbsp lime juice → ½ tbsp apple cider vinegar",
        ratioParts: [{ factor: 0.5, label: "apple cider vinegar" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Cuts richness well when citrus is out of reach.",
      },
    ],
  },
  {
    key: "vinegar",
    label: "Vinegar",
    aliases: ["white wine vinegar", "apple cider vinegar", "red wine vinegar", "rice vinegar", "balsamic vinegar"],
    substitutes: [
      {
        name: "Fresh lemon juice",
        ratio: "1 tbsp vinegar → 1 tbsp fresh lemon juice",
        ratioParts: [{ factor: 1, label: "lemon juice" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Brighter, fresher finish than vinegar.",
      },
      {
        name: "Fresh lime juice",
        ratio: "1 tbsp vinegar → 1 tbsp fresh lime juice",
        ratioParts: [{ factor: 1, label: "lime juice" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Zesty tang; great in salsas, tacos, and slaws.",
      },
      {
        name: "Dry white wine",
        ratio: "1 tbsp vinegar → 2 tbsp dry white wine",
        ratioParts: [{ factor: 2, label: "white wine" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Milder acidity with savoury fruitiness; simmer off alcohol.",
      },
    ],
  },
  {
    key: "white wine",
    label: "White wine",
    aliases: ["dry white wine"],
    substitutes: [
      {
        name: "Vegetable stock + lemon juice",
        ratio: "1 cup white wine → 1 cup vegetable stock + 1 tbsp lemon juice",
        ratioParts: [{ factor: 1, label: "vegetable stock + lemon juice" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Alcohol-free depth and bright acidity for risottos and pan sauces.",
      },
      {
        name: "Unsweetened apple juice + vinegar",
        ratio: "1 cup white wine → ¾ cup apple juice + 1 tbsp white vinegar",
        ratioParts: [{ factor: 0.75, label: "apple juice + white vinegar" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Slightly sweeter fruit note; pairs well with pork, tofu, or squash.",
      },
      {
        name: "Water + lemon juice",
        ratio: "1 cup white wine → 1 cup water + 1 tbsp lemon juice",
        ratioParts: [{ factor: 1, label: "water + lemon juice" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Deglazes the pan cleanly without adding sweetness.",
      },
    ],
  },
  {
    key: "red wine",
    label: "Red wine",
    aliases: ["dry red wine"],
    substitutes: [
      {
        name: "Stock + balsamic vinegar",
        ratio: "1 cup red wine → 1 cup stock + 1 tbsp balsamic vinegar",
        ratioParts: [{ factor: 1, label: "stock + balsamic vinegar" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Rich, dark colour and savoury-sweet tang for braises and ragù.",
      },
      {
        name: "Unsweetened cranberry juice",
        ratio: "1 cup red wine → 1 cup unsweetened cranberry juice",
        ratioParts: [{ factor: 1, label: "unsweetened cranberry juice" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Tannic dryness and deep ruby colour; avoid sweetened juice blends.",
      },
      {
        name: "Pomegranate juice + water",
        ratio: "1 cup red wine → ¾ cup pomegranate juice + ¼ cup water",
        ratioParts: [
          { factor: 0.75, label: "pomegranate juice" },
          { factor: 0.25, label: "water" },
        ],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Fruity tannin bite; season well with black pepper and thyme.",
      },
    ],
  },
  {
    key: "stock",
    label: "Stock",
    aliases: ["vegetable stock", "chicken stock", "beef stock", "broth", "bouillon"],
    substitutes: [
      {
        name: "Hot water + white miso paste",
        ratio: "1 cup stock → 1 cup hot water + 1 tsp white miso",
        ratioParts: [{ factor: 1, label: "hot water + miso" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Instant savoury umami body; stir in off a hard boil.",
        ingredientsText: "miso, soybeans",
        allergens: ["soybeans"],
      },
      {
        name: "Water + soy sauce",
        ratio: "1 cup stock → 1 cup water + 1 tbsp soy sauce",
        ratioParts: [{ factor: 1, label: "water + soy sauce" }],
        tags: ["vegan", "dairy-free", "nut-free"],
        note: "Darkens pale sauces slightly; hold back extra table salt.",
        ingredientsText: "soy sauce, soybeans, wheat",
        allergens: ["soybeans", "gluten"],
      },
      {
        name: "Hot water + dried herbs + salt",
        ratio: "1 cup stock → 1 cup hot water + ½ tsp dried herbs + pinch salt",
        ratioParts: [{ factor: 1, label: "seasoned water + herbs" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Lighter aroma; simmer a few minutes with aromatics to build flavour.",
      },
    ],
  },
  {
    key: "sugar",
    label: "Sugar",
    aliases: ["white sugar", "caster sugar", "granulated sugar"],
    substitutes: [
      {
        name: "Maple syrup",
        ratio: "1 cup sugar → ¾ cup maple syrup (reduce other liquid slightly)",
        ratioParts: [{ factor: 0.75, label: "maple syrup" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Adds caramel-woody warmth and extra moisture to batters.",
      },
      {
        name: "Honey",
        ratio: "1 cup sugar → ¾ cup honey (lower oven temp by 15 °C)",
        ratioParts: [{ factor: 0.75, label: "honey" }],
        tags: ["dairy-free", "gluten-free", "nut-free"],
        note: "Sweeter than sugar and browns faster in the oven.",
      },
      {
        name: "Brown sugar",
        ratio: "1 cup sugar → 1 cup light brown sugar",
        ratioParts: [{ factor: 1, label: "brown sugar" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Soft molasses chew and golden colour.",
      },
    ],
  },
  {
    key: "honey",
    label: "Honey",
    aliases: ["runny honey"],
    substitutes: [
      {
        name: "Maple syrup",
        ratio: "1 cup honey → 1 cup pure maple syrup",
        ratioParts: [{ factor: 1, label: "maple syrup" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Slightly thinner and less floral; easy 1:1 plant-based swap.",
      },
      {
        name: "Agave syrup",
        ratio: "1 cup honey → 1 cup agave nectar",
        ratioParts: [{ factor: 1, label: "agave syrup" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Neutral sweetness with similar pourable thickness.",
      },
      {
        name: "Brown sugar + warm water",
        ratio: "1 tbsp honey → 1 tbsp brown sugar + 1 tsp warm water",
        ratioParts: [{ factor: 1, label: "brown sugar + warm water" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Toasty caramel sweetness for glazes and marinades.",
      },
    ],
  },
  {
    key: "brown sugar",
    label: "Brown sugar",
    aliases: ["light brown sugar", "dark brown sugar", "muscovado"],
    substitutes: [
      {
        name: "White sugar + molasses",
        ratio: "1 cup brown sugar → 1 cup white sugar + 1 tbsp molasses",
        ratioParts: [{ factor: 1, label: "white sugar + molasses" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Replicates exact moisture, chew, and caramel flavour.",
      },
      {
        name: "Coconut sugar",
        ratio: "1 cup brown sugar → 1 cup coconut sugar",
        ratioParts: [{ factor: 1, label: "coconut sugar" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Dryer texture with toasted butterscotch notes.",
      },
      {
        name: "Maple syrup",
        ratio: "1 cup brown sugar → ¾ cup maple syrup",
        ratioParts: [{ factor: 0.75, label: "maple syrup" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Adds extra moisture; cookies spread slightly more.",
      },
    ],
  },
  {
    key: "flour",
    label: "Flour",
    aliases: ["all-purpose flour", "plain flour", "wheat flour"],
    substitutes: [
      {
        name: "Oat flour",
        ratio: "1 cup flour → 1⅓ cups finely ground oat flour",
        ratioParts: [{ factor: 1.33, label: "oat flour" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Tender, slightly nutty crumb; lacks gluten stretch so add a binder in yeast doughs.",
      },
      {
        name: "Cornstarch (for thickening)",
        ratio: "1 tbsp flour → ½ tbsp cornstarch mixed with cold water",
        ratioParts: [{ factor: 0.5, label: "cornstarch slurry" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "For sauces and gravies: glossy finish without floury taste.",
      },
      {
        name: "Almond flour",
        ratio: "1 cup flour → 1 cup almond flour",
        ratioParts: [{ factor: 1, label: "almond flour" }],
        tags: ["vegan", "dairy-free", "gluten-free"],
        note: "Rich, moist crumb; denser rise in cakes and pancakes.",
        ingredientsText: "almond flour, almonds",
        allergens: ["nuts"],
      },
    ],
  },
  {
    key: "cornstarch",
    label: "Cornstarch",
    aliases: ["cornflour", "corn starch"],
    substitutes: [
      {
        name: "All-purpose flour",
        ratio: "1 tbsp cornstarch → 2 tbsp all-purpose flour",
        ratioParts: [{ factor: 2, label: "flour" }],
        tags: ["vegan", "dairy-free", "nut-free"],
        note: "Creates an opaque, velvety sauce; simmer 2–3 min longer to cook out raw flour.",
        ingredientsText: "wheat flour, gluten",
        allergens: ["gluten"],
      },
      {
        name: "Potato starch",
        ratio: "1 tbsp cornstarch → 1 tbsp potato starch",
        ratioParts: [{ factor: 1, label: "potato starch" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Clear, glossy finish; stir in at the end and avoid boiling long.",
      },
      {
        name: "Arrowroot powder",
        ratio: "1 tbsp cornstarch → 1 tbsp arrowroot powder",
        ratioParts: [{ factor: 1, label: "arrowroot powder" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Neutral taste and silky shine; best for fruit sauces and glazes.",
      },
    ],
  },
  {
    key: "breadcrumbs",
    label: "Breadcrumbs",
    aliases: ["panko", "panko breadcrumbs"],
    substitutes: [
      {
        name: "Crushed rolled oats",
        ratio: "1 cup breadcrumbs → 1 cup pulsed rolled oats",
        ratioParts: [{ factor: 1, label: "crushed rolled oats" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Holds meatballs and patties together well; slightly softer crust when pan-fried.",
      },
      {
        name: "Crushed crackers",
        ratio: "1 cup breadcrumbs → 1 cup finely crushed crackers",
        ratioParts: [{ factor: 1, label: "crushed crackers" }],
        tags: ["vegan", "dairy-free", "nut-free"],
        note: "Extra crisp, buttery crunch for toppings; reduce added salt.",
        ingredientsText: "wheat crackers, gluten",
        allergens: ["gluten"],
      },
      {
        name: "Ground almonds",
        ratio: "1 cup breadcrumbs → 1 cup ground almonds",
        ratioParts: [{ factor: 1, label: "ground almonds" }],
        tags: ["vegan", "dairy-free", "gluten-free"],
        note: "Toasty, golden crust for cutlets and bakes; browns quickly.",
        ingredientsText: "almonds",
        allergens: ["nuts"],
      },
    ],
  },
  {
    key: "baking powder",
    label: "Baking powder",
    aliases: [],
    substitutes: [
      {
        name: "Baking soda + cream of tartar",
        ratio: "1 tsp baking powder → ¼ tsp baking soda + ½ tsp cream of tartar",
        ratioParts: [{ factor: 0.75, label: "baking soda + cream of tartar" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Exact chemical match with identical lift and neutral flavour.",
      },
      {
        name: "Baking soda + lemon juice",
        ratio: "1 tsp baking powder → ¼ tsp baking soda + ½ tsp lemon juice",
        ratioParts: [{ factor: 0.75, label: "baking soda + lemon juice" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Reacts immediately on mixing — bake straight away for full rise.",
      },
      {
        name: "Plain yoghurt + baking soda",
        ratio: "1 tsp baking powder → ¼ tsp baking soda + ½ cup yoghurt (reduce liquid)",
        ratioParts: [{ factor: 0.25, label: "baking soda + yoghurt" }],
        tags: ["gluten-free", "nut-free"],
        note: "Tender crumb and soft lift for pancakes and muffins.",
        ingredientsText: "yoghurt, milk",
        allergens: ["milk"],
      },
    ],
  },
  {
    key: "baking soda",
    label: "Baking soda",
    aliases: ["bicarbonate of soda", "bicarb"],
    substitutes: [
      {
        name: "Baking powder",
        ratio: "1 tsp baking soda → 3 tsp baking powder (reduce salt slightly)",
        ratioParts: [{ factor: 3, label: "baking powder" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Slightly less browning and gentler tang; check rise halfway through.",
      },
      {
        name: "Potassium bicarbonate",
        ratio: "1 tsp baking soda → 1 tsp potassium bicarbonate",
        ratioParts: [{ factor: 1, label: "potassium bicarbonate" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Sodium-free 1:1 leavening with identical texture.",
      },
      {
        name: "Self-raising flour",
        ratio: "1 tsp baking soda → swap plain flour for self-raising flour",
        ratioParts: [{ factor: 1, label: "self-raising flour" }],
        tags: ["vegan", "dairy-free", "nut-free"],
        note: "Convenient when recipe already has plain flour; skip extra salt.",
        ingredientsText: "wheat flour, gluten",
        allergens: ["gluten"],
      },
    ],
  },
  {
    key: "olive oil",
    label: "Olive oil",
    aliases: ["extra virgin olive oil", "extra-virgin olive oil"],
    substitutes: [
      {
        name: "Sunflower or vegetable oil",
        ratio: "1 tbsp olive oil → 1 tbsp sunflower or vegetable oil",
        ratioParts: [{ factor: 1, label: "sunflower oil" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Neutral taste and higher smoke point; loses the peppery olive note.",
      },
      {
        name: "Avocado oil",
        ratio: "1 tbsp olive oil → 1 tbsp avocado oil",
        ratioParts: [{ factor: 1, label: "avocado oil" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Smooth, clean body great for high-heat searing and dressings.",
      },
      {
        name: "Melted butter",
        ratio: "1 tbsp olive oil → 1 tbsp melted butter",
        ratioParts: [{ factor: 1, label: "melted butter" }],
        tags: ["gluten-free", "nut-free"],
        note: "Richer dairy flavour; keep pan at medium heat so milk solids do not scorch.",
        ingredientsText: "butter, milk",
        allergens: ["milk"],
      },
    ],
  },
  {
    key: "vegetable oil",
    label: "Vegetable oil",
    aliases: ["sunflower oil", "canola oil", "rapeseed oil", "neutral oil"],
    substitutes: [
      {
        name: "Mild olive oil",
        ratio: "1 tbsp vegetable oil → 1 tbsp mild olive oil",
        ratioParts: [{ factor: 1, label: "olive oil" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Fruity richness in savoury dishes; light olive oil stays subtle in bakes.",
      },
      {
        name: "Melted butter",
        ratio: "1 tbsp vegetable oil → 1 tbsp melted butter",
        ratioParts: [{ factor: 1, label: "melted butter" }],
        tags: ["gluten-free", "nut-free"],
        note: "Adds rich butter flavour; watch heat when sautéing.",
        ingredientsText: "butter, milk",
        allergens: ["milk"],
      },
      {
        name: "Unsweetened applesauce",
        ratio: "1 cup vegetable oil → 1 cup unsweetened applesauce (for baking)",
        ratioParts: [{ factor: 1, label: "applesauce" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Keeps muffins moist with less fat; makes crumb softer and less crisp.",
      },
    ],
  },
  {
    key: "soy sauce",
    label: "Soy sauce",
    aliases: ["light soy sauce", "dark soy sauce"],
    substitutes: [
      {
        name: "Tamari",
        ratio: "1 tbsp soy sauce → 1 tbsp gluten-free tamari",
        ratioParts: [{ factor: 1, label: "tamari" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Richer, rounder umami without wheat.",
        ingredientsText: "tamari, soybeans",
        allergens: ["soybeans"],
      },
      {
        name: "Coconut aminos",
        ratio: "1 tbsp soy sauce → 1 tbsp coconut aminos",
        ratioParts: [{ factor: 1, label: "coconut aminos" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Soy-free and slightly sweeter; add a pinch of salt to match savouriness.",
      },
      {
        name: "Salt + balsamic vinegar",
        ratio: "1 tbsp soy sauce → ½ tsp salt + ½ tbsp balsamic + ½ tbsp water",
        ratioParts: [{ factor: 1, label: "balsamic + salted water" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Provides colour, salt, and savoury tang when soy is unavailable.",
      },
    ],
  },
  {
    key: "tomato paste",
    label: "Tomato paste",
    aliases: ["tomato puree", "tomato purée"],
    substitutes: [
      {
        name: "Tomato passata",
        ratio: "1 tbsp tomato paste → 3 tbsp passata (simmer longer to reduce)",
        ratioParts: [{ factor: 3, label: "passata" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Fresher tomato brightness; needs 3–5 extra minutes of simmering to thicken.",
      },
      {
        name: "Crushed canned tomatoes",
        ratio: "1 tbsp tomato paste → 3 tbsp crushed tomatoes, reduced",
        ratioParts: [{ factor: 3, label: "crushed tomatoes" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "More texture and moisture; simmer until thickened.",
      },
      {
        name: "Ketchup",
        ratio: "1 tbsp tomato paste → 1 tbsp ketchup",
        ratioParts: [{ factor: 1, label: "ketchup" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Sweeter and tangier; skip any extra sugar in the recipe.",
      },
    ],
  },
  {
    key: "canned tomatoes",
    label: "Canned tomatoes",
    aliases: ["chopped tomatoes", "tinned tomatoes", "crushed tomatoes", "diced tomatoes"],
    substitutes: [
      {
        name: "Tomato passata",
        ratio: "400 g canned tomatoes → 400 ml tomato passata",
        ratioParts: [{ factor: 1, label: "tomato passata" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Smoother, silkier sauce without tomato chunks.",
      },
      {
        name: "Fresh ripe tomatoes + tomato paste",
        ratio: "400 g canned tomatoes → 450 g chopped fresh tomatoes + 1 tbsp paste",
        ratioParts: [{ factor: 1.1, label: "chopped fresh tomatoes" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Brighter, garden-fresh flavour; simmer 5 min longer to break down skins.",
      },
      {
        name: "Tomato paste + water",
        ratio: "400 g canned tomatoes → 3 tbsp tomato paste + 300 ml water",
        ratioParts: [{ factor: 0.75, label: "diluted tomato paste" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Smooth, concentrated tomato base without pulp.",
      },
    ],
  },
  {
    key: "fresh herbs",
    label: "Fresh herbs",
    aliases: ["herbs", "chopped herbs", "mixed fresh herbs"],
    substitutes: [
      {
        name: "Dried herbs",
        ratio: "1 tbsp fresh herbs → 1 tsp dried herbs",
        ratioParts: [{ factor: 0.33, label: "dried herbs" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "More concentrated and earthy; add early while cooking rather than at the end.",
      },
      {
        name: "Frozen chopped herbs",
        ratio: "1 tbsp fresh herbs → 1 tbsp frozen chopped herbs",
        ratioParts: [{ factor: 1, label: "frozen herbs" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Keeps bright aroma, though leaves soften when thawed.",
      },
    ],
  },
  {
    key: "basil",
    label: "Basil",
    aliases: ["fresh basil", "basil leaves"],
    substitutes: [
      {
        name: "Dried basil",
        ratio: "1 tbsp fresh basil → 1 tsp dried basil (simmer with sauce)",
        ratioParts: [{ factor: 0.33, label: "dried basil" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Warmer, minty-earthy note instead of bright peppery freshness.",
      },
      {
        name: "Fresh oregano",
        ratio: "20 g fresh basil → 15 g fresh oregano",
        ratioParts: [{ factor: 0.75, label: "fresh oregano" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Bolder Mediterranean savouriness in tomato dishes.",
      },
      {
        name: "Fresh parsley + mint",
        ratio: "20 g fresh basil → 20 g fresh parsley + a few mint leaves",
        ratioParts: [{ factor: 1, label: "fresh parsley + mint" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Brings fresh green colour and subtle sweetness at serving.",
      },
    ],
  },
  {
    key: "parsley",
    label: "Parsley",
    aliases: ["fresh parsley", "flat-leaf parsley"],
    substitutes: [
      {
        name: "Dried parsley",
        ratio: "1 tbsp fresh parsley → 1 tsp dried parsley",
        ratioParts: [{ factor: 0.33, label: "dried parsley" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Milder grassy note; lacks the crisp fresh crunch.",
      },
      {
        name: "Fresh coriander",
        ratio: "1 tbsp fresh parsley → 1 tbsp fresh coriander",
        ratioParts: [{ factor: 1, label: "fresh coriander" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Brighter citrus-herby lift; distinct coriander flavour.",
      },
      {
        name: "Snipped chives",
        ratio: "1 tbsp fresh parsley → 1 tbsp snipped chives",
        ratioParts: [{ factor: 1, label: "chives" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Adds gentle onion freshness as a garnish.",
      },
    ],
  },
  {
    key: "rice",
    label: "Rice",
    aliases: ["white rice", "basmati rice", "jasmine rice", "brown rice"],
    substitutes: [
      {
        name: "Quinoa",
        ratio: "1 cup rice → 1 cup quinoa (simmer 15 min)",
        ratioParts: [{ factor: 1, label: "quinoa" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Light, fluffy grains with a gentle nutty pop and extra protein.",
      },
      {
        name: "Couscous",
        ratio: "1 cup rice → 1 cup couscous (steep 5 min off heat)",
        ratioParts: [{ factor: 1, label: "couscous" }],
        tags: ["vegan", "dairy-free", "nut-free"],
        note: "Cooks in 5 minutes; finer semolina texture.",
        ingredientsText: "couscous, wheat, gluten",
        allergens: ["gluten"],
      },
      {
        name: "Orzo pasta",
        ratio: "1 cup rice → 1 cup orzo",
        ratioParts: [{ factor: 1, label: "orzo" }],
        tags: ["vegan", "dairy-free", "nut-free"],
        note: "Plump, silky chew similar to risotto rice.",
        ingredientsText: "orzo, wheat, gluten",
        allergens: ["gluten"],
      },
    ],
  },
  {
    key: "pasta",
    label: "Pasta",
    aliases: ["penne pasta", "penne", "spaghetti", "fusilli", "macaroni", "rigatoni"],
    substitutes: [
      {
        name: "Gluten-free corn or rice pasta",
        ratio: "100 g pasta → 100 g gluten-free pasta",
        ratioParts: [{ factor: 1, label: "gluten-free pasta" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Check 2 min earlier so it stays al dente and does not turn soft.",
      },
      {
        name: "Red lentil pasta",
        ratio: "100 g pasta → 100 g red lentil pasta",
        ratioParts: [{ factor: 1, label: "red lentil pasta" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Slightly firmer bite and subtle earthy lentil flavour.",
      },
      {
        name: "Zucchini ribbons",
        ratio: "100 g pasta → 150 g spiralized zucchini (sauté 2 min)",
        ratioParts: [{ factor: 1.5, label: "zucchini ribbons" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Light and fresh; skip boiling and toss straight in the warm sauce.",
      },
    ],
  },
  {
    key: "chickpeas",
    label: "Chickpeas",
    aliases: ["canned chickpeas", "garbanzo beans"],
    substitutes: [
      {
        name: "Cannellini beans",
        ratio: "400 g chickpeas → 400 g drained cannellini beans",
        ratioParts: [{ factor: 1, label: "cannellini beans" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Creamier interior and softer skin; stir gently at the end.",
      },
      {
        name: "Cooked green lentils",
        ratio: "400 g chickpeas → 350 g cooked green lentils",
        ratioParts: [{ factor: 0.9, label: "cooked green lentils" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Earthy flavour and smaller bite; thickens tomato sauces slightly.",
      },
      {
        name: "Butter beans",
        ratio: "400 g chickpeas → 400 g drained butter beans",
        ratioParts: [{ factor: 1, label: "butter beans" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Large, velvety beans that soak up sauces well.",
      },
    ],
  },
  {
    key: "lentils",
    label: "Lentils",
    aliases: ["brown lentils", "cooked brown lentils", "green lentils", "red lentils"],
    substitutes: [
      {
        name: "Canned chickpeas",
        ratio: "200 g cooked lentils → 240 g drained chickpeas",
        ratioParts: [{ factor: 1.2, label: "chickpeas" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Firmer bite and slightly nuttier taste.",
      },
      {
        name: "Black beans",
        ratio: "200 g cooked lentils → 240 g drained black beans",
        ratioParts: [{ factor: 1.2, label: "black beans" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Heartier texture and darker colour in stews and tacos.",
      },
      {
        name: "Yellow split peas",
        ratio: "100 g dry lentils → 100 g split peas (+10 min simmer)",
        ratioParts: [{ factor: 1, label: "split peas" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Breaks down into a thicker, comforting dahl or soup.",
      },
    ],
  },
  {
    key: "coconut milk",
    label: "Coconut milk",
    aliases: ["canned coconut milk", "coconut cream"],
    substitutes: [
      {
        name: "Oat drink + olive oil",
        ratio: "200 ml coconut milk → 160 ml oat drink + 1 tbsp olive oil",
        ratioParts: [
          { factor: 0.8, label: "oat drink" },
          { factor: 0.2, label: "olive oil" },
        ],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Creamy and mild without coconut flavour; simmer gently.",
        matchTerms: ["oat drink", "oat milk", "alpro"],
      },
      {
        name: "Soy cooking cream",
        ratio: "200 ml coconut milk → 200 ml soy cooking cream",
        ratioParts: [{ factor: 1, label: "soy cooking cream" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Neutral taste and rich sauce viscosity.",
        ingredientsText: "soy cream, soybeans",
        allergens: ["soybeans"],
      },
      {
        name: "Heavy cream",
        ratio: "200 ml coconut milk → 200 ml heavy cream",
        ratioParts: [{ factor: 1, label: "heavy cream" }],
        tags: ["gluten-free", "nut-free"],
        note: "Rich dairy creaminess; skip for vegan or dairy-free diets.",
        ingredientsText: "heavy cream, milk",
        allergens: ["milk"],
      },
    ],
  },
  {
    key: "chicken",
    label: "Chicken",
    aliases: ["chicken breast", "chicken thighs", "diced chicken"],
    substitutes: [
      {
        name: "Pressed firm tofu",
        ratio: "300 g chicken → 300 g pressed firm tofu, cubed & seared",
        ratioParts: [{ factor: 1, label: "cubed firm tofu" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Soaks up marinades nicely; sear crisp first for bite.",
        ingredientsText: "tofu, soybeans",
        allergens: ["soybeans"],
      },
      {
        name: "Drained chickpeas",
        ratio: "300 g chicken → 400 g drained chickpeas",
        ratioParts: [{ factor: 1.33, label: "chickpeas" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Hearty plant protein; needs less simmering time (5–8 min).",
      },
      {
        name: "Torn oyster mushrooms",
        ratio: "300 g chicken → 300 g torn oyster mushrooms, browned",
        ratioParts: [{ factor: 1, label: "oyster mushrooms" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Surprisingly meaty pull and savoury browning.",
      },
    ],
  },
  {
    key: "beef",
    label: "Beef",
    aliases: ["stewing beef", "beef strips", "steak"],
    substitutes: [
      {
        name: "Lentils + mushrooms",
        ratio: "300 g beef → 200 g cooked lentils + 150 g chopped mushrooms",
        ratioParts: [
          { factor: 0.67, label: "cooked lentils" },
          { factor: 0.5, label: "chopped mushrooms" },
        ],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Deep umami and hearty chew; cooks in half the braise time.",
      },
      {
        name: "Marinated firm tofu",
        ratio: "300 g beef → 300 g seared firm tofu",
        ratioParts: [{ factor: 1, label: "seared firm tofu" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Softer bite; add a splash of soy or smoked paprika for depth.",
        ingredientsText: "tofu, soybeans",
        allergens: ["soybeans"],
      },
      {
        name: "Boneless chicken thighs",
        ratio: "300 g beef → 300 g diced chicken thighs",
        ratioParts: [{ factor: 1, label: "chicken thighs" }],
        tags: ["dairy-free", "gluten-free", "nut-free"],
        note: "Lighter flavour and faster cooking time.",
      },
    ],
  },
  {
    key: "mince",
    label: "Mince",
    aliases: ["beef mince", "ground beef", "ground meat", "minced beef", "minced meat"],
    substitutes: [
      {
        name: "Cooked brown lentils",
        ratio: "300 g mince → 300 g cooked brown lentils + 1 tbsp soy sauce",
        ratioParts: [{ factor: 1, label: "cooked brown lentils" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Almost identical crumbly texture in Bolognese and tacos.",
      },
      {
        name: "Crumbled firm tofu",
        ratio: "300 g mince → 300 g crumbled firm tofu, browned",
        ratioParts: [{ factor: 1, label: "crumbled firm tofu" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Takes on spices cleanly; brown in oil first until edges crisp.",
        ingredientsText: "tofu, soybeans",
        allergens: ["soybeans"],
      },
      {
        name: "Finely chopped mushrooms",
        ratio: "300 g mince → 350 g finely chopped mushrooms, sautéed dry",
        ratioParts: [{ factor: 1.15, label: "finely chopped mushrooms" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Rich savoury depth; cook off mushroom moisture before adding sauce.",
      },
    ],
  },
  {
    key: "tofu",
    label: "Tofu",
    aliases: ["firm tofu", "silken tofu", "extra firm tofu"],
    substitutes: [
      {
        name: "Drained chickpeas",
        ratio: "250 g tofu → 300 g drained chickpeas",
        ratioParts: [{ factor: 1.2, label: "chickpeas" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Soy-free protein with a firmer, nuttier pop in curries and bowls.",
      },
      {
        name: "Tempeh",
        ratio: "250 g tofu → 250 g sliced tempeh",
        ratioParts: [{ factor: 1, label: "sliced tempeh" }],
        tags: ["vegan", "dairy-free", "gluten-free", "nut-free"],
        note: "Nuttier, fermented flavour and firmer chew.",
        ingredientsText: "tempeh, soybeans",
        allergens: ["soybeans"],
      },
      {
        name: "Paneer or halloumi",
        ratio: "250 g tofu → 250 g cubed paneer or halloumi",
        ratioParts: [{ factor: 1, label: "paneer" }],
        tags: ["gluten-free", "nut-free"],
        note: "Rich, chewy dairy cheese that browns nicely without crumbling.",
        ingredientsText: "paneer, milk, cheese",
        allergens: ["milk"],
      },
    ],
  },
];

const ALL_LOOKUP_TERMS: Array<{ term: string; entry: SubstituteTableEntry }> = (() => {
  const rows: Array<{ term: string; entry: SubstituteTableEntry }> = [];
  for (const entry of SUBSTITUTES_TABLE) {
    rows.push({ term: normalizeForMatch(entry.key), entry });
    for (const alias of entry.aliases) {
      rows.push({ term: normalizeForMatch(alias), entry });
    }
  }
  return rows.sort((a, b) => b.term.length - a.term.length);
})();

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Looks up bundled instant substitutes for an ingredient (0 model calls). */
export function lookupSubstitutes(
  ingredientName: string,
): { entry: SubstituteTableEntry; substitutes: SubstituteSpec[] } | null {
  const norm = normalizeForMatch(ingredientName).trim();
  if (!norm) return null;

  let matched: SubstituteTableEntry | null = null;
  for (const row of ALL_LOOKUP_TERMS) {
    if (norm === row.term) {
      matched = row.entry;
      break;
    }
  }
  if (!matched) {
    for (const row of ALL_LOOKUP_TERMS) {
      const re = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(row.term)}(?:$|[^a-z0-9])`, "i");
      if (re.test(norm)) {
        matched = row.entry;
        break;
      }
    }
  }
  if (!matched) return null;

  const filtered = matched.substitutes.filter(
    (s) => normalizeForMatch(s.name) !== norm,
  );
  return {
    entry: matched,
    substitutes: filtered.length > 0 ? filtered : matched.substitutes,
  };
}

function conflictReasonForPerson(
  person: HouseholdPerson,
  match: ReturnType<typeof matchProductAgainstPerson>,
): string {
  const labels = match.matchedLabels.map((l) => l.toLowerCase());
  if (labels.includes("tree nuts")) return "contains nuts";
  if (labels.includes("peanuts")) return "contains peanuts";
  if (labels.includes("milk")) return "contains milk";
  if (labels.includes("eggs")) return "contains eggs";
  if (labels.includes("gluten cereals") || labels.includes("gluten-free")) return "contains gluten";
  if (labels.includes("soybeans")) return "contains soy";
  if (match.ingredientMatches.length > 0) {
    const clean = match.ingredientMatches[0].replace(/\s*\(OFF analysis\)/gi, "").trim().toLowerCase();
    return `contains ${clean}`;
  }
  if (match.allergenMatches.length > 0) {
    return `contains ${match.allergenMatches[0].toLowerCase()}`;
  }
  return `conflicts with ${person.diets[0] ?? "profile"}`;
}

/** Checks a substitute option against the people eating this dish using the household profile matcher. */
export function checkSubstituteHousehold(
  sub: Pick<SubstituteSpec, "name" | "tags" | "ingredientsText" | "allergens">,
  eaters: HouseholdPerson[],
): { conflicts: string[]; isSafe: boolean } {
  const tagsLower = sub.tags.map((t) => t.toLowerCase());
  const isVegan = tagsLower.includes("vegan");
  const isDairyFree = isVegan || tagsLower.includes("dairy-free");
  const isGlutenFree = tagsLower.includes("gluten-free");
  let extraText = [sub.name, sub.ingredientsText ?? ""].filter(Boolean).join(", ");
  // Avoid false-positive "cream"/"milk"/"butter" matches on explicitly vegan/dairy-free substitutes (e.g. "Cashew cream")
  if (isDairyFree) {
    extraText = extraText.replace(/\b(cream|milk|butter|buttermilk|cheese|yoghurt|yogurt)\b/gi, "");
  }
  const derivedAllergens = [...(sub.allergens ?? [])];
  const norm = normalizeForMatch([sub.name, sub.ingredientsText ?? ""].join(", "));
  if (!derivedAllergens.includes("nuts") && /\b(almond|almonds|cashew|cashews|hazelnut|hazelnuts|walnut|pecan|pistachio)\b/.test(norm)) {
    derivedAllergens.push("nuts");
  }
  if (!derivedAllergens.includes("milk") && !isDairyFree && /\b(milk|butter|cream|cheese|yoghurt|yogurt|buttermilk|paneer|halloumi|ghee)\b/.test(norm)) {
    derivedAllergens.push("milk");
  }

  const product: MatchableProduct = {
    allergens: derivedAllergens,
    traces: [],
    ingredientsText: extraText,
    additives: [],
    palmOil: "unknown",
    vegan: isVegan ? "yes" : "unknown",
  };

  const conflicts: string[] = [];
  for (const person of eaters) {
    // Respect explicit diet tags when matching vegan/gluten-free plant alternatives
    const effectivePerson: HouseholdPerson = {
      ...person,
      diets: person.diets.filter((d) => {
        if (d === "vegan" && isVegan) return false;
        if (d === "vegetarian" && isVegan) return false;
        if (d === "lactose_free" && isDairyFree) return false;
        if (d === "gluten_free" && isGlutenFree) return false;
        return true;
      }),
    };
    const res = matchProductAgainstPerson(product, effectivePerson);
    if (res.status === "red") {
      const reason = conflictReasonForPerson(person, res);
      conflicts.push(`Not for ${personDisplayName(person)} · ${reason}`);
    }
  }
  return { conflicts, isSafe: conflicts.length === 0 };
}

/** Checks if recent scans or the shopping list already cover a substitute option. */
export function checkSubstituteInKitchen(
  sub: Pick<SubstituteSpec, "name" | "matchTerms">,
  history: HistoryEntry[],
  shoppingList: ShoppingListItem[],
): boolean {
  const parts = sub.name
    .split(/\s*(?:\+|,|&|\band\b|\bor\b)\s*/i)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2);
  const candidates = [...new Set([...(sub.matchTerms ?? []), sub.name, ...parts])];
  return candidates.some((cand) => isIngredientHaveIt(cand, undefined, history, shoppingList));
}

/** Enriches and orders substitutes: "you have this" + safe first, unsafe flagged at the bottom. */
export function prepareSubstituteOptions(
  rawOptions: SubstituteSpec[],
  opts: {
    eaters: HouseholdPerson[];
    history: HistoryEntry[];
    shoppingList: ShoppingListItem[];
  },
): EnrichedSubstitute[] {
  const enriched: EnrichedSubstitute[] = rawOptions.map((opt) => {
    const hh = checkSubstituteHousehold(opt, opts.eaters);
    const haveIt = checkSubstituteInKitchen(opt, opts.history, opts.shoppingList);
    return {
      ...opt,
      haveIt,
      conflicts: hh.conflicts,
      isSafe: hh.isSafe,
    };
  });

  return enriched.sort((a, b) => {
    if (a.isSafe !== b.isSafe) return a.isSafe ? -1 : 1;
    if (a.haveIt !== b.haveIt) return a.haveIt ? -1 : 1;
    return 0;
  });
}

function roundQuantityClean(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "";
  if (n >= 10) return String(Math.round(n));
  const r = Math.round(n * 100) / 100;
  return Number.isInteger(r) ? String(r) : String(r);
}

function formatReplacedWithQty(
  numRaw: string,
  unitRaw: string,
  substituteName: string,
  ratioParts?: RatioPart[],
): string {
  const num = Number(numRaw.replace(",", "."));
  const unit = unitRaw.trim();
  if (!Number.isFinite(num) || num <= 0 || !ratioParts || ratioParts.length === 0) {
    return `${numRaw}${unit ? ` ${unit}` : ""} ${substituteName}`.trim();
  }
  if (ratioParts.length === 1 && ratioParts[0].factor === 1) {
    return `${roundQuantityClean(num)}${unit ? ` ${unit}` : ""} ${ratioParts[0].label}`.trim();
  }
  return ratioParts
    .map((part) => {
      const scaled = roundQuantityClean(num * part.factor);
      return `${scaled}${unit ? ` ${unit}` : ""} ${part.label}`.trim();
    })
    .join(" + ");
}

/**
 * Deterministic text replacement of ingredient + quantity in remaining steps (0 model calls).
 */
export function applyDeterministicStepSwap(
  steps: CookStepItem[],
  opts: {
    fromStepIndex: number;
    ingredientName: string;
    substituteName: string;
    ratioParts?: RatioPart[];
    aliases?: string[];
  },
): {
  steps: CookStepItem[];
  changedIndices: number[];
  updatedStepNumbers: number[];
} {
  const startIdx = Math.max(0, opts.fromStepIndex);
  const terms = [opts.ingredientName, ...(opts.aliases ?? [])]
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .sort((a, b) => b.length - a.length);

  if (terms.length === 0) {
    return { steps, changedIndices: [], updatedStepNumbers: [] };
  }

  const termPattern = terms.map(escapeRegex).join("|");
  const qtyIngRegex = new RegExp(
    `(\\b\\d+(?:[.,/]\\d+)?)\\s*(kg|g|mg|ml|l|tbsp|tsp|cups?|cloves?|cans?|slices?|pieces?)?\\s+(?:the\\s+)?(?:${termPattern})\\b`,
    "gi",
  );
  const bareIngRegex = new RegExp(`\\b(?:${termPattern})\\b`, "gi");

  const changedIndices: number[] = [];
  const nextSteps = steps.map((step, idx) => {
    if (idx < startIdx) return step;
    let nextInstruction = step.instruction.replace(
      qtyIngRegex,
      (_full, num: string, unit: string | undefined) =>
        formatReplacedWithQty(num, unit ?? "", opts.substituteName, opts.ratioParts),
    );
    if (nextInstruction === step.instruction) {
      nextInstruction = step.instruction.replace(bareIngRegex, opts.substituteName);
    } else {
      // Also replace any remaining bare mentions in the same step if they don't belong to the substitute name
      const subLower = opts.substituteName.toLowerCase();
      nextInstruction = nextInstruction.replace(bareIngRegex, (m) =>
        subLower.includes(m.toLowerCase()) ? m : opts.substituteName,
      );
    }

    if (nextInstruction !== step.instruction) {
      changedIndices.push(idx);
      return { ...step, instruction: nextInstruction };
    }
    return step;
  });

  return {
    steps: nextSteps,
    changedIndices,
    updatedStepNumbers: changedIndices.map((i) => i + 1),
  };
}

/** Applies an OpenUI edit-mode patch to the current CookSteps program using mergeStatements(). */
export function applyEditModePatch(
  currentProgram: string,
  currentSteps: CookStepItem[],
  patchProgram: string,
): {
  program: string;
  steps: CookStepItem[];
  changedIndices: number[];
  updatedStepNumbers: number[];
} {
  const merged = mergeStatements(currentProgram, patchProgram);
  const parsed = parseCookStepsFromProgram(merged);
  if (parsed.length === 0) {
    return {
      program: currentProgram,
      steps: currentSteps,
      changedIndices: [],
      updatedStepNumbers: [],
    };
  }
  const changedIndices: number[] = [];
  parsed.forEach((step, idx) => {
    const prev = currentSteps[idx];
    if (
      !prev ||
      prev.instruction !== step.instruction ||
      prev.durationSeconds !== step.durationSeconds ||
      prev.durationLabel !== step.durationLabel ||
      prev.scene !== step.scene
    ) {
      changedIndices.push(idx);
    }
  });
  return {
    program: merged,
    steps: parsed,
    changedIndices,
    updatedStepNumbers: changedIndices.map((i) => i + 1),
  };
}

export function formatStepNumbersList(stepNumbers: number[]): string {
  if (stepNumbers.length === 0) return "";
  if (stepNumbers.length === 1) return `Step ${stepNumbers[0]} updated.`;
  if (stepNumbers.length === 2) return `Steps ${stepNumbers[0]} and ${stepNumbers[1]} updated.`;
  const head = stepNumbers.slice(0, -1).join(", ");
  const last = stepNumbers[stepNumbers.length - 1];
  return `Steps ${head}, and ${last} updated.`;
}

export function formatSwapBannerText(
  fromName: string,
  toName: string,
  updatedStepNumbers: number[],
  withoutModel: boolean,
): string {
  const base = `Swapped ${fromName} → ${toName}.`;
  const stepsPart = formatStepNumbersList(updatedStepNumbers);
  const tail = withoutModel ? "Updated without the model" : "";
  return [base, stepsPart, tail].filter(Boolean).join(" ");
}

export interface StepSegment {
  text: string;
  kind: "text" | "ingredient" | "qty";
  ingredientName?: string;
  quantityText?: string;
}

/**
 * Splits a cooking step instruction into plain text, tappable ingredient pills (with optional leading qty),
 * and non-ingredient quantity/duration highlights.
 */
export function splitStepIngredients(
  instruction: string,
  dishIngredients: MealIngredient[] = [],
): StepSegment[] {
  const candidateNames = new Set<string>();
  for (const ing of dishIngredients) {
    if (ing.name.trim()) candidateNames.add(ing.name.trim());
    if (ing.swappedTo?.trim()) candidateNames.add(ing.swappedTo.trim());
  }
  for (const entry of SUBSTITUTES_TABLE) {
    candidateNames.add(entry.key);
    for (const alias of entry.aliases) {
      candidateNames.add(alias);
    }
  }

  const sortedNames = [...candidateNames]
    .filter((n) => n.length >= 3)
    .sort((a, b) => b.length - a.length);

  if (sortedNames.length === 0) {
    return [{ text: instruction, kind: "text" }];
  }

  const ingPattern = sortedNames.map(escapeRegex).join("|");
  const qtyUnitCore =
    "\\d+(?:[.,/]\\d+)?\\s*(?:kg|g|mg|ml|l|tbsp|tsp|cups?|cloves?|cans?|slices?|pieces?)";
  const combinedRe = new RegExp(
    `(${qtyUnitCore}\\s+(?:the\\s+)?(?:${ingPattern})\\b)|(\\b(?:${ingPattern})\\b)|(\\b\\d+(?:[./]\\d+)?\\s*(?:kg|g|mg|ml|l|tbsp|tsp|cups?|cloves?|cans?|slices?|pieces?|min|mins|minutes?|sec|secs|seconds?|°C|°F)\\b)`,
    "gi",
  );

  const out: StepSegment[] = [];
  let last = 0;

  for (const match of instruction.matchAll(combinedRe)) {
    const idx = match.index ?? 0;
    if (idx > last) {
      out.push({ text: instruction.slice(last, idx), kind: "text" });
    }
    if (match[1] || match[2]) {
      const fullText = match[0];
      const qtyMatch = fullText.match(
        new RegExp(`^(${qtyUnitCore})\\s+(?:the\\s+)?(.+)$`, "i"),
      );
      const rawName = qtyMatch ? qtyMatch[2].trim() : fullText.trim();
      const matchedDishIng = dishIngredients.find((di) => {
        const dn = normalizeForMatch(di.name);
        const rn = normalizeForMatch(rawName);
        return dn === rn || dn.includes(rn) || rn.includes(dn);
      });
      const quantityText =
        qtyMatch?.[1]?.trim() ||
        (matchedDishIng ? formatScaledQuantity(matchedDishIng.quantity, matchedDishIng.unit) : undefined);

      out.push({
        text: fullText,
        kind: "ingredient",
        ingredientName: matchedDishIng?.name ?? rawName,
        quantityText,
      });
    } else {
      out.push({ text: match[0], kind: "qty" });
    }
    last = idx + match[0].length;
  }

  if (last < instruction.length) {
    out.push({ text: instruction.slice(last), kind: "text" });
  }
  return out.length > 0 ? out : [{ text: instruction, kind: "text" }];
}
