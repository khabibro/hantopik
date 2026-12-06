import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppNav, isActive } from "@/components/AppNav";
import { DEFAULT_FLAGS } from "@/lib/flags";

const nav = vi.hoisted(() => ({ pathname: "/write" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

afterEach(cleanup);

describe("AppNav", () => {
  beforeEach(() => {
    nav.pathname = "/write";
  });

  it("renders 4 links by default and marks only the active one", () => {
    render(<AppNav flags={DEFAULT_FLAGS} />);
    const links = within(screen.getByRole("navigation", { name: "Main" })).getAllByRole("link");
    expect(links.map((a) => a.textContent)).toEqual(["Today", "Write", "Library", "Progress"]);
    const current = links.filter((a) => a.getAttribute("aria-current") === "page");
    expect(current).toHaveLength(1);
    expect(current[0].textContent).toBe("Write");
  });

  it("renders 5 links when practice is enabled", () => {
    nav.pathname = "/practice";
    render(<AppNav flags={{ practice_enabled: true }} />);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(5);
    expect(screen.getByRole("link", { name: "Practice" }).getAttribute("aria-current")).toBe(
      "page",
    );
  });
});

describe("isActive", () => {
  it("matches the route and its children only", () => {
    expect(isActive("/write", "/write")).toBe(true);
    expect(isActive("/write/q54", "/write")).toBe(true);
    expect(isActive("/writer", "/write")).toBe(false);
    expect(isActive(null, "/write")).toBe(false);
  });
});
