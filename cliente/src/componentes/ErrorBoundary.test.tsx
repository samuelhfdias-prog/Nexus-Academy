import { render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import ErrorBoundary from "./ErrorBoundary";

function BrokenScreen() {
  throw new Error("detalhe interno sensível");
}

describe("ErrorBoundary", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("mostra mensagem acionável sem vazar detalhe técnico", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    render(
      <ErrorBoundary>
        <BrokenScreen />
      </ErrorBoundary>
    );

    expect(
      screen.getByRole("heading", { name: "Não foi possível abrir esta tela" })
    ).toBeInTheDocument();
    expect(screen.getByText("Recarregar página")).toBeInTheDocument();
    expect(screen.queryByText("detalhe interno sensível")).not.toBeInTheDocument();
  });
});
