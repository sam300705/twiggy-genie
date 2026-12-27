import type { Profile } from "../../shared/contracts/index.js";
import { authenticate, lock } from "../auth/index.js";
import { tx } from "../db/index.js";
import { constraints } from "./plan.js";
import { applyLimits, type Limits } from "../commerce/limits.js";
import { isDeepStrictEqual } from "node:util";

// Parse only the customer's words. Don't copy account defaults into temporary settings.
export function nextLimits(previous: Limits, text: string): Limits {
  if (/^reset search[.!?]*$/i.test(text)) return {};
  const incoming = constraints(text, {
    city: "",
    diet: "nonveg",
    allergens: [],
  });
  const merged = applyLimits(
    {
      city: "",
      diet: incoming.diet,
      allergens: [...incoming.avoid],
      budget: incoming.budget,
    },
    previous,
  );
  return {
    ...(merged.diet !== "nonveg" ? { diet: merged.diet } : {}),
    ...(merged.allergens.length ? { allergens: merged.allergens.sort() } : {}),
    ...(Number.isFinite(merged.budget) ? { budget: merged.budget } : {}),
  };
}

// Commit before MCP self-calls so the separate commerce connection sees the
// restrictions even if the provider fails or the browser loses its stream.
export async function sessionProfile(
  auth: string,
  text: string,
  legacy?: string,
): Promise<Profile> {
  const user = await authenticate(auth);
  return tx(async (db) => {
    const account = await lock(db, user);
    const old = account.limits;
    const next = nextLimits(legacy ? nextLimits(old, legacy) : old, text);
    if (!isDeepStrictEqual(old, next)) {
      await db.query(
        "update sessions set search_limits=$1 where digest=$2 and owner=$3",
        [next, user.key, user.owner],
      );
      await db.query(
        "update previews set used=true where owner=$1 and not used",
        [user.owner],
      );
    }
    return applyLimits(account.profile, next);
  });
}
