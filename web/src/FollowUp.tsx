// Reply text can only suggest navigation or an edit of the user's own words.
// It never supplies an ID, an approval, or text to send to the server.
function guidance(text: string) {
  if (/which order\?|which dish or order/i.test(text))
    return { panel: "Orders", label: "Check orders" };
  if (/delivery location in Profile|which ingredients or diets/i.test(text))
    return { panel: "Profile", label: "Check profile" };
  if (/which two to four dishes|how many people/i.test(text))
    return { panel: "Plan a meal", label: "See meal examples" };
  if (/which dish should I change|cart already has items/i.test(text))
    return { panel: "Cart", label: "View basket" };
  if (
    /no verified|which (exact )?restaurant|delivery time limit|serving count/i.test(
      text,
    )
  )
    return { panel: "Search settings", label: "Check filters" };
}

export function FollowUp({
  text,
  question,
  draft,
  edit,
  open,
}: {
  text: string;
  question: string;
  draft: string;
  edit: (message: string) => void;
  open: (panel: string) => void;
}) {
  const hint = guidance(text);
  if (!hint && !text.includes("?")) return null;
  const pending = !!draft && draft !== question;
  return (
    <div className="followUp" role="group" aria-label="Clarify your request">
      <button
        className="outline"
        onClick={() => edit(pending ? draft : question)}
      >
        {pending ? "Continue your draft" : "Edit request"}
      </button>
      {!draft &&
        /^No verified match/i.test(text) &&
        /show any dishes/i.test(text) && (
          <button className="outline" onClick={() => edit("Show any dishes")}>
            Draft “Show any dishes”
          </button>
        )}
      {hint && (
        <button aria-haspopup="dialog" onClick={() => open(hint.panel)}>
          {hint.label}
        </button>
      )}
    </div>
  );
}
