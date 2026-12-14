import {
  createLibrary,
  defineComponent,
  reactive,
  useFormName,
  useIsStreaming,
  useTriggerAction,
  type ActionPlan,
} from "@openuidev/react-lang";
import { z } from "zod/v4";
import { COOK_SCENE_IDS } from "../components/cook/scenes/types";
import {
  AdditiveCardView,
  AisleTextView,
  BasketTableView,
  CookStepsView,
  FilterChipsView,
  IngredientListView,
  IngredientTextView,
  MealPlanView,
  NutrientCompareView,
  PeopleMatrixView,
  PricePer100gView,
  ProductListView,
  SubstituteOptionInput,
  SubstitutesView,
  SwapIdeaView,
  VerdictView,
  type BasketRowInput,
  type CompareRowInput,
  type CookStepInput,
  type IngredientItemInput,
  type MealDishInput,
} from "../components/openui/AisleComponents";

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const strs = (v: unknown) => (Array.isArray(v) ? v.map(str) : []);

// ── Domain components ──

export const Verdict = defineComponent({
  name: "Verdict",
  description:
    'Big verdict banner at the top of the screen. status: "contains" (allergen present) | "clear" (none listed) | "may_contain" (traces) | "info" (neutral summary). reasons: 1-4 factual bullet points from the product label. note: short reminder (e.g. "Check the pack; labels change.").',
  props: z.object({
    status: z.enum(["contains", "clear", "may_contain", "info"]),
    title: z.string(),
    reasons: z.array(z.string()),
    note: z.string().optional(),
  }),
  component: ({ props }) => (
    <VerdictView
      status={str(props.status)}
      title={str(props.title)}
      reasons={strs(props.reasons)}
      note={props.note == null ? undefined : str(props.note)}
    />
  ),
});

export const IngredientText = defineComponent({
  name: "IngredientText",
  description:
    "Shows the declared ingredients text with risky or queried words highlighted. highlight is an array of exact substrings to highlight (e.g. [\"HAZELNUTS\", \"MILK\"]).",
  props: z.object({
    text: z.string(),
    highlight: z.array(z.string()),
  }),
  component: ({ props }) => (
    <IngredientTextView text={str(props.text)} highlight={strs(props.highlight)} />
  ),
});

export const CompareRow = defineComponent({
  name: "CompareRow",
  description:
    "One row in NutrientCompare: nutrient name, string values per product (with units), and optional 0-based winner index (omit or -1 on a tie).",
  props: z.object({
    nutrient: z.string(),
    values: z.array(z.string()),
    winner: z.number().optional(),
  }),
  component: () => null,
});

export const NutrientCompare = defineComponent({
  name: "NutrientCompare",
  description:
    "Side-by-side nutrition comparison table (Sugar, Salt, Saturated fat, Fibre, Protein, Nutri-Score) with the winner per row marked. Optional third argument is a reactive $row string (e.g. $row = \"\"): tapping a row sets it and highlights that row's winning product card.",
  props: z.object({
    products: z.array(z.string()),
    rows: z.array(CompareRow.ref),
    selected: reactive(z.string()).optional(),
  }),
  component: ({ props }) => (
    <NutrientCompareView
      selectedProp={props.selected}
      products={strs(props.products)}
      rows={(Array.isArray(props.rows) ? props.rows : []) as Array<{ props?: CompareRowInput } | CompareRowInput>}
    />
  ),
});

export const FilterChips = defineComponent({
  name: "FilterChips",
  description:
    'Interactive filter chips bound to a reactive $selected string (e.g. $selected = ""). Supported option values: "no_palm_oil", "vegan", "nutriscore_ab", "low_sugar". Tapping a chip updates $selected and re-runs the Query with 0 model calls.',
  props: z.object({
    options: z.array(z.string()),
    selected: reactive(z.string()),
  }),
  component: ({ props }) => (
    <FilterChipsView options={strs(props.options)} selectedProp={props.selected} />
  ),
});

export const ProductList = defineComponent({
  name: "ProductList",
  description:
    'Ranked list of similar products bound directly to a Query("similar", ...) result. Pass the Query variable directly (e.g. ProductList(q)). Optional second argument is a reactive $picked string (comma-separated barcodes) bound to the per-row Compare checkboxes; picking two opens a local side-by-side compare.',
  props: z.object({
    query: z.any(),
    picked: reactive(z.string()).optional(),
  }),
  component: ({ props }) => <ProductListView query={props.query} pickedProp={props.picked} />,
});

export const AdditiveCard = defineComponent({
  name: "AdditiveCard",
  description:
    "Explains a food additive (E-number): code (e.g. \"E471\"), common name, technological function, and factual label/dietary notes.",
  props: z.object({
    code: z.string(),
    name: z.string(),
    function: z.string(),
    notes: z.string(),
  }),
  component: ({ props }) => (
    <AdditiveCardView
      code={str(props.code)}
      name={str(props.name)}
      role={str(props["function"])}
      notes={str(props.notes)}
    />
  ),
});

export const PricePer100g = defineComponent({
  name: "PricePer100g",
  description:
    "Interactive unit-price calculator where the user types shelf prices to compute cost per 100 g / 100 ml for one or two products.",
  props: z.object({
    title: z.string(),
    productName: z.string(),
    weightGrams: z.number(),
    packPrice: z.number().optional(),
    compareName: z.string().optional(),
    compareWeightGrams: z.number().optional(),
    comparePrice: z.number().optional(),
  }),
  component: ({ props }) => (
    <PricePer100gView
      title={str(props.title)}
      productName={str(props.productName)}
      weightGrams={typeof props.weightGrams === "number" ? props.weightGrams : 100}
      packPrice={typeof props.packPrice === "number" ? props.packPrice : undefined}
      compareName={props.compareName == null ? undefined : str(props.compareName)}
      compareWeightGrams={typeof props.compareWeightGrams === "number" ? props.compareWeightGrams : undefined}
      comparePrice={typeof props.comparePrice === "number" ? props.comparePrice : undefined}
    />
  ),
});

export const BasketRow = defineComponent({
  name: "BasketRow",
  description:
    'One product row in BasketTable: product name and cells (one string per concern column, e.g. "ok", "contains: HAZELNUTS", "may contain: milk", or "palm oil").',
  props: z.object({
    product: z.string(),
    cells: z.array(z.string()),
  }),
  component: () => null,
});

export const BasketTable = defineComponent({
  name: "BasketTable",
  description:
    'Product-by-concern table for checking an entire basket at once. concerns: list of concern column labels. rows: array of BasketRow statements.',
  props: z.object({
    concerns: z.array(z.string()),
    rows: z.array(BasketRow.ref),
  }),
  component: ({ props }) => (
    <BasketTableView
      concerns={strs(props.concerns)}
      rows={(Array.isArray(props.rows) ? props.rows : []) as Array<{ props?: BasketRowInput } | BasketRowInput>}
    />
  ),
});

export const PeopleMatrix = defineComponent({
  name: "PeopleMatrix",
  description:
    'Compatibility matrix for household members & guests. people: person names (rows). products: product names (columns). cells: row-major flat array (people.length * products.length) of "ok" | "contains" | "may_contain" (optionally "contains: hazelnut").',
  props: z.object({
    people: z.array(z.string()),
    products: z.array(z.string()),
    cells: z.array(z.union([z.string(), z.array(z.string())])),
  }),
  component: ({ props }) => (
    <PeopleMatrixView
      people={strs(props.people)}
      products={strs(props.products)}
      cells={Array.isArray(props.cells) ? props.cells : []}
    />
  ),
});

export const MealDish = defineComponent({
  name: "MealDish",
  description:
    'One dish inside MealPlan: name, time (e.g. "25 min"), servings (number), eaters (per-person array like ["Ada: ok", "Can: ✗ (dairy)"]), and optional factual summary.',
  props: z.object({
    name: z.string(),
    time: z.string(),
    servings: z.number(),
    eaters: z.array(z.string()),
    summary: z.string().optional(),
  }),
  component: () => null,
});

export const MealPlan = defineComponent({
  name: "MealPlan",
  description:
    'Meal planner card with 1–3 dishes, each showing time, servings, per-person ✓/✗ status, and "Suggested recipe, check ingredients against your packs".',
  props: z.object({
    title: z.string(),
    dishes: z.array(MealDish.ref),
    note: z.string().optional(),
  }),
  component: ({ props }) => (
    <MealPlanView
      title={str(props.title)}
      dishes={(Array.isArray(props.dishes) ? props.dishes : []) as Array<{ props?: MealDishInput } | MealDishInput>}
      note={props.note == null ? undefined : str(props.note)}
    />
  ),
});

export const IngredientItem = defineComponent({
  name: "IngredientItem",
  description:
    'One ingredient inside IngredientList: name, numeric quantity (for servings scaling), unit (e.g. "g", "ml", "tbsp", ""), aisle group (e.g. "Produce", "Pantry & Bakery", "Dairy & Plant Milks"), and optional category.',
  props: z.object({
    name: z.string(),
    quantity: z.union([z.number(), z.string()]),
    unit: z.string(),
    aisle: z.string(),
    category: z.string().optional(),
  }),
  component: () => null,
});

export const IngredientList = defineComponent({
  name: "IngredientList",
  description:
    "Scalable ingredient list for a dish, grouped by aisle with automatic 'have it' status and 'Add missing to list' action.",
  props: z.object({
    dish: z.string(),
    servings: z.number(),
    items: z.array(IngredientItem.ref),
  }),
  component: ({ props }) => (
    <IngredientListView
      dish={str(props.dish)}
      servings={typeof props.servings === "number" ? props.servings : 4}
      items={(Array.isArray(props.items) ? props.items : []) as Array<{ props?: IngredientItemInput } | IngredientItemInput>}
    />
  ),
});

export const CookStep = defineComponent({
  name: "CookStep",
  description:
    'One cooking step inside CookSteps: instruction (with inline ingredient quantities like "400 g pasta"), optional durationSeconds (e.g. 600, or null if untimed), optional durationLabel (e.g. "10 min", or null if untimed), and optional scene enum ("boil" | "chop" | "fry" | "stir" | "bake" | "serve" | "simmer" | "grill" | "whisk" | "knead" | "blend" | "drain" | "season" | "pour" | "peel" | "grate" | "crack-egg" | "rest").',
  props: z.object({
    instruction: z.string(),
    durationSeconds: z.number().optional(),
    durationLabel: z.string().optional(),
    scene: z.enum(COOK_SCENE_IDS).optional(),
  }),
  component: () => null,
});

export const CookSteps = defineComponent({
  name: "CookSteps",
  description:
    "Step-by-step cooking screen with inline ingredient quantities, step timers, and full-screen cook mode launcher.",
  props: z.object({
    dish: z.string(),
    servings: z.number().optional(),
    steps: z.array(CookStep.ref),
  }),
  component: ({ props }) => (
    <CookStepsView
      dish={str(props.dish)}
      servings={typeof props.servings === "number" ? props.servings : undefined}
      steps={(Array.isArray(props.steps) ? props.steps : []) as Array<{ props?: CookStepInput } | CookStepInput>}
    />
  ),
});

export const SwapIdea = defineComponent({
  name: "SwapIdea",
  description:
    "Factual swap comparison card between a current scanned product and a lower-sugar/fewer-additives alternative based on label facts.",
  props: z.object({
    currentName: z.string(),
    currentBrand: z.string().optional(),
    currentSugar: z.string().optional(),
    currentNova: z.number().optional(),
    currentNutriscore: z.string().optional(),
    swapName: z.string(),
    swapBrand: z.string().optional(),
    swapSugar: z.string().optional(),
    swapNova: z.number().optional(),
    swapNutriscore: z.string().optional(),
    reason: z.string(),
  }),
  component: ({ props }) => (
    <SwapIdeaView
      currentName={str(props.currentName)}
      currentBrand={props.currentBrand == null ? undefined : str(props.currentBrand)}
      currentSugar={props.currentSugar == null ? undefined : str(props.currentSugar)}
      currentNova={typeof props.currentNova === "number" ? props.currentNova : undefined}
      currentNutriscore={props.currentNutriscore == null ? undefined : str(props.currentNutriscore)}
      swapName={str(props.swapName)}
      swapBrand={props.swapBrand == null ? undefined : str(props.swapBrand)}
      swapSugar={props.swapSugar == null ? undefined : str(props.swapSugar)}
      swapNova={typeof props.swapNova === "number" ? props.swapNova : undefined}
      swapNutriscore={props.swapNutriscore == null ? undefined : str(props.swapNutriscore)}
      reason={str(props.reason)}
    />
  ),
});

export const SubstituteOption = defineComponent({
  name: "SubstituteOption",
  description:
    'One substitute option inside Substitutes: name (e.g. "Oat drink + olive oil"), ratio (e.g. "1 cup cream → ¾ cup oat drink + ¼ cup olive oil"), tags (diet tags like ["vegan", "dairy-free", "gluten-free", "nut-free"]), and note (one honest line on how taste or texture changes).',
  props: z.object({
    name: z.string(),
    ratio: z.string(),
    tags: z.array(z.string()),
    note: z.string(),
  }),
  component: () => null,
});

export const Substitutes = defineComponent({
  name: "Substitutes",
  description:
    'Up to 3 ingredient substitution options when an ingredient is missing while cooking: ingredient name, optional quantity (e.g. "200 ml"), and options array of SubstituteOption statements.',
  props: z.object({
    ingredient: z.string(),
    quantity: z.string().optional(),
    options: z.array(SubstituteOption.ref),
  }),
  component: ({ props }) => (
    <SubstitutesView
      ingredient={str(props.ingredient)}
      quantity={props.quantity == null ? undefined : str(props.quantity)}
      options={(Array.isArray(props.options) ? props.options : []) as Array<{ props?: SubstituteOptionInput } | SubstituteOptionInput>}
    />
  ),
});

// ── Standard primitives (rendered with @openuidev/react-ui) ──

export const Text = defineComponent({
  name: "Text",
  description: 'Short factual text line or explanation. tone: "body" | "muted" | "lead" | "note".',
  props: z.object({
    content: z.string(),
    tone: z.enum(["body", "muted", "lead", "note"]).optional(),
  }),
  component: ({ props }) => <AisleTextView content={str(props.content)} tone={props.tone} />,
});

export const Tag = defineComponent({
  name: "Tag",
  description: 'Compact label chip. variant: "neutral" | "info" | "success" | "warning" | "danger".',
  props: z.object({
    text: z.string(),
    variant: z.enum(["neutral", "info", "success", "warning", "danger"]).optional(),
    size: z.enum(["sm", "md", "lg"]).optional(),
  }),
  component: ({ props }) => {
    const v = props.variant ?? "neutral";
    const cls =
      v === "danger"
        ? "aisle-tag aisle-tag--allergen"
        : v === "warning"
          ? "aisle-tag aisle-tag--trace"
          : "aisle-tag";
    return <span className={cls}>{str(props.text)}</span>;
  },
});

export const Button = defineComponent({
  name: "Button",
  description:
    'Action button. Supports ActionExpression like @Set($var, "val") or @Run(query) or @ToAssistant("question").',
  props: z.object({
    label: z.string(),
    action: z.any().optional(),
    variant: z.enum(["primary", "secondary", "tertiary"]).optional(),
  }),
  component: ({ props }) => {
    const triggerAction = useTriggerAction();
    const formName = useFormName();
    const isStreaming = useIsStreaming();
    const label = str(props.label);
    const cls = props.variant === "primary" ? "aisle-btn-primary" : "aisle-btn-secondary";
    return (
      <button
        type="button"
        className={cls}
        disabled={isStreaming}
        onClick={() => triggerAction(label, formName, props.action as ActionPlan | undefined)}
      >
        {label}
      </button>
    );
  },
});

const gapMap: Record<string, string> = {
  none: "0px",
  xs: "4px",
  s: "8px",
  m: "14px",
  l: "20px",
  xl: "28px",
};

const blockRefs = [
  Verdict.ref,
  IngredientText.ref,
  NutrientCompare.ref,
  BasketTable.ref,
  PeopleMatrix.ref,
  FilterChips.ref,
  ProductList.ref,
  AdditiveCard.ref,
  PricePer100g.ref,
  MealPlan.ref,
  IngredientList.ref,
  CookSteps.ref,
  Substitutes.ref,
  SwapIdea.ref,
  Text.ref,
  Tag.ref,
  Button.ref,
] as const;

export const Card = defineComponent({
  name: "Card",
  description: 'Grouped card container. variant: "card" | "sunk" | "clear". direction: "column" | "row".',
  props: z.object({
    children: z.array(z.any()),
    variant: z.enum(["card", "sunk", "clear"]).optional(),
    direction: z.enum(["column", "row"]).optional(),
    gap: z.enum(["none", "xs", "s", "m", "l", "xl"]).optional(),
  }),
  component: ({ props, renderNode }) => (
    <div
      className="aisle-ruled-group"
      style={{
        display: "flex",
        flexDirection: props.direction ?? "column",
        flexWrap: props.direction === "row" ? "wrap" : "nowrap",
        gap: gapMap[props.gap ?? "m"] ?? gapMap.m,
        width: "100%",
      }}
    >
      {renderNode(props.children)}
    </div>
  ),
});

export const Stack = defineComponent({
  name: "Stack",
  description:
    'Root or flex layout container. direction: "column" | "row" (default "column"). gap: "none"|"xs"|"s"|"m"|"l"|"xl". wrap: boolean.',
  props: z.object({
    children: z.array(z.union([...blockRefs, Card.ref, z.any()])),
    direction: z.enum(["column", "row"]).optional(),
    gap: z.enum(["none", "xs", "s", "m", "l", "xl"]).optional(),
    wrap: z.boolean().optional(),
  }),
  component: ({ props, renderNode }) => (
    <div
      className="aisle-stack"
      style={{
        display: "flex",
        flexDirection: props.direction ?? "column",
        gap: gapMap[props.gap ?? "m"] ?? gapMap.m,
        flexWrap: props.wrap ? "wrap" : undefined,
        width: "100%",
      }}
    >
      {renderNode(props.children)}
    </div>
  ),
});

export const library = createLibrary({
  root: "Stack",
  id: "aisle",
  components: [
    Stack,
    Card,
    Verdict,
    IngredientText,
    NutrientCompare,
    CompareRow,
    BasketTable,
    BasketRow,
    PeopleMatrix,
    FilterChips,
    ProductList,
    AdditiveCard,
    PricePer100g,
    MealPlan,
    MealDish,
    IngredientList,
    IngredientItem,
    CookSteps,
    CookStep,
    Substitutes,
    SubstituteOption,
    SwapIdea,
    Text,
    Tag,
    Button,
  ],
  componentGroups: [
    { name: "Layout", components: ["Stack", "Card", "Text", "Tag", "Button"] },
    {
      name: "Allergens & Verdict",
      components: ["Verdict", "IngredientText", "PeopleMatrix"],
      notes: ['- Always include "Check the pack; labels change." on allergy verdicts.'],
    },
    {
      name: "Comparison & Basket",
      components: ["NutrientCompare", "CompareRow", "BasketTable", "BasketRow", "SwapIdea"],
      notes: [
        "- Put each CompareRow as its own statement before or after NutrientCompare.",
        "- Put each BasketRow as its own statement and list them in BasketTable.",
      ],
    },
    {
      name: "Meal Mode (Plan, Ingredients, Cook)",
      components: ["MealPlan", "MealDish", "IngredientList", "IngredientItem", "CookSteps", "CookStep", "Substitutes", "SubstituteOption"],
      notes: [
        '- Put each MealDish as its own statement and pass them in MealPlan(title, [d1, ...]).',
        '- Put each IngredientItem as its own statement and pass them in IngredientList(dish, servings, [i1, ...]).',
        '- Put each CookStep as its own statement and pass them in CookSteps(dish, servings, [s1, ...]).',
        '- Put each SubstituteOption as its own statement and pass up to 3 in Substitutes(ingredient, quantity, [o1, ...]).',
        '- Always include "Suggested recipe, check ingredients against your packs" on MealPlan.',
      ],
    },
    {
      name: "Live Alternatives (0 model calls on filter)",
      components: ["FilterChips", "ProductList"],
      notes: [
        '- Declare `$selected = ""`, pass `$selected` to both `FilterChips(..., $selected)` and `Query("similar", {..., filters: $selected}, {products: []})`.',
      ],
    },
    {
      name: "Additives & Price",
      components: ["AdditiveCard", "PricePer100g"],
    },
  ],
});
