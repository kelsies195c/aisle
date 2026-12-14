import { useMemo, useState } from "react";
import { ArrowLeft, ArrowLeftRight, Check, Copy, Share2, ShoppingBag, Trash2 } from "lucide-react";
import { formatSingleVerdictLine, matchProductAgainstProfile, type HouseholdProfile } from "../lib/profile";
import {
  exportShoppingListText,
  groupShoppingListByAisle,
  type ShoppingListItem,
} from "../lib/shopping-list";
import { NutriScoreSvg } from "./NutriNovaBadges";
import { ProductThumb } from "./ProductThumb";

export function ShoppingListScreen({
  items,
  profile,
  onToggle,
  onRemove,
  onClearChecked,
  onOpenItem,
  onSwapItem,
  onBack,
}: {
  items: ShoppingListItem[];
  profile: HouseholdProfile;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onClearChecked: () => void;
  onOpenItem: (item: ShoppingListItem) => void;
  onSwapItem?: (item: ShoppingListItem) => void;
  onBack: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [showPlainText, setShowPlainText] = useState(false);

  const groups = useMemo(() => groupShoppingListByAisle(items), [items]);
  const plainText = useMemo(() => exportShoppingListText(items), [items]);
  const checkedCount = useMemo(() => items.filter((i) => i.checked).length, [items]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(plainText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setShowPlainText(true);
    }
  };

  const handleShare = async () => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Aisle Shopping List", text: plainText });
        return;
      } catch {
        // Fall back to copy
      }
    }
    await handleCopy();
  };

  return (
    <section className="aisle-list-wrap" aria-label="Shopping list" data-testid="shopping-list-screen">
      <div className="aisle-list-toolbar">
        <button type="button" className="aisle-btn-ghost" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden />
          <span>Back to scanner</span>
        </button>

        {items.length > 0 && (
          <div className="aisle-list-toolbar__actions">
            <button type="button" className="aisle-btn-ghost" onClick={() => void handleCopy()} data-testid="copy-list-btn">
              {copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
              <span>{copied ? "Copied" : "Copy text"}</span>
            </button>
            <button type="button" className="aisle-btn-ghost" onClick={() => void handleShare()}>
              <Share2 size={15} aria-hidden />
              <span>Share</span>
            </button>
            {checkedCount > 0 && (
              <button type="button" className="aisle-btn-ghost" onClick={onClearChecked}>
                <Trash2 size={15} aria-hidden />
                <span>Clear checked ({checkedCount})</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div>
        <div className="aisle-receipt">
          <div className="aisle-list-screen__title-row">
            <h2 className="aisle-list-screen__title">Shopping list</h2>
          </div>

          {showPlainText && items.length > 0 && (
            <div className="aisle-export-box">
              <div className="aisle-section-head">Plain text export</div>
              <textarea
                readOnly
                className="aisle-textarea"
                rows={Math.min(10, plainText.split("\n").length + 1)}
                value={plainText}
                aria-label="Plain text shopping list"
              />
            </div>
          )}

          {items.length === 0 ? (
            <div className="aisle-empty-state">
              <ShoppingBag size={32} aria-hidden />
              <h3 style={{ margin: 0 }}>Your shopping list is empty</h3>
              <button type="button" className="aisle-btn-primary" onClick={onBack}>
                Find a product
              </button>
            </div>
          ) : (
            <>
              <div className="aisle-aisle-groups">
                {groups.map((group) => (
                  <div key={group.aisle} className="aisle-aisle-group">
                    <div className="aisle-section-head">{group.aisle}</div>
                    <div>
                      {group.items.map((item) => {
                        const matchable = item.product ?? {
                          allergens: [],
                          traces: [],
                          ingredientsText: item.name,
                          additives: [],
                          palmOil: "unknown" as const,
                          vegan: "unknown" as const,
                        };
                        const match = matchProductAgainstProfile(matchable, profile);
                        const verdict = formatSingleVerdictLine(match);
                        return (
                          <div
                            key={item.id}
                            className={`aisle-list-item${item.checked ? " is-checked" : ""}`}
                            data-testid={`list-item-${item.id}`}
                          >
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={item.checked}
                              aria-label={`Mark ${item.name} as ${item.checked ? "unchecked" : "bought"}`}
                              className="aisle-list-check"
                              onClick={() => onToggle(item.id)}
                            >
                              {item.checked && <Check size={16} strokeWidth={3} aria-hidden />}
                            </button>

                            <ProductThumb
                              src={item.product?.imageUrl}
                              name={item.name}
                              category={item.category}
                              source={item.product?.source}
                              size="sm"
                            />

                            <div className="aisle-list-item__body">
                              <div className="aisle-list-item__top">
                                {item.product || /^\d{6,14}$/.test(item.code) ? (
                                  <button
                                    type="button"
                                    className="aisle-list-item__name-btn"
                                    onClick={() => onOpenItem(item)}
                                  >
                                    {item.name}
                                  </button>
                                ) : (
                                  <span className="aisle-list-item__name">{item.name}</span>
                                )}
                                {item.dishName && (
                                  <span className="aisle-tag" data-testid="list-dish-tag">
                                    {item.dishName}
                                  </span>
                                )}
                              </div>
                              {match.configured && (
                                <div
                                  className={`aisle-verdict-line is-compact is-${match.status}`}
                                  data-testid="profile-strip-compact"
                                  data-status={match.status}
                                >
                                  <span className={`aisle-verdict-dot is-${match.status}`} aria-hidden />
                                  <span>{verdict.text}</span>
                                </div>
                              )}
                            </div>

                            {item.product?.nutriscore && (
                              <NutriScoreSvg grade={item.product.nutriscore} size="sm" variant="letter" />
                            )}

                            {onSwapItem && (item.product || /^\d{6,14}$/.test(item.code)) && (
                              <button
                                type="button"
                                className="aisle-icon-btn"
                                aria-label={`Swap ${item.name}`}
                                title="Swap"
                                onClick={() => onSwapItem(item)}
                                data-testid={`list-swap-${item.id}`}
                              >
                                <ArrowLeftRight size={15} aria-hidden />
                              </button>
                            )}

                            <button
                              type="button"
                              className="aisle-icon-btn"
                              aria-label={`Remove ${item.name} from list`}
                              onClick={() => onRemove(item.id)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="aisle-receipt__total" data-testid="receipt-total">
                <span className="aisle-receipt__total-label">Total items</span>
                <span className="aisle-receipt__total-num">{items.length}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
