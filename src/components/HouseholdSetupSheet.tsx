import { useState } from "react";
import { ArrowRight, Check, Plus, Sparkles, X } from "lucide-react";
import {
  createPerson,
  DIET_OPTIONS,
  EU_ALLERGENS,
  type DietId,
  type EuAllergenId,
  type HouseholdPerson,
  type HouseholdProfile,
  personDisplayName,
  personMidName,
} from "../lib/profile";

export function HouseholdSetupSheet({
  profile,
  inline = false,
  onChange,
  onDone,
  onSkip,
}: {
  profile: HouseholdProfile;
  inline?: boolean;
  onChange: (next: HouseholdProfile) => void;
  onDone: () => void;
  onSkip: () => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [draftName, setDraftName] = useState("");
  const [selectedPersonId, setSelectedPersonId] = useState<string>(
    profile.people[0]?.id ?? "me",
  );

  const ensureAtLeastOne = (): HouseholdPerson[] => {
    if (profile.people.length > 0) return profile.people;
    const me = createPerson({ id: "me", name: "Me" });
    onChange({ people: [me] });
    setSelectedPersonId(me.id);
    return [me];
  };

  const peopleList =
    profile.people.length > 0 ? profile.people : [createPerson({ id: "me", name: "Me" })];
  const activePerson =
    peopleList.find((p) => p.id === selectedPersonId) ?? peopleList[0];

  const addNamedPerson = () => {
    const clean = draftName.trim();
    if (!clean) return;
    const person = createPerson({ name: clean });
    const nextPeople =
      profile.people.length === 0 ? [person] : [...profile.people, person];
    onChange({ people: nextPeople });
    setSelectedPersonId(person.id);
    setDraftName("");
  };

  const toggleAllergy = (id: EuAllergenId) => {
    const base = ensureAtLeastOne();
    const target = base.find((p) => p.id === activePerson.id) ?? base[0];
    onChange({
      people: base.map((p) =>
        p.id === target.id
          ? {
              ...p,
              allergies: p.allergies.includes(id)
                ? p.allergies.filter((a) => a !== id)
                : [...p.allergies, id],
            }
          : p,
      ),
    });
  };

  const toggleDiet = (id: DietId) => {
    const base = ensureAtLeastOne();
    const target = base.find((p) => p.id === activePerson.id) ?? base[0];
    onChange({
      people: base.map((p) =>
        p.id === target.id
          ? {
              ...p,
              diets: p.diets.includes(id)
                ? p.diets.filter((d) => d !== id)
                : [...p.diets, id],
            }
          : p,
      ),
    });
  };

  const body = (
    <section
      className={inline ? "aisle-setup-sheet" : "aisle-modal aisle-modal--wide"}
      aria-label="Household quick setup"
      data-testid="household-setup-sheet"
    >
      <div className="aisle-setup-sheet__head">
        <div className="aisle-setup-sheet__title-wrap">
          <span className="aisle-setup-step-tag">Step {step} of 3</span>
          <h2 className="aisle-setup-sheet__title">
            <Sparkles size={16} aria-hidden />
            <span>
              {step === 1
                ? "Who shops or eats with you?"
                : step === 2
                  ? `Allergies for ${personMidName(activePerson)}`
                  : `Diet preferences for ${personMidName(activePerson)}`}
            </span>
          </h2>
        </div>

        <button
          type="button"
          className="aisle-link-btn"
          style={{ fontSize: 13 }}
          onClick={onSkip}
          data-testid="setup-skip-btn"
        >
          Skip
        </button>
      </div>

      {step === 1 && (
        <div className="aisle-setup-sheet__body">
          <div className="aisle-people-tabs">
            {peopleList.map((p) => (
              <span key={p.id} className="aisle-tag">
                {personDisplayName(p)}
                {profile.people.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${personDisplayName(p)}`}
                    className="aisle-inline-x"
                    onClick={() =>
                      onChange({ people: profile.people.filter((x) => x.id !== p.id) })
                    }
                  >
                    <X size={12} />
                  </button>
                )}
              </span>
            ))}
          </div>
          <div className="aisle-ask-form" style={{ marginTop: 8 }}>
            <input
              type="text"
              className="aisle-input"
              placeholder="Add name (e.g. Maya, Leo)"
              value={draftName}
              maxLength={30}
              onChange={(e) => setDraftName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addNamedPerson();
                }
              }}
              aria-label="Household member name"
            />
            <button
              type="button"
              className="aisle-btn-ghost"
              disabled={!draftName.trim()}
              onClick={addNamedPerson}
            >
              <Plus size={16} aria-hidden />
              <span>Add</span>
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="aisle-setup-sheet__body">
          {peopleList.length > 1 && (
            <div className="aisle-people-tabs" style={{ marginBottom: 8 }}>
              {peopleList.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={p.id === activePerson.id ? "aisle-chip is-active" : "aisle-chip"}
                  onClick={() => setSelectedPersonId(p.id)}
                >
                  {personDisplayName(p)}
                </button>
              ))}
            </div>
          )}
          <div className="aisle-chip-grid">
            {EU_ALLERGENS.map((a) => {
              const active = activePerson.allergies.includes(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={active}
                  className={active ? "aisle-chip is-active" : "aisle-chip"}
                  onClick={() => toggleAllergy(a.id)}
                >
                  {a.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="aisle-setup-sheet__body">
          {peopleList.length > 1 && (
            <div className="aisle-people-tabs" style={{ marginBottom: 8 }}>
              {peopleList.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={p.id === activePerson.id ? "aisle-chip is-active" : "aisle-chip"}
                  onClick={() => setSelectedPersonId(p.id)}
                >
                  {personDisplayName(p)}
                </button>
              ))}
            </div>
          )}
          <div className="aisle-chip-grid">
            {DIET_OPTIONS.map((d) => {
              const active = activePerson.diets.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={active}
                  className={active ? "aisle-chip is-active" : "aisle-chip"}
                  onClick={() => toggleDiet(d.id)}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="aisle-setup-sheet__foot">
        {step > 1 ? (
          <button
            type="button"
            className="aisle-btn-ghost"
            style={{ minHeight: 38 }}
            onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
          >
            Back
          </button>
        ) : (
          <span className="aisle-muted">Stored locally only</span>
        )}
        {step < 3 ? (
          <button
            type="button"
            className="aisle-btn-primary"
            style={{ minHeight: 38 }}
            onClick={() => {
              if (profile.people.length === 0) ensureAtLeastOne();
              setStep((s) => (s === 1 ? 2 : 3));
            }}
            data-testid="setup-next-btn"
          >
            <span>Next</span>
            <ArrowRight size={15} aria-hidden />
          </button>
        ) : (
          <button
            type="button"
            className="aisle-btn-primary"
            style={{ minHeight: 38 }}
            onClick={() => {
              if (profile.people.length === 0) ensureAtLeastOne();
              onDone();
            }}
            data-testid="setup-done-btn"
          >
            <Check size={15} aria-hidden />
            <span>Save household</span>
          </button>
        )}
      </div>
    </section>
  );

  if (inline) return body;

  return (
    <div className="aisle-modal-backdrop" role="dialog" aria-modal="true" aria-label="Household setup">
      {body}
    </div>
  );
}
