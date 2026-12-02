import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { App } from "./App";
import { deployment, deploymentError } from "./lib/deployment";

describe("ShotLog homepage", () => {
  test("renders the application identity and primary navigation", () => {
    const page = renderToStaticMarkup(<App />);

    expect(page).toContain("<h1>ShotLog</h1>");
    expect(page).toContain('aria-label="Main navigation"');

    expect(page).toContain('href="/submit"');
    expect(page).toContain('href="/history"');
    expect(page).toContain('href="/about"');

    expect(page).toContain("Diana testnet");
    expect(page).toContain("Wallet readiness");
    expect(page).toContain("Find a run");
  });

  test("loads and displays the configured Diana contract", () => {
    expect(deploymentError).toBeNull();
    expect(deployment).not.toBeNull();

    if (!deployment) {
      throw new Error("A valid Diana deployment is required.");
    }

    const page = renderToStaticMarkup(<App />);

    expect(page).toContain("ShotLog contract on diana");
    expect(page).toContain(`title="${deployment.address}"`);
    expect(page).toContain(`aria-label="${deployment.address}"`);

    expect(page).not.toContain(
      "Deployment on QoreChain diana is pending."
    );
  });

  test("shows wallet connection controls when disconnected", () => {
    const page = renderToStaticMarkup(<App />);

    expect(page).toContain("Disconnected");
    expect(page).toContain("Connect QoreX");
  });
});
