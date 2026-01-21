// src/server.ts
import * as express from "express";
import { getProjectConfigCollection, getSessionLogCollection } from "./db";
import { ProjectConfigDocument } from "./models/projectConfig";
import { SessionLogDocument } from "./models/sessionLog";
import type { Request, Response } from "express";


// Create Express app
const app = express();
app.use(express.json()); // Middleware to parse JSON bodies

// 1) Upsert (store/rewrite) the single static project config
// Reads the full static config JSON from req.body.
// Calls getProjectConfigCollection() to get a collection handle.
// Uses replaceOne({}, body, { upsert: true }) to “replace any existing config document with this one, or insert if none exists”.
// Returns a simple status JSON to the caller.
app.post("/config", async (req: Request, res: Response) => {
  try {
    const coll = await getProjectConfigCollection();
    const body = req.body as ProjectConfigDocument;

    // For now, assume you always send a full config with "projects" array.
    const result = await coll.replaceOne(
      {},                 // match any existing doc
      body,
      { upsert: true }    // insert if none
    );

    res.json({ ok: true, result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: "Failed to save config" });
  }
});

// 2) Read the static project config
// Grabs the projectConfigs collection.
// findOne({}) fetches the single config document (any doc, since there should be exactly one).
// Sends it back to the client as JSON.
// On the client/UI side, the data you care about lives in doc.projects.
app.get("/config", async (_req: Request, res: Response) => {
  try {
    const coll = await getProjectConfigCollection();
    const doc = await coll.findOne({});
    res.json(doc);
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: "Failed to load config" });
  }
});

// 3) Create a new session log (dynamic)
app.post("/sessions", async (req: Request, res: Response) => {
  try {
    const coll = await getSessionLogCollection();
    const body = req.body as SessionLogDocument;

    const result = await coll.insertOne(body);
    res.status(201).json({ ok: true, id: result.insertedId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: "Failed to create session" });
  }
});

// 4) Update a session log via session_id (flexible fields)
app.patch("/sessions/:session_id", async (req: Request, res: Response) => {
  try {
    const coll = await getSessionLogCollection();
    const { session_id } = req.params;
    const update = req.body as Partial<SessionLogDocument>;

    // add this guard:
    if (!session_id || Array.isArray(session_id)) {
      return res.status(400).json({ ok: false, error: "Invalid session_id" });
    }

    const result = await coll.updateOne(
      { session_id },
      { $set: update }
    );

    res.json({ ok: true, matched: result.matchedCount, modified: result.modifiedCount });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: "Failed to update session" });
  }
});

// 5) Read a session log by session_id
app.get("/sessions/:session_id", async (req: Request, res: Response) => {
  try {
    const coll = await getSessionLogCollection();
    const { session_id } = req.params;

    if (!session_id || Array.isArray(session_id)) {
      return res.status(400).json({ ok: false, error: "Invalid session_id" });
    }

    const doc = await coll.findOne({ session_id });
    if (!doc) {
      return res.status(404).json({ ok: false, error: "Not found" });
    }
    res.json(doc);
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: "Failed to fetch session" });
  }
});

const port = process.env.PORT ?? 4000;
app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
