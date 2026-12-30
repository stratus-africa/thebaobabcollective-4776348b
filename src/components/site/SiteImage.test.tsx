import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SiteImage } from "./SiteImage";

describe("SiteImage media handling", () => {
  let container: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });
  it("does not request a fallback while content is unresolved", async () => {
    await act(async () => root.render(<SiteImage sourceReady={false} fallback="/saved.webp" />));
    expect(container.querySelector("img")).toBeNull();
  });
  it("uses supplied media and replaces an existing resize parameter", async () => {
    await act(async () => root.render(<SiteImage src="/api/public/media/cms/real.webp?w=320" fallback="/saved.webp" baseWidth={640} />));
    const image = container.querySelector("img");
    expect(image?.getAttribute("src")).toBe("/api/public/media/cms/real.webp?w=640");
    expect(image?.getAttribute("srcset")).not.toContain("w=320&w=");
    expect(image?.getAttribute("loading")).toBe("lazy");
  });
  it("stops after the supplied image and saved fallback both fail", async () => {
    await act(async () => root.render(<SiteImage src="/missing.webp" fallback="/saved.webp" />));
    await act(async () => { container.querySelector("img")?.dispatchEvent(new Event("error")); });
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/saved.webp");
    await act(async () => { container.querySelector("img")?.dispatchEvent(new Event("error")); });
    expect(container.querySelector("img")).toBeNull();
  });
  it("retries a failed image on a fresh mount instead of caching failure globally", async () => {
    await act(async () => root.render(<SiteImage key="first" src="/retry.webp" />));
    await act(async () => { container.querySelector("img")?.dispatchEvent(new Event("error")); });
    expect(container.querySelector("img")).toBeNull();
    await act(async () => root.render(<SiteImage key="second" src="/retry.webp" />));
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/retry.webp");
  });
  it("loads priority hero images eagerly", async () => {
    await act(async () => root.render(<SiteImage src="/hero.webp" fetchPriority="high" />));
    expect(container.querySelector("img")?.getAttribute("loading")).toBe("eager");
  });
});