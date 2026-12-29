// @vitest-environment jsdom
import {
  cleanup,
  render,
  screen,
  fireEvent,
  act,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Order, Review } from "../../shared/contracts/index.js";
import { Checkout, Orders, Receipt } from "../../web/src/Commerce.js";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const order: Order = {
  status: "PLACED",
  cancellable: true,
  order_id: "demo-42",
  placed_at: "2026-01-01T00:00:00Z",
  revision: 1,
  restaurant_id: "R019",
  total: 286,
  items: [{ dish_id: "D0451", name: "Noodles", price: 286, quantity: 1 }],
  remaining_budget: 314,
  eta_minutes: 42,
  eligible: true,
};
const button = (name: string) => screen.getByRole("button", { name });
const cancelButton = () =>
  screen.queryByRole("button", { name: "Cancel order" });

it.each([
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
] as const)(
  "shows authoritative %s without predicting progress from the device clock",
  (status) => {
    const { container } = render(
      <Receipt o={{ ...order, status }} cancel={vi.fn()} />,
    );
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    expect(container.querySelectorAll('[aria-current="step"]')).toHaveLength(1);
    expect(
      container
        .querySelector('[aria-current="step"]')
        ?.textContent?.toUpperCase(),
    ).toContain(status.replaceAll("_", " "));
    expect(!!cancelButton()).toBe(["PLACED", "ACCEPTED"].includes(status));
    expect(!!screen.queryByText("Next")).toBe(status !== "DELIVERED");
    if (status === "DELIVERED")
      expect(screen.queryByText(/Original estimate/)).toBeNull();
  },
);
it("shows a cancelled receipt without further delivery progress or actions", () => {
  render(<Receipt o={{ ...order, status: "CANCELLED" }} cancel={vi.fn()} />);
  expect(screen.getByText("CANCELLED · ₹286")).toBeTruthy();
  expect(screen.queryByRole("list")).toBeNull();
  expect(cancelButton()).toBeNull();
  fireEvent.click(screen.getByText("Receipt"));
  expect(screen.getByText(/D0451/)).toBeTruthy();
  expect(screen.queryByText(/ETA/)).toBeNull();
});
it("requires the backend eligibility flag, then explicit confirmation for the identified order", () => {
  const cancel = vi.fn(),
    confirm = vi
      .spyOn(window, "confirm")
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
  const { rerender } = render(
    <Receipt o={{ ...order, cancellable: false }} cancel={cancel} />,
  );
  expect(cancelButton()).toBeNull();
  rerender(<Receipt o={order} cancel={cancel} />);
  const control = button("Cancel order");
  control.focus();
  fireEvent.click(control);
  expect(confirm.mock.calls[0][0]).toContain(order.order_id);
  expect(cancel).not.toHaveBeenCalled();
  fireEvent.click(control);
  expect(cancel).toHaveBeenCalledTimes(1);
  rerender(
    <Receipt
      o={{ ...order, status: "CANCELLED", cancellable: false }}
      cancel={cancel}
    />,
  );
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { name: /CANCELLED/ }),
  );
});
it("allows manual read recovery, distinguishes unavailable history, and prevents pending actions", () => {
  const refresh = vi.fn(),
    cancel = vi.fn();
  const args = { orders: [order], refresh, cancel };
  const { rerender } = render(<Orders {...args} busy failed={false} />);
  expect(screen.getByText("Simulated delivery")).toBeTruthy();
  fireEvent.click(button("Refresh orders"));
  fireEvent.click(button("Cancel order"));
  expect(refresh).not.toHaveBeenCalled();
  expect(cancel).not.toHaveBeenCalled();
  rerender(<Orders {...args} busy={false} failed />);
  expect(cancelButton()).toBeNull();
  fireEvent.click(button("Refresh orders"));
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(cancel).not.toHaveBeenCalled();
  rerender(<Orders {...args} orders={[]} busy={false} failed />);
  expect(screen.queryByText(/No orders yet/)).toBeNull();
});
const review: Review = {
  ...order,
  address: {
    id: "fixture",
    label: "Demo point",
    city: "Bengaluru",
    lat: 12,
    lng: 77,
  },
  step: 1,
  steps: 1,
  confirmation_id: "mock",
  expires_at: "2099-01-01T00:00:00Z",
};
it("describes destination and approval stage without announcing timer ticks", () => {
  const approve = vi.fn();
  const { rerender } = render(
    <Checkout c={order} r={review} approve={approve} refresh={vi.fn()} />,
  );
  const action = button("Confirm ₹286");
  const description = action
    .getAttribute("aria-describedby")!
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent)
    .join(" ");
  expect(description).toContain("Demo point, Bengaluru");
  expect(description).toContain("places your order");
  expect(screen.getByRole("timer").getAttribute("aria-live")).toBe("off");
  expect(screen.getByRole("status").getAttribute("aria-atomic")).toBe("true");
  rerender(
    <Checkout
      c={{ ...order, revision: 2 }}
      r={review}
      approve={approve}
      refresh={vi.fn()}
    />,
  );
  expect(button("Refresh review")).toBeTruthy();
  expect(approve).not.toHaveBeenCalled();
});
it("retires focused approval at expiration and focuses read-only review recovery", () => {
  vi.useFakeTimers();
  const approve = vi.fn(),
    refresh = vi.fn();
  render(
    <Checkout
      c={order}
      r={{ ...review, expires_at: new Date(Date.now() + 900).toISOString() }}
      approve={approve}
      refresh={refresh}
    />,
  );
  button("Confirm ₹286").focus();
  act(() => vi.advanceTimersByTime(1000));
  expect(document.activeElement).toBe(button("Refresh review"));
  expect(screen.getByRole("status").textContent).toContain("expired");
  expect(approve).not.toHaveBeenCalled();
  expect(refresh).not.toHaveBeenCalled();
});
