import type { PluginClientContext, PluginText } from '@getpaseo/plugin/client';

type ShareClient = PluginClientContext & {
  workspaceLayout?(workspaceId: string): {
    get(): {
      focusedTabId: string | null;
      tabs: readonly { id: string; panelId: string; params: { agentId?: unknown } }[];
    };
  };
};

export function createShareHeaders(client: ShareClient, title: PluginText) {
  const id = 'share-image';
  const headers = new Map<string, ReturnType<typeof register>>();

  function register(workspaceId: string) {
    const sessions = new Set<{ agentId: string }>();
    function activeAgentId() {
      if (client.workspaceLayout) {
        const { focusedTabId, tabs } = client.workspaceLayout(workspaceId).get();
        const tab = tabs.find(tab => tab.id === focusedTabId);
        if (tab?.panelId === 'paseo/agent' && typeof tab.params.agentId === 'string') return tab.params.agentId;
        return;
      }
      const [focused] = client.composers({ focused: true });
      if (!focused) return;
      for (const { agentId } of sessions) {
        if (focused === client.composers({ agentId })[0]) return agentId;
      }
    }

    const registration = client.addHeaderButton({
      id, workspaceId,
      button: {
        title, icon: 'Camera',
        behavior: {
          kind: 'action',
          onPress() {
            const agentId = activeAgentId();
            if (agentId) client.openPanel(id, { workspaceId, agentId });
          },
        },
      },
    });
    return { sessions, registration };
  }

  return {
    attach(workspaceId: string, agentId: string) {
      let header = headers.get(workspaceId);
      if (!header) {
        header = register(workspaceId);
        headers.set(workspaceId, header);
      }
      const session = { agentId };
      header.sessions.add(session);
      return () => { header.sessions.delete(session); };
    },
    dispose() {
      for (const { registration } of headers.values()) registration.remove();
      headers.clear();
    },
  };
}
