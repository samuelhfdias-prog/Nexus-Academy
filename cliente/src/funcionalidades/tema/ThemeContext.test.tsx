import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeProvider, useTheme } from "./ThemeContext";

function ThemeProbe() {
  const { theme, toggleTheme, switchable } = useTheme();

  return (
    <div>
      <span>Tema atual: {theme}</span>
      <span>Alternável: {switchable ? "sim" : "não"}</span>
      {toggleTheme && <button onClick={toggleTheme}>Alternar tema</button>}
    </div>
  );
}

function mockPreferredTheme(matchesDark: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation(query => ({
      addEventListener: vi.fn(),
      matches: query === "(prefers-color-scheme: dark)" ? matchesDark : false,
      media: query,
      removeEventListener: vi.fn(),
    })),
  });
}

describe("ThemeProvider", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    mockPreferredTheme(true);
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");
    vi.restoreAllMocks();
  });

  it("respeita preferência do sistema quando ainda não há escolha salva", () => {
    render(
      <ThemeProvider switchable>
        <ThemeProbe />
      </ThemeProvider>
    );

    expect(screen.getByText("Tema atual: dark")).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("dark");
  });

  it("persiste alternância manual entre claro e escuro", () => {
    localStorage.setItem("nexus-academic-theme", "light");

    render(
      <ThemeProvider switchable>
        <ThemeProbe />
      </ThemeProvider>
    );

    expect(screen.getByText("Tema atual: light")).toBeInTheDocument();
    expect(document.documentElement).not.toHaveClass("dark");

    fireEvent.click(screen.getByText("Alternar tema"));

    expect(screen.getByText("Tema atual: dark")).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem("nexus-academic-theme")).toBe("dark");
  });

  it("mantém tema fixo quando a troca não está habilitada", () => {
    render(
      <ThemeProvider defaultTheme="light">
        <ThemeProbe />
      </ThemeProvider>
    );

    expect(screen.getByText("Tema atual: light")).toBeInTheDocument();
    expect(screen.getByText("Alternável: não")).toBeInTheDocument();
    expect(screen.queryByText("Alternar tema")).not.toBeInTheDocument();
  });
});
