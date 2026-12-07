import { getAgentSession, listAgentSessions } from "@/lib/agent/sessions";
import { defaultDeepSIModel } from "@/lib/agent/deepsi";
import { AgentWorkspace } from "@/components/admin/agent-workspace";

export const metadata = { title: "AGENT DeepSI" };
export const dynamic = "force-dynamic";

export default async function AdminAgentPage({
  searchParams,
}: {
  searchParams: Promise<{ s?: string }>;
}) {
  const { s } = await searchParams;
  const sessions = await listAgentSessions();
  const activeId = s || sessions[0]?.id || null;
  const activeSession = activeId ? await getAgentSession(activeId) : null;

  return (
    <AgentWorkspace
      initialSessions={sessions}
      initialSession={activeSession}
      defaultModel={defaultDeepSIModel()}
    />
  );
}
