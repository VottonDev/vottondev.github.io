import { DurableObject } from "cloudflare:workers";
import { validPair } from "./components/messages.mjs";

export class Relay extends DurableObject {
  async read() {
    return (await this.ctx.storage.get("latest")) ?? null;
  }
  async write(pair) {
    const latest = { id: crypto.randomUUID(), pair };
    await this.ctx.storage.put("latest", latest);
    return latest;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/transmission") return env.ASSETS.fetch(request);
    const relay = env.RELAY.getByName("station");
    let latest;
    if (request.method === "POST") {
      if (
        request.headers.get("origin") !== url.origin ||
        !request.headers.get("content-type")?.startsWith("application/json") ||
        Number(request.headers.get("content-length") ?? Infinity) > 64
      )
        return new Response(null, { status: 400 });
      const pair = await request.json().catch(() => null);
      if (!validPair(pair)) return new Response(null, { status: 400 });
      latest = await relay.write(pair);
    } else if (request.method === "GET") latest = await relay.read();
    else return new Response(null, { status: 405 });
    return Response.json(
      { latest },
      { headers: { "Cache-Control": "no-store" } },
    );
  },
};
