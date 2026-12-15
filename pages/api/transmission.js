// Next development server only. The exported site uses the Worker.
import { randomUUID } from "crypto";
import { validPair } from "../../components/messages.mjs";

let latest = null;
export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "POST") {
    if (
      !req.headers["content-type"]?.startsWith("application/json") ||
      !validPair(req.body)
    )
      return res.status(400).end();
    latest = { id: randomUUID(), pair: req.body };
  } else if (req.method !== "GET") return res.status(405).end();
  res.json({ latest, preview: true });
}
