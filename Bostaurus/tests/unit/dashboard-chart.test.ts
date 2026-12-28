import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { BookingOverview } from "@/components/dashboard/charts";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

it("renders chart titles as one text node without React title warnings", () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
  try {
    const html = renderToString(
      createElement(BookingOverview, {
        days: 7,
        series: [{ date: "2026-09-23", value: 3 }],
      }),
    );
    expect(html).toMatch(/<title>23 Sept?: 3 bookings<\/title>/);
    expect(error).not.toHaveBeenCalled();
  } finally {
    error.mockRestore();
  }
});
