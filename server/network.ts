import os from "node:os";

/** URLs other devices on the same Wi-Fi can use to reach this Mac. */
export function lanUrls(port: number): string[] {
  const urls: string[] = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    for (const a of addrs ?? []) {
      if (a.family !== "IPv4" || a.internal) continue;
      // skip VPN / virtual adapters that phones can't reach
      if (/^(utun|bridge|vmnet|awdl|llw|docker|veth)/.test(name)) continue;
      urls.push(`http://${a.address}:${port}`);
    }
  }
  // Wi-Fi (en0) first
  return [...new Set(urls)];
}

/** Bonjour name, e.g. http://my-macbook.local:5173 (works on iPhone, often not on Android). */
export function bonjourUrl(port: number): string {
  const host = os.hostname().replace(/\.local$/, "");
  return `http://${host}.local:${port}`;
}
