import type {
  Profile,
  SearchLimits,
  SearchContext,
} from "../../shared/contracts/index.js";
export type Limits = SearchLimits;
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

// The database stores the cart cap in paise. API budgets are in rupees.
export function searchContext(account: {
  profile: Profile;
  limits: Limits;
  cap: string | null;
  revision: number;
}): SearchContext {
  const { profile, limits: temporary, revision: cart_revision } = account;
  const cart_budget = account.cap === null ? null : Number(account.cap) / 100;
  const effective = applyLimits(profile, temporary);
  if (cart_budget !== null)
    effective.budget = Math.min(effective.budget ?? Infinity, cart_budget);
  return { profile, temporary, cart_budget, effective, cart_revision };
}
