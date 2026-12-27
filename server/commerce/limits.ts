import type { Profile } from "../../shared/contracts/index.js";
export type Limits = Partial<Pick<Profile, "budget" | "diet" | "allergens">>;
export function applyLimits(profile: Profile, limits: Limits): Profile {
  const diets = [profile.diet, limits.diet];
  return {
    ...profile,
    diet: diets.includes("jain")
      ? "jain"
      : diets.includes("veg")
        ? "veg"
        : "nonveg",
    allergens: [
      ...new Set([...profile.allergens, ...(limits.allergens ?? [])]),
    ],
    budget:
      limits.budget == null
        ? profile.budget
        : Math.min(profile.budget ?? Infinity, limits.budget),
  };
}
