import { describe, expect, it } from "vitest";
import { createGuestPerson, createPerson, type HouseholdProfile } from "../src/lib/profile";
import { householdMatchesRecording, householdRecordingQuestion } from "../src/lib/recordings";

const NUTELLA = "3017620422003";

const recorded = (): HouseholdProfile => ({
  people: [
    createPerson({ id: "me", name: "Me", allergies: ["nuts"] }),
    createPerson({ id: "maya", name: "Maya", allergies: ["milk"] }),
    { ...createGuestPerson("peanuts"), name: "Guest (Peanuts)" },
  ],
});

describe("household recording auto-play guard", () => {
  it("plays the recorded household answer for the exact recorded household", () => {
    expect(householdMatchesRecording(recorded())).toBe(true);
    expect(householdRecordingQuestion(NUTELLA, recorded())).toBe("Is this OK for Saturday's guests?");
  });

  it("does not play it for a different household (Ada and Can)", () => {
    const ada: HouseholdProfile = {
      people: [
        createPerson({ id: "ada", name: "Ada", allergies: ["nuts"] }),
        createPerson({ id: "can", name: "Can", diets: ["vegan"] }),
      ],
    };
    expect(householdRecordingQuestion(NUTELLA, ada)).toBeNull();
  });

  it("does not play it when a constraint differs or a person is missing", () => {
    const changed = recorded();
    changed.people[1] = createPerson({ id: "maya", name: "Maya", allergies: ["milk", "eggs"] });
    expect(householdRecordingQuestion(NUTELLA, changed)).toBeNull();
    const fewer = recorded();
    fewer.people.pop();
    expect(householdRecordingQuestion(NUTELLA, fewer)).toBeNull();
    expect(householdRecordingQuestion(NUTELLA, { people: [] })).toBeNull();
  });
});
