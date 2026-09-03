import { render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it } from "vitest";

import { Button } from "@cliente/componentes/ui/button";

describe("ambiente de testes do cliente", () => {
  it("renderiza um componente React acessível no jsdom", () => {
    render(<Button>Entrar na plataforma</Button>);

    expect(
      screen.getByRole("button", { name: "Entrar na plataforma" })
    ).toBeInTheDocument();
  });
});
