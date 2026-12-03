import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ScientificEvidence } from "./ScientificEvidence";

test("presents a valid counts table even when the circuit format is unavailable", () => {
  const page = renderToStaticMarkup(<ScientificEvidence
    circuitText="OPENQASM 3.0;"
    countsText={'{"01":3,"10":1}'}
    backend="Local simulator"
    declaredShots={5}
  />);

  expect(page).toMatch(/Circuit preview unavailable/);
  expect(page).toMatch(/<th scope="col">Bitstring<\/th>/);
  expect(page).toMatch(/<th scope="col">Count<\/th>/);
  expect(page).toMatch(/<th scope="col">Probability<\/th>/);
  expect(page).toContain("Local simulator");
  expect(page).toContain("75%");
  expect(page).toContain("Shot count mismatch");
});
