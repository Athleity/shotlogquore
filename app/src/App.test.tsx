import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { App } from "./App";

test("shows the pending diana deployment", () => {
  const page = renderToStaticMarkup(<App />);

  expect(page).toContain("<h1>ShotLog</h1>");
  expect(page).toContain('<p role="status">Deployment on QoreChain diana is pending.</p>');
});
