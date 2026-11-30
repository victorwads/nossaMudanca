import { describe, expect, it } from "vitest";
import { boxUpdatePatch, toBox } from "./documents.js";
import { schemas } from "./tools.js";

describe("caixa frágil", () => {
  it("lê fragile/fragileNote com padrão não frágil para caixas antigas", () => {
    expect(toBox({ code: "CX-001" })).toMatchObject({
      fragile: false,
      fragileNote: null,
    });
    expect(toBox({ fragile: true, fragileNote: "Contém vidro" })).toMatchObject(
      {
        fragile: true,
        fragileNote: "Contém vidro",
      },
    );
    expect(toBox({ fragile: "sim", fragileNote: "  " })).toMatchObject({
      fragile: false,
      fragileNote: null,
    });
  });

  it("boxes_update_box grava fragile e limpa a nota com null ou vazio", () => {
    const input = schemas.boxes_update_box.parse({
      moveId: "m",
      boxCode: "CX-001",
      fragile: true,
      fragileNote: " Louça ",
    });
    expect(boxUpdatePatch(input, {})).toEqual({
      fragile: true,
      fragileNote: "Louça",
    });
    const clear = schemas.boxes_update_box.parse({
      moveId: "m",
      boxCode: "CX-001",
      fragileNote: "",
    });
    expect(boxUpdatePatch(clear, {})).toEqual({ fragileNote: null });
    expect(
      boxUpdatePatch(
        schemas.boxes_update_box.parse({ moveId: "m", boxCode: "CX-001" }),
        {},
      ),
    ).toEqual({});
  });
});
