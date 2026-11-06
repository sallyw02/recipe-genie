import { lookup as dnsLookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

// A public server must not fetch its own network on a visitor's behalf, so a link is
// only followed if every address it resolves to is on the public internet.

const MAX_REDIRECTS = 5;
export const MAX_PAGE_BYTES = 5 * 1024 * 1024;

// Two lists, because one BlockList also matches IPv4 addresses against its IPv6 rules.
const blockedV4 = new BlockList();
const blockedV6 = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) {
  blockedV4.addSubnet(network, prefix, "ipv4");
}
// Public IPv6 addresses all sit in 2000::/3, so everything else is blocked. Inside it, the
// tunnel ranges can wrap a private address, and the others are reserved rather than public.
for (const [network, prefix] of [
  ["::", 3], ["4000::", 2], ["8000::", 1], ["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20],
] as const) {
  blockedV6.addSubnet(network, prefix, "ipv6");
}

export function isBlockedAddress(address: string): boolean {
  const family = isIP(address);
  if (!family) return true;
  return family === 4 ? blockedV4.check(address, "ipv4") : blockedV6.check(address, "ipv6");
}

type Lookup = (hostname: string) => Promise<{ address: string }[]>;

const lookupAll: Lookup = (hostname) => dnsLookup(hostname, { all: true });

export async function assertPublicUrl(url: URL, lookup: Lookup = lookupAll): Promise<void> {
  if (!/^https?:$/.test(url.protocol)) throw new Error("Only http and https links are supported.");
  if (url.username || url.password) throw new Error("That address isn't allowed.");
  if (url.port && url.port !== "80" && url.port !== "443") throw new Error("That address isn't allowed.");
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  let addresses: { address: string }[];
  try {
    addresses = isIP(hostname) ? [{ address: hostname }] : await lookup(hostname);
  } catch {
    throw new Error("That site couldn't be found.");
  }
  if (!addresses.length || addresses.some((a) => isBlockedAddress(a.address))) throw new Error("That address isn't allowed.");
}

async function readLimited(res: Response): Promise<string> {
  if (Number(res.headers.get("content-length")) > MAX_PAGE_BYTES) throw new Error("That page is too large to import.");
  const reader = res.body?.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_PAGE_BYTES) {
      await reader.cancel();
      throw new Error("That page is too large to import.");
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

export async function fetchRecipePage(link: string, lookup: Lookup = lookupAll): Promise<string> {
  let url = new URL(link);
  const signal = AbortSignal.timeout(15000);
  // Redirects are followed by hand, because a public link can redirect to a private one.
  for (let hops = 0; hops <= MAX_REDIRECTS; hops++) {
    await assertPublicUrl(url, lookup);
    const res = await fetch(url, {
      headers: {
        // Many recipe sites reject requests without a browser-like user agent.
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9,zh-CN;q=0.8",
      },
      redirect: "manual",
      signal,
    });
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      url = new URL(location, url);
      continue;
    }
    if (!res.ok) throw new Error(`The site responded with ${res.status}.`);
    const type = res.headers.get("content-type") ?? "";
    if (!type.includes("html")) throw new Error("That link isn't a web page (PDFs need to be entered manually for now).");
    return readLimited(res);
  }
  throw new Error("That link redirects too many times.");
}
