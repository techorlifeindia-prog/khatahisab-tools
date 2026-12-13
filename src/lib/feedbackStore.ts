// [TL-FEEDBACK-B-DB: MongoDB Feedback Store with Dev Local Fallback]
import fs from "node:fs/promises";
import path from "node:path";
import { ObjectId } from "mongodb";
import { getMongoClient } from "@/lib/mongodb";

export type FeedbackType = "complaint" | "suggestion" | "contact";

export interface FeedbackItem {
  _id: string;
  type: FeedbackType;
  toolName: string;
  name: string;
  mobile: string;
  userEmail: string | null;
  subject: string;
  message: string;
  createdAt: string;
  status: string;
  adminNote: string;
}

interface NewFeedbackInput {
  type: FeedbackType;
  toolName: string;
  name: string;
  mobile: string;
  userEmail: string | null;
  subject: string;
  message: string;
}

const DB_NAME = "khatahisab";
const COLLECTION_NAME = "contact_messages";
const LOCAL_FILE = path.join(process.cwd(), ".local-data", "feedback.json");

async function readLocalMessages(): Promise<FeedbackItem[]> {
  try {
    const raw = await fs.readFile(LOCAL_FILE, "utf8");
    const parsed = JSON.parse(raw) as FeedbackItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocalMessages(items: FeedbackItem[]): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, JSON.stringify(items, null, 2), "utf8");
}

function canUseLocalFallback(): boolean {
  return process.env.NODE_ENV !== "production";
}

export async function createFeedbackMessage(input: NewFeedbackInput): Promise<void> {
  const doc = {
    type: input.type,
    toolName: input.toolName,
    name: input.name,
    mobile: input.mobile,
    userEmail: input.userEmail,
    subject: input.subject,
    message: input.message,
    createdAt: new Date(),
    status: "pending",
    adminNote: "",
  };

  try {
    const client = await getMongoClient();
    await client.db(DB_NAME).collection(COLLECTION_NAME).insertOne(doc);
  } catch (err) {
    if (!canUseLocalFallback()) throw err;
    console.warn("MongoDB unavailable, saving feedback to local dev store:", err);
    const items = await readLocalMessages();
    const localItem: FeedbackItem = {
      ...doc,
      _id: new ObjectId().toString(),
      createdAt: doc.createdAt.toISOString(),
    };
    await writeLocalMessages([localItem, ...items]);
  }
}

export async function listFeedbackMessages(): Promise<FeedbackItem[]> {
  try {
    const client = await getMongoClient();
    const rawMessages = await client
      .db(DB_NAME)
      .collection(COLLECTION_NAME)
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    return rawMessages.map((msg) => ({
      _id: msg._id.toString(),
      type: msg.type === "complaint" || msg.type === "suggestion" ? msg.type : "contact",
      toolName: typeof msg.toolName === "string" ? msg.toolName : "",
      name: typeof msg.name === "string" ? msg.name : "User",
      mobile: typeof msg.mobile === "string" ? msg.mobile : "-",
      userEmail: typeof msg.userEmail === "string" ? msg.userEmail : null,
      subject: typeof msg.subject === "string" ? msg.subject : "Message",
      message: typeof msg.message === "string" ? msg.message : "",
      createdAt:
        msg.createdAt instanceof Date
          ? msg.createdAt.toISOString()
          : String(msg.createdAt || new Date().toISOString()),
      status: typeof msg.status === "string" ? msg.status : "pending",
      adminNote: typeof msg.adminNote === "string" ? msg.adminNote : "",
    }));
  } catch (err) {
    if (!canUseLocalFallback()) throw err;
    console.warn("MongoDB unavailable, reading feedback from local dev store:", err);
    return readLocalMessages();
  }
}

export async function updateFeedbackMessage(
  id: string,
  patch: { status?: string; adminNote?: string }
): Promise<boolean> {
  try {
    if (!ObjectId.isValid(id)) return false;
    const client = await getMongoClient();
    const updateDoc: Record<string, unknown> = { updatedAt: new Date() };
    if (patch.status) updateDoc.status = patch.status;
    if (patch.adminNote !== undefined) updateDoc.adminNote = patch.adminNote;

    const result = await client
      .db(DB_NAME)
      .collection(COLLECTION_NAME)
      .updateOne({ _id: new ObjectId(id) }, { $set: updateDoc });
    return result.matchedCount > 0;
  } catch (err) {
    if (!canUseLocalFallback()) throw err;
    const items = await readLocalMessages();
    const idx = items.findIndex((m) => m._id === id);
    if (idx === -1) return false;
    items[idx] = {
      ...items[idx],
      ...(patch.status ? { status: patch.status } : {}),
      ...(patch.adminNote !== undefined ? { adminNote: patch.adminNote } : {}),
    };
    await writeLocalMessages(items);
    return true;
  }
}

export async function deleteFeedbackMessage(id: string): Promise<boolean> {
  try {
    if (!ObjectId.isValid(id)) return false;
    const client = await getMongoClient();
    const result = await client
      .db(DB_NAME)
      .collection(COLLECTION_NAME)
      .deleteOne({ _id: new ObjectId(id) });
    return result.deletedCount === 1;
  } catch (err) {
    if (!canUseLocalFallback()) throw err;
    const items = await readLocalMessages();
    const next = items.filter((m) => m._id !== id);
    if (next.length === items.length) return false;
    await writeLocalMessages(next);
    return true;
  }
}
