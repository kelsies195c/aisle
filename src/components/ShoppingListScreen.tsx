import { useMemo, useState } from "react";
import { ArrowLeft, Check, Copy, Share2, ShoppingBag, Trash2 } from "lucide-react";
import { matchProductAgainstProfile, type HouseholdProfile } from "../lib/profile";
import {
  exportShoppingListText,
  groupShoppingListByAisle,
  type ShoppingListItem,
} from "../lib/shopping-list";
import { ProductThumb } from "./ProductThumb";
import { ProfileStrip } from "./ProfileStrip";

export function ShoppingListScreen({
  items,
  profile,
  onToggle,
  onRemove,
  onClearChecked,
  onOpenItem,
  onBack,
}: {
  items: ShoppingListItem[];
  profile: HouseholdProfile;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  onClearChecked: () => void;
  onOpenItem: (item: ShoppingListItem) => void;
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
    <section className="aisle-list-screen" aria-label="Shopping list" data-testid="shopping-list-screen">
      <div className="aisle-list-screen__head">
        <div>
          <button type="button" className="aisle-btn-ghost" onClick={onBack}>
            <ArrowLeft size={16} aria-hidden />
            <span>Back to scanner</span>
          </button>
        </div>

        <div className="aisle-list-screen__actions">
          {items.length > 0 && (
            <>
              <button type="button" className="aisle-btn-ghost" onClick={() => void handleCopy()} data-testid="copy-list-btn">
                {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
                <span>{copied ? "Copied!" : "Copy text"}</span>
              </button>
              <button type="button" className="aisle-btn-ghost" onClick={() => void handleShare()}>
                <Share2 size={16} aria-hidden />
                <span>Share</span>
              </button>
              {checkedCount > 0 && (
                <button type="button" className="aisle-btn-ghost" onClick={onClearChecked}>
                  <Trash2 size={16} aria-hidden />
                  <span>Clear checked ({checkedCount})</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <div className="aisle-list-screen__title-row">
        <h2 style={{ margin: 0, fontSize: "1.25rem" }}>
          Shopping list ({items.length})
        </h2>
        <span className="aisle-muted">Grouped by aisle · saved locally</span>
      </div>

      {showPlainText && items.length > 0 && (
        <div className="aisle-export-box">
          <div className="aisle-section-kicker">Plain text export</div>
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
          <ShoppingBag size={36} aria-hidden />
          <h3>Your shopping list is empty</h3>
          <p className="aisle-muted">
            Scan a product or browse alternatives and tap &ldquo;Add to list&rdquo; to build your aisle-grouped list.
          </p>
          <button type="button" className="aisle-search-btn" onClick={onBack}>
            Find a product
          </button>
        </div>
      ) : (
        <div className="aisle-aisle-groups">
          {groups.map((group) => (
            <div key={group.aisle} className="aisle-aisle-group">
              <div className="aisle-section-kicker">{group.aisle}</div>
              <div className="aisle-aisle-group__items">
                {group.items.map((item) => {
                  const match = item.product
                    ? matchProductAgainstProfile(item.product, profile)
                    : matchProductAgainstProfile(
                        {
                          allergens: [],
                          traces: [],
                          ingredientsText: item.name,
                          additives: [],
                          palmOil: "unknown",
                          vegan: "unknown",
                        },
                        profile,
                      );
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
                        {item.checked && <Check size={16} aria-hidden />}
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
                          <span className="aisle-muted" style={{ fontSize: "0.82rem" }}>
                            {[item.brand, item.quantity].filter(Boolean).join(" · ")}
                          </span>
                        </div>
                        <ProfileStrip match={match} compact />
                      </div>

                      <button
                        type="button"
                        className="aisle-icon-btn"
                        aria-label={`Remove ${item.name} from list`}
                        onClick={() => onRemove(item.id)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
