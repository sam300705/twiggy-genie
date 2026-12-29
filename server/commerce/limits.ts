import type {
  Profile,
  SearchLimits,
  SearchContext,
} from "../../shared/contracts/index.js";
import { allergens, diet, fail } from "../auth/index.js";
export type Limits = SearchLimits;
export function applyLimits(profile: Profile, limits: Limits): Profile {
  // Database JSON can predate the current schema. Validate before merging
  // so a null or malformed exclusion list cannot silently drop a restriction.
  if (
    !allergens.safeParse(profile?.allergens).success ||
    !diet.safeParse(profile?.diet).success ||
    !limits ||
    typeof limits !== "object" ||
    Array.isArray(limits) ||
    (limits.allergens !== undefined &&
      !allergens.safeParse(limits.allergens).success) ||
    (limits.diet !== undefined && !diet.safeParse(limits.diet).success)
  )
    fail("UNKNOWN_SAFETY", "Check your dietary and allergy settings");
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
