import { expect, test } from "bun:test";
import { posterReducer, type PosterState } from "../src/features/poster/application/posterReducer";

// A city page sends the customer to /crear?city=Barakaldo. The map then
// looks up the name of that point and, unless the name is marked as
// chosen, replaces it with OpenStreetMap's Spanish one ("Baracaldo").
const state = {
  form: { displayCity: "Madrid", displayCountry: "España" },
  displayNameOverrides: { city: false, country: false },
} as unknown as PosterState;

test("a name that comes from a city link is kept when the map looks the place up", () => {
  const next = posterReducer(state, {
    type: "SET_FORM_FIELDS",
    keepDisplayName: true,
    fields: { displayCity: "Barakaldo", displayCountry: "España" },
  });
  expect(next.form.displayCity).toBe("Barakaldo");
  expect(next.displayNameOverrides).toEqual({ city: true, country: true });
});

test("choosing another place lets the map name it again", () => {
  const kept = posterReducer(state, {
    type: "SET_FORM_FIELDS",
    keepDisplayName: true,
    fields: { displayCity: "Barakaldo" },
  });
  const next = posterReducer(kept, {
    type: "SET_FORM_FIELDS",
    resetDisplayNameOverrides: true,
    fields: { displayCity: "Bilbao" },
  });
  expect(next.displayNameOverrides).toEqual({ city: false, country: false });
});
