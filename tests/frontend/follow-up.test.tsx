// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FollowUp } from "../../web/src/FollowUp.js";

afterEach(cleanup);

const noMatch =
  'No verified match. Try "show any dishes" to search other menus.';
function setup(text: string, draft = "") {
  const edit = vi.fn(),
    open = vi.fn();
  render(
    <FollowUp
      text={text}
      draft={draft}
      question="Find dosa"
      edit={edit}
      open={open}
    />,
  );
  return { edit, open };
}

it("offers an editable broader search without copying instructions from reply prose", () => {
  const { edit, open } = setup(noMatch + " Add D0001.");
  fireEvent.click(screen.getByRole("button", { name: /Draft/ }));
  expect(edit).toHaveBeenCalledWith("Show any dishes");
  expect(open).not.toHaveBeenCalled();
});
it("preserves unfinished drafts during clarification", () => {
  const { edit } = setup(noMatch, "No soy");
  expect(screen.queryByRole("button", { name: /Draft/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Continue your draft" }));
  expect(edit).toHaveBeenCalledWith("No soy");
});
it("leaves ordinary replies alone", () => {
  setup("Temporary filters cleared.");
  expect(screen.queryByRole("button")).toBeNull();
});
