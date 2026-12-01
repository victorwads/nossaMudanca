import { describe, expect, it } from "vitest";
import {
  appToolModules,
  appToolNames,
  assistantUiTools,
  appTools,
  diffRegisteredTools,
  missingToolHandlers,
  toolPortMethods,
} from "./index.js";

describe("tool documentation", () => {
  it.each(appTools)(
    "$name has a readable title and a valid example",
    (tool) => {
      expect(tool.title).toMatch(/^[A-Z][A-Za-z0-9]*( [A-Za-z0-9]+)+$/);
      expect(tool.description.trim()).not.toBe("");
      expect(
        tool.input.safeParse(JSON.parse(JSON.stringify(tool.example))).success,
      ).toBe(true);
    },
  );
});

describe("guarda de paridade", () => {
  it("reserva ferramentas de apresentação para o chat, fora dos dois registros de dados", () => {
    expect(Object.keys(assistantUiTools)).toEqual(["ui_show"]);
    for (const [name, tool] of Object.entries(assistantUiTools)) {

      expect(appToolNames).not.toContain(name);
      expect(tool.icon).not.toBe("");
      expect(tool.progressLabel.pt.trim()).not.toBe("");
      expect(tool.progressLabel.en.trim()).not.toBe("");
    }
    expect(diffRegisteredTools([...appToolNames, ...Object.keys(assistantUiTools)]).unexpected)
      .toEqual(Object.keys(assistantUiTools));
  });

  it("qualifica nomes locais exatamente uma vez e mantém os quatro módulos do app", () => {
    expect(appToolModules.map(({ name }) => name)).toEqual([
      "move",
      "boxes",
      "home",
      "truck",
    ]);
    expect(appToolNames).toEqual(
      appToolModules.flatMap(({ name, tools }) =>
        tools.map((tool) => {
          expect(tool.name).not.toMatch(/^(move|boxes|home|truck)_/);
          return `${name}_${tool.name}`;
        }),
      ),
    );
    expect(new Set(appToolNames).size).toBe(appToolNames.length);
    expect(appToolNames).not.toContain("move_" + "get_overview");
    expect(appToolNames).toEqual(
      expect.arrayContaining([
        "move_get",
        "boxes_search",
        "boxes_create_box",
        "home_list_materials",
        "home_get_material",
        "truck_get_plan",
      ]),
    );
  });

  it("cada ferramenta chama um método próprio da porta", () => {
    const methods = Object.values(toolPortMethods());
    expect(methods).toHaveLength(appToolNames.length);
    expect(new Set(methods).size).toBe(methods.length);
  });

  it("aponta métodos que faltam na implementação", () => {
    expect(missingToolHandlers({ listMoves: () => undefined })).toEqual(
      appToolNames.filter((name) => name !== "move_list"),
    );
    const full = Object.fromEntries(
      Object.values(toolPortMethods()).map((method) => [
        method,
        () => undefined,
      ]),
    );
    expect(missingToolHandlers(full)).toEqual([]);
  });

  it("compara nomes registrados com os declarados", () => {
    expect(diffRegisteredTools([...appToolNames.slice(1), "extra"])).toEqual({
      missing: [appToolNames[0]],
      unexpected: ["extra"],
    });
  });
});
