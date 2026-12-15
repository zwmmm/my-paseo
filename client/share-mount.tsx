import { useEffect, useRef } from 'react';
import { useAgent, useAgents, useComposer, type PluginClientContext, type PluginText } from '@getpaseo/plugin/client';
import { createShareHeaders } from './share-header';

type Target = { agentId: string; workspaceId: string };

// Newer hosts pass the visible tab's IDs directly, including in compact layouts.
type ShareClient = PluginClientContext & {
  addComposerPillItem?(item: { id: string; title: PluginText; Component(props: Target): null }): () => void;
};

export function registerShareHeader(client: ShareClient, title: PluginText) {
  const id = 'share-header';
  const headers = createShareHeaders(client, title);
  function Header({ workspaceId, agentId }: Target) {
    useEffect(() => headers.attach(workspaceId, agentId), [workspaceId, agentId]);
    return null;
  }

  // The 0.17 SDK exposes shared composer handles without a public agent ID.
  function AgentHeader({ agentId }: { agentId: string }) {
    const workspaceId = useAgent(agentId, agent => agent.workspaceId);
    return workspaceId ? <Header workspaceId={workspaceId} agentId={agentId} /> : null;
  }
  const stop = client.addComposerPillItem
    ? client.addComposerPillItem({ id, title, Component: Header })
    : client.addComposerItem({
      id,
      Component({ host }) {
        const composer = useComposer();
        const agents = useAgents({ hosts: [host.id] });
        const last = useRef<string | undefined>(undefined);
        if (composer.context !== 'agent') return null;
        const matches = (agentId: string) => client.composers({ agentId })[0] === composer;
        if (!last.current || !matches(last.current)) last.current = agents.find(agent => matches(agent.id))?.id;
        return last.current ? <AgentHeader agentId={last.current} /> : null;
      },
    });
  return () => {
    void stop();
    headers.dispose();
  };
}
