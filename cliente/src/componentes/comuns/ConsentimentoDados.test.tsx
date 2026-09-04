import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { ConsentimentoDados, CONSENT_KEY } from "./ConsentimentoDados";

describe("ConsentimentoDados", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("mostra aviso de privacidade até o usuário confirmar", async () => {
    render(<ConsentimentoDados />);

    expect(await screen.findByLabelText("Aviso de privacidade")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Entendi" }));

    await waitFor(() => {
      expect(screen.queryByLabelText("Aviso de privacidade")).not.toBeInTheDocument();
    });
    expect(localStorage.getItem(CONSENT_KEY)).toBe("aceito");
  });

  it("não exibe o aviso quando o consentimento já foi registrado", async () => {
    localStorage.setItem(CONSENT_KEY, "aceito");

    render(<ConsentimentoDados />);

    await waitFor(() => {
      expect(screen.queryByLabelText("Aviso de privacidade")).not.toBeInTheDocument();
    });
  });
});
