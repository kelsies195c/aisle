import React, { useEffect, useState } from "react";
import { Plus, Sparkles, Trash2, UserCheck, UserPlus, X } from "lucide-react";
import {
  clearGuests,
  createGuestPerson,
  createPerson,
  DIET_OPTIONS,
  EMPTY_PROFILE,
  EU_ALLERGENS,
  type DietId,
  type EuAllergenId,
  type HouseholdPerson,
  type HouseholdProfile,
  personDisplayName,
  personMidName,
} from "../lib/profile";
import type { GoalId } from "../lib/touch";
import { GoalToggles } from "./GoalToggles";

export function ProfileSheet({
  open,
  profile,
  onChange,
  onOpenSetup,
  onClose,
  goals,
  goalFlash = 0,
  onToggleGoal,
}: {
  open: boolean;
  profile: HouseholdProfile;
  onChange: (next: HouseholdProfile) => void;
  onOpenSetup?: () => void;
  onClose: () => void;
  goals?: GoalId[];
  goalFlash?: number;
  onToggleGoal?: (id: GoalId) => void;
}) {
  const [selectedId, setSelectedId] = useState<string>("me");
  const [avoidDraft, setAvoidDraft] = useState("");
  const [guestAllergen, setGuestAllergen] = useState<EuAllergenId>("peanuts");
  const [guestName, setGuestName] = useState("");

  useEffect(() => {
    if (!open) return;
    if (profile.people.length > 0 && !profile.people.some((p) => p.id === selectedId)) {
      setSelectedId(profile.people[0].id);
    }
  }, [open, profile.people, selectedId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const activePerson: HouseholdPerson =
    profile.people.find((p) => p.id === selectedId) ??
    profile.people[0] ??
    createPerson({ id: "me", name: "Me" });

  const upsertActivePerson = (updater: (p: HouseholdPerson) => HouseholdPerson) => {
    const exists = profile.people.some((p) => p.id === activePerson.id);
    if (!exists) {
      const created = updater(activePerson);
      onChange({ people: [created, ...profile.people] });
      setSelectedId(created.id);
      return;
    }
    onChange({
      people: profile.people.map((p) => (p.id === activePerson.id ? updater(p) : p)),
    });
  };

  const addPerson = () => {
    const nextNum = profile.people.filter((p) => !p.isGuest).length + 1;
    const person = createPerson({
      name: nextNum === 1 ? "Me" : `Person ${nextNum}`,
    });
    onChange({ people: [...profile.people, person] });
    setSelectedId(person.id);
  };

  const removePerson = (id: string) => {
    const remaining = profile.people.filter((p) => p.id !== id);
    onChange({ people: remaining });
    if (remaining.length > 0) setSelectedId(remaining[0].id);
    else setSelectedId("me");
  };

  const addGuest = (e: React.FormEvent) => {
    e.preventDefault();
    const guest = createGuestPerson(guestAllergen, guestName);
    onChange({ people: [...profile.people, guest] });
    setSelectedId(guest.id);
    setGuestName("");
  };

  const toggleAllergy = (id: EuAllergenId) => {
    upsertActivePerson((p) => {
      const exists = p.allergies.includes(id);
      return {
        ...p,
        allergies: exists ? p.allergies.filter((a) => a !== id) : [...p.allergies, id],
      };
    });
  };

  const toggleDiet = (id: DietId) => {
    upsertActivePerson((p) => {
      const exists = p.diets.includes(id);
      return {
        ...p,
        diets: exists ? p.diets.filter((d) => d !== id) : [...p.diets, id],
      };
    });
  };

  const addAvoidWords = (raw: string) => {
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    upsertActivePerson((p) => {
      const seen = new Set(p.avoidWords.map((w) => w.toLowerCase()));
      const next = [...p.avoidWords];
      for (const part of parts) {
        if (!seen.has(part.toLowerCase())) {
          seen.add(part.toLowerCase());
          next.push(part);
        }
      }
      return { ...p, avoidWords: next.slice(0, 30) };
    });
    setAvoidDraft("");
  };

  const handleAvoidSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addAvoidWords(avoidDraft);
  };

  const hasGuests = profile.people.some((p) => p.isGuest);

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
              Household
            </h2>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {onOpenSetup && (
              <button
                type="button"
                className="aisle-btn-ghost"
                style={{ minHeight: 34, padding: "0 10px", fontSize: 13 }}
                onClick={() => {
                  onClose();
                  onOpenSetup();
                }}
                data-testid="open-setup-wizard-btn"
              >
                <Sparkles size={14} aria-hidden />
                <span>3-step setup</span>
              </button>
            )}
            <button type="button" className="aisle-icon-btn" onClick={onClose} aria-label="Close household profile">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* People tabs */}
        <div className="aisle-people-tabs" role="tablist" aria-label="Household members">
          {(profile.people.length > 0 ? profile.people : [activePerson]).map((person) => {
            const isActive = person.id === activePerson.id;
            return (
              <button
                key={person.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`person-tab-${person.id}`}
                className={isActive ? "aisle-chip is-active" : "aisle-chip"}
                onClick={() => setSelectedId(person.id)}
              >
                {personDisplayName(person)}
                {person.isGuest ? " · Guest" : ""}
              </button>
            );
          })}
          <button
            type="button"
            className="aisle-chip"
            onClick={addPerson}
            data-testid="add-person-btn"
          >
            <Plus size={14} aria-hidden style={{ verticalAlign: "middle", marginRight: 4 }} />
            Add person
          </button>
        </div>

        {goals && onToggleGoal && (
          <div className="aisle-sheet-section" data-testid="sheet-goals">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <span className="aisle-field-label" style={{ marginBottom: 0 }}>My goals</span>
              {goalFlash > 0 && (
                <span key={goalFlash} className="aisle-zero-calls is-pulsing" data-testid="goal-zero-calls">
                  0 model calls
                </span>
              )}
            </div>
            <GoalToggles goals={goals} onToggle={onToggleGoal} hideTitle />
          </div>
        )}

        <div className="aisle-sheet-section">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <label htmlFor="profile-person-name" className="aisle-field-label" style={{ marginBottom: 0 }}>
              Person name
            </label>
            {profile.people.length > 1 && (
              <button
                type="button"
                className="aisle-link-btn"
                style={{ fontSize: 13 }}
                onClick={() => removePerson(activePerson.id)}
                data-testid="remove-person-btn"
              >
                Remove {personMidName(activePerson) || "person"}
              </button>
            )}
          </div>
          <input
            id="profile-person-name"
            type="text"
            className="aisle-input"
            placeholder="e.g. Maya, Leo"
            value={personDisplayName(activePerson)}
            maxLength={40}
            onChange={(e) => {
              const name = e.target.value;
              upsertActivePerson((p) => ({ ...p, name }));
            }}
          />
        </div>

        <div className="aisle-sheet-section">
          <div className="aisle-field-label">Allergies (14 EU allergens)</div>
          <div className="aisle-chip-grid" role="group" aria-label="EU allergens">
            {EU_ALLERGENS.map((allergen) => {
              const active = activePerson.allergies.includes(allergen.id);
              return (
                <button
                  key={allergen.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`allergen-chip-${allergen.id}`}
                  className={active ? "aisle-chip is-active" : "aisle-chip"}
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
              const active = activePerson.diets.includes(diet.id);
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
          {activePerson.avoidWords.length > 0 && (
            <div className="aisle-chip-grid" style={{ marginTop: 8 }}>
              {activePerson.avoidWords.map((word) => (
                <button
                  key={word}
                  type="button"
                  className="aisle-avoid-tag"
                  aria-label={`Remove ${word}`}
                  onClick={() =>
                    upsertActivePerson((p) => ({
                      ...p,
                      avoidWords: p.avoidWords.filter((w) => w !== word),
                    }))
                  }
                >
                  <span>{word}</span>
                  <X size={14} aria-hidden />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Guest quick-add */}
        <div className="aisle-sheet-section" data-testid="guest-quick-add">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <span className="aisle-field-label" style={{ marginBottom: 0 }}>
              Guest quick-add (temporary)
            </span>
            {hasGuests && (
              <button
                type="button"
                className="aisle-link-btn"
                style={{ fontSize: 13 }}
                onClick={() => onChange(clearGuests(profile))}
                data-testid="clear-guests-btn"
              >
                Clear guests
              </button>
            )}
          </div>
          <form className="aisle-guest-form" onSubmit={addGuest}>
            <input
              type="text"
              className="aisle-input"
              placeholder="Guest name (optional)"
              value={guestName}
              maxLength={30}
              onChange={(e) => setGuestName(e.target.value)}
              aria-label="Guest name"
            />
            <select
              className="aisle-input"
              value={guestAllergen}
              onChange={(e) => setGuestAllergen(e.target.value as EuAllergenId)}
              aria-label="Guest allergen"
              data-testid="guest-allergen-select"
            >
              {EU_ALLERGENS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
            <button type="submit" className="aisle-btn-primary" data-testid="add-guest-btn">
              <UserPlus size={16} aria-hidden />
              <span>Add guest</span>
            </button>
          </form>
        </div>

        <div className="aisle-modal__foot">
          <button
            type="button"
            className="aisle-btn-ghost"
            onClick={() => {
              onChange({ ...EMPTY_PROFILE });
              setSelectedId("me");
            }}
          >
            <Trash2 size={16} aria-hidden />
            <span>Clear all</span>
          </button>
          <button type="button" className="aisle-btn-primary" onClick={onClose} data-testid="profile-done-btn">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
