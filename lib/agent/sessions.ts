import "server-only";
import crypto from "crypto";
import { collections, type AgentMessageRecord, type AgentSessionDoc } from "@/lib/db";

export async function listAgentSessions(limit = 30): Promise<Omit<AgentSessionDoc, "messages">[]> {
  const { agentSessions } = await collections();
  return agentSessions
    .find({}, { projection: { _id: 0, messages: 0 } })
    .sort({ updatedAt: -1 })
    .limit(limit)
    .toArray();
}

export async function getAgentSession(id: string): Promise<AgentSessionDoc | null> {
  const { agentSessions } = await collections();
  return agentSessions.findOne({ id }, { projection: { _id: 0 } });
}

export async function createAgentSession(input?: {
  title?: string;
  model?: string;
}): Promise<AgentSessionDoc> {
  const now = new Date().toISOString();
  const session: AgentSessionDoc = {
    id: `ag-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`,
    title: input?.title?.trim() || "Phiên làm việc mới",
    model: input?.model || "deepsi-s1",
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
  const { agentSessions } = await collections();
  await agentSessions.insertOne(session);
  return session;
}

export async function appendAgentMessages(
  sessionId: string,
  messages: AgentMessageRecord[],
  updates?: { title?: string; model?: string },
): Promise<void> {
  const { agentSessions } = await collections();
  const now = new Date().toISOString();
  await agentSessions.updateOne(
    { id: sessionId },
    {
      $push: { messages: { $each: messages } },
      $set: {
        updatedAt: now,
        ...(updates?.title ? { title: updates.title } : {}),
        ...(updates?.model ? { model: updates.model } : {}),
      },
    },
  );
}

export async function deleteAgentSession(id: string): Promise<void> {
  const { agentSessions } = await collections();
  await agentSessions.deleteOne({ id });
}
