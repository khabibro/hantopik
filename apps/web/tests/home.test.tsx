import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Home from "../app/page";

afterEach(cleanup);

describe("Home", () => {
  it("renders the product name and links into the app", () => {
    render(<Home />);
    expect(screen.getByRole("heading", { level: 1, name: "HanTopik" })).toBeDefined();
    expect(screen.getByRole("link", { name: "Open the app" }).getAttribute("href")).toBe("/today");
  });
});
