import { afterEach, describe, expect, it, vi } from "vitest";
import { assertPublicUrl, fetchRecipePage, isBlockedAddress, MAX_PAGE_BYTES } from "./fetch-page";

const publicLookup = async () => [{ address: "93.184.216.34" }];

function page(body: BodyInit | null, init: ResponseInit = {}) {
  return new Response(body, { headers: { "content-type": "text/html" }, ...init });
}

afterEach(() => vi.unstubAllGlobals());

describe("fetchRecipePage", () => {
  it("blocks private addresses and allows public ones", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "::1", "fd00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:169.254.169.254",
      "::7f00:1", "::a9fe:a9fe", "::ffff:0:7f00:1", "2002:a9fe:a9fe::", "64:ff9b:1::7f00:1", "fec0::1", "2001:0:4136:e378::1",
      "3fff::1", "2001:2::1", "2001:10::1", "2001:20::1", "2001:30::1"]) {
      expect(isBlockedAddress(ip), ip).toBe(true);
    }
    for (const ip of ["93.184.216.34", "8.8.8.8", "2606:4700:4700::1111"]) expect(isBlockedAddress(ip), ip).toBe(false);
  });

  it("rejects links that are private, odd or carry a password", async () => {
    await expect(assertPublicUrl(new URL("http://127.0.0.1/"))).rejects.toThrow("isn't allowed");
    await expect(assertPublicUrl(new URL("http://[::1]/"))).rejects.toThrow("isn't allowed");
    await expect(assertPublicUrl(new URL("http://example.com:5432/"), publicLookup)).rejects.toThrow("isn't allowed");
    await expect(assertPublicUrl(new URL("http://me:pw@example.com/"), publicLookup)).rejects.toThrow("isn't allowed");
    await expect(assertPublicUrl(new URL("file:///etc/passwd"))).rejects.toThrow("http and https");
  });

  it("rejects a public name that resolves to a private address", async () => {
    const lookup = async () => [{ address: "93.184.216.34" }, { address: "10.0.0.5" }];
    await expect(assertPublicUrl(new URL("https://sneaky.example.com/"), lookup)).rejects.toThrow("isn't allowed");
  });

  it("follows public redirects", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: "/recipe" } }))
      .mockResolvedValueOnce(page("<html>soup</html>"));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchRecipePage("https://example.com/", publicLookup)).resolves.toBe("<html>soup</html>");
    expect(fetchMock.mock.calls[1][0].href).toBe("https://example.com/recipe");
  });

  it("stops a redirect that points at a private address", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest" } }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchRecipePage("https://example.com/", publicLookup)).rejects.toThrow("isn't allowed");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("gives up on endless redirects", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 302, headers: { location: "/again" } })));
    await expect(fetchRecipePage("https://example.com/", publicLookup)).rejects.toThrow("too many");
  });

  it("stops reading a page over the size limit, even without a size header", async () => {
    const stream = new ReadableStream({
      pull(controller) {
        controller.enqueue(new Uint8Array(1024 * 1024));
      },
    });
    vi.stubGlobal("fetch", vi.fn(async () => page(stream)));
    await expect(fetchRecipePage("https://example.com/", publicLookup)).rejects.toThrow("too large");
  });

  it("rejects a page that declares it is too large", async () => {
    const headers = { "content-type": "text/html", "content-length": String(MAX_PAGE_BYTES + 1) };
    vi.stubGlobal("fetch", vi.fn(async () => new Response("x", { headers })));
    await expect(fetchRecipePage("https://example.com/", publicLookup)).rejects.toThrow("too large");
  });
});
