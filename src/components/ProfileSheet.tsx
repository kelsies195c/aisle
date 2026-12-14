import React, { useEffect, useState } from "react";
import { Plus, Trash2, UserCheck, X } from "lucide-react";
import {
  DIET_OPTIONS,
  EMPTY_PROFILE,
  EU_ALLERGENS,
  type DietId,
  type EuAllergenId,
  type HouseholdProfile,
} from "../lib/profile";

export function ProfileSheet({
  open,
  profile,
  onChange,
  onClose,
}: {
  open: boolean;
  profile: HouseholdProfile;
  onChange: (next: HouseholdProfile) => void;
  onClose: () => void;
}) {
  const [avoidDraft, setAvoidDraft] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggleAllergy = (id: EuAllergenId) => {
    const exists = profile.allergies.includes(id);
    const allergies = exists
      ? profile.allergies.filter((a) => a !== id)
      : [...profile.allergies, id];
    onChange({ ...profile, allergies });
  };

  const toggleDiet = (id: DietId) => {
    const exists = profile.diets.includes(id);
    const diets = exists ? profile.diets.filter((d) => d !== id) : [...profile.diets, id];
    onChange({ ...profile, diets });
  };

  const addAvoidWords = (raw: string) => {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const seen = new Set(profile.avoidWords.map((w) => w.toLowerCase()));
    const next = [...profile.avoidWords];
    for (const p of parts) {
      if (!seen.has(p.toLowerCase())) {
        seen.add(p.toLowerCase());
        next.push(p);
      }
    }
    onChange({ ...profile, avoidWords: next.slice(0, 30) });
    setAvoidDraft("");
  };

  const handleAvoidSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addAvoidWords(avoidDraft);
  };

  return (
    <div
      className="aisle-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-sheet-title"
      data-testid="profile-sheet"
    >
      <div className="aisle-modal aisle-modal--wide">
        <div className="aisle-modal__head">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <UserCheck size={20} aria-hidden />
            <h2 id="profile-sheet-title" className="aisle-modal__title">
              Household profile
            </h2>
          </div>
          <button type="button" className="aisle-icon-btn" onClick={onClose} aria-label="Close household profile">
            <X size={20} />
          </button>
        </div>

        <p className="aisle-muted" style={{ marginTop: 0 }}>
          Stored only in your browser&apos;s localStorage. Every scan is checked instantly against this profile (and sent as context when you ask).
        </p>

        <div className="aisle-sheet-section">
          <label htmlFor="profile-names" className="aisle-field-label">
            Household / member names (optional)
          </label>
          <input
            id="profile-names"
            type="text"
            className="aisle-input"
            placeholder="e.g. Maya, Leo"
            value={profile.names}
            maxLength={60}
            onChange={(e) => onChange({ ...profile, names: e.target.value })}
          />
        </div>

        <div className="aisle-sheet-section">
          <div className="aisle-field-label">Allergies (14 EU allergens)</div>
          <div className="aisle-chip-grid" role="group" aria-label="EU allergens">
            {EU_ALLERGENS.map((allergen) => {
              const active = profile.allergies.includes(allergen.id);
              return (
                <button
                  key={allergen.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`allergen-chip-${allergen.id}`}
                  className={active ? "aisle-chip is-active-danger" : "aisle-chip"}
                  onClick={() => toggleAllergy(allergen.id)}
                >
                  {allergen.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="aisle-sheet-section">
          <div className="aisle-field-label">Diet preferences</div>
          <div className="aisle-chip-grid" role="group" aria-label="Diet preferences">
            {DIET_OPTIONS.map((diet) => {
              const active = profile.diets.includes(diet.id);
              return (
                <button
                  key={diet.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`diet-chip-${diet.id}`}
                  className={active ? "aisle-chip is-active" : "aisle-chip"}
                  onClick={() => toggleDiet(diet.id)}
                >
                  {diet.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="aisle-sheet-section">
          <label htmlFor="profile-avoid-input" className="aisle-field-label">
            Avoid-list words
          </label>
          <form className="aisle-ask-form" onSubmit={handleAvoidSubmit}>
            <input
              id="profile-avoid-input"
              type="text"
              className="aisle-input"
              placeholder="e.g. palm oil, aspartame, E150d"
              value={avoidDraft}
              onChange={(e) => setAvoidDraft(e.target.value)}
            />
            <button type="submit" className="aisle-btn-ghost" disabled={!avoidDraft.trim()}>
              <Plus size={16} aria-hidden />
              <span>Add</span>
            </button>
          </form>
          {profile.avoidWords.length > 0 && (
            <div className="aisle-chip-grid" style={{ marginTop: 8 }}>
              {profile.avoidWords.map((word) => (
                <button
                  key={word}
                  type="button"
                  className="aisle-avoid-tag"
                  aria-label={`Remove ${word}`}
                  onClick={() =>
                    onChange({
                      ...profile,
                      avoidWords: profile.avoidWords.filter((w) => w !== word),
                    })
                  }
                >
                  <span>{word}</span>
                  <X size={14} aria-hidden />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="aisle-modal__foot">
          <button
            type="button"
            className="aisle-btn-ghost"
            onClick={() => onChange({ ...EMPTY_PROFILE })}
          >
            <Trash2 size={16} aria-hidden />
            <span>Clear profile</span>
          </button>
          <button type="button" className="aisle-search-btn" onClick={onClose} data-testid="profile-done-btn">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
