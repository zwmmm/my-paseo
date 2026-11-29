import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import type { PluginHookAgent, PluginHookContext } from "@getpaseo/plugin/server";
import { titleStyleSettings, type TitleStyleSettings } from "../shared/settings";
import { matchesWorkspace, matchesMetadata } from "../shared/regex";

type PaseoApi = PluginHookContext["paseo"];

const MAX_TITLE_CHARS = 80;
const PROMPT_SOURCE_MAX_CHARS = 600;
const GENERATE_TIMEOUT_MS = 30_000;
// A title that changed during generation within this window is the built-in
// English generator landing, not a user rename.
const BUILTIN_WINDOW_MS = 60_000;
const OUR_AGENT_TITLE = "会话标题生成";

const processed = new Set<string>();
const inFlight = new Set<string>();
const ourTitles = new Map<string, string>();

function settingsFilePath(): string {
  const home = process.env.PASEO_HOME || path.join(homedir(), ".paseo");
  return path.join(home, "plugin-settings", "mypaseo", `${titleStyleSettings.id}.json`);
}

export async function readSettings(): Promise<TitleStyleSettings> {
  try {
    const raw = await readFile(settingsFilePath(), "utf8");
    const envelope = JSON.parse(raw) as { values?: unknown };
    return titleStyleSettings.schema.parse(envelope.values ?? {});
  } catch {
    return titleStyleSettings.schema.parse({});
  }
}

type TitleModel = { provider: string; model?: string; thinkingOptionId?: string };

async function resolveModels(paseo: PaseoApi, override: string, agent: PluginHookAgent): Promise<TitleModel[]> {
  if (override) {
    const [provider, ...rest] = override.split("/");
    return provider ? [{ provider, model: rest.join("/") || undefined }] : [];
  }
  const home = process.env.PASEO_HOME || path.join(homedir(), ".paseo");
  let configured: TitleModel[] = [];
  let providerSettings: Record<string, { enabled?: boolean }> = {};
  try {
    const config = JSON.parse(await readFile(path.join(home, "config.json"), "utf8")) as { agents?: { providers?: Record<string, { enabled?: boolean }>; metadataGeneration?: { providers?: TitleModel[] } } };
    configured = config.agents?.metadataGeneration?.providers ?? [];
    providerSettings = config.agents?.providers ?? {};
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  if (configured.length) return configured.filter(entry => !!entry.provider);

  const candidates: TitleModel[] = [];
  try {
    const available = await paseo.providers.listAvailable();
    const catalogs = await Promise.all(available.providers.filter(entry => entry.available && providerSettings[entry.provider]?.enabled !== false).map(async entry => {
      try { return { provider: entry.provider, models: (await paseo.providers.listModels(entry.provider, { cwd: agent.cwd })).models ?? [] }; }
      catch { return { provider: entry.provider, models: [] }; }
    }));
    for (const preferred of ["haiku", "gpt-5.4-mini", "minimax-m3", "nemotron-3-super"]) {
      for (const catalog of catalogs) {
        const model = catalog.models.find(item => item.isSelectable !== false && `${item.id} ${item.label}`.toLowerCase().includes(preferred));
        if (model) { candidates.push({ provider: catalog.provider, model: model.id, ...(preferred === "gpt-5.4-mini" ? { thinkingOptionId: "low" } : {}) }); break; }
      }
    }
  } catch (error) {
    console.log(`[mypaseo:title] model discovery failed: ${String(error)}`);
  }
  const snapshot = await paseo.agents.ref(agent.id).refresh().catch(() => null);
  const current = snapshot?.agent;
  if (current?.provider || agent.provider) candidates.push({ provider: current?.provider ?? agent.provider, model: current?.runtimeInfo?.model ?? current?.model ?? undefined });
  return candidates.filter((entry, index, list) => list.findIndex(other => other.provider === entry.provider && other.model === entry.model) === index);
}

async function fetchFirstPrompt(
  paseo: PaseoApi,
  agentId: string,
  fallback: string,
): Promise<string> {
  try {
    const payload = (await paseo.agents.ref(agentId).timeline.refetch()) as {
      items?: Array<{ type: string; text?: string }>;
    };
    const first = payload.items?.find(
      (item) => item.type === "user_message" && typeof item.text === "string" && item.text.trim(),
    );
    if (first?.text) return first.text.trim().slice(0, PROMPT_SOURCE_MAX_CHARS);
  } catch {
    // Timeline may not be ready yet; the provisional title is a fine seed.
  }
  return fallback;
}

function extractTitle(text: string | null): string | null {
  if (!text) return null;
  const cleaned = text.trim();
  try {
    const parsed = JSON.parse(cleaned) as { title?: unknown };
    if (typeof parsed.title === "string" && parsed.title.trim()) return parsed.title.trim();
  } catch {
    // Not JSON; fall through to pattern extraction.
  }
  const match = cleaned.match(/"title"\s*:\s*"([^"]+)"/);
  if (match) return match[1].trim();
  const line = cleaned
    .split(/\r?\n/)
    .map((entry) => entry.trim())
    .find(Boolean);
  return line ? line.replace(/^["'`\s]+|["'`\s]+$/g, "") || null : null;
}

function sanitizeTitle(title: string): string | null {
  const oneLine = title.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE_CHARS).trim();
  return oneLine || null;
}

export async function nameWorkspace(
  paseo: PaseoApi,
  agent: PluginHookAgent,
  createdAt: number,
): Promise<void> {
  const workspaceId = agent.workspaceId;
  if (!workspaceId || agent.title === OUR_AGENT_TITLE) return;
  if (processed.has(workspaceId) || inFlight.has(workspaceId)) return;

  inFlight.add(workspaceId);
  try {
    // The provisional title can arrive only on the agent snapshot.
    const provisional = agent.title ?? (await paseo.agents.ref(agent.id).refresh())?.agent.title ?? null;
    if (!provisional) return;
    console.log(
      `[mypaseo:title] agent.created: id=${agent.id} workspaceId=${workspaceId} title=${provisional}`,
    );
    const settings = (await readSettings()).titleStyle;
    if (!settings.enabled) return;
    if (matchesWorkspace(settings.excludeSessionRegex, agent.id) || matchesMetadata(settings.excludeMetadataRegex, agent.metadata ?? {})) {
      console.log(`[mypaseo:title] skipped agent ${agent.id} matched exclusion rule`);
      return;
    }
    const ws = paseo.workspaces.ref(workspaceId);
    const titleAtStart = (await ws.refresh())?.name ?? null;

    const models = await resolveModels(paseo, settings.model, agent);
    if (!models.length) {
      console.log(
        "[mypaseo:title] no model: settings.model is empty and agents.metadataGeneration.providers is unset",
      );
      return;
    }

    const source = await fetchFirstPrompt(paseo, agent.id, provisional);
    const promptText = [
      "根据下面的用户请求，为这个编码会话生成一个标题。",
      "",
      settings.instructions,
      "",
      "用户请求：",
      '"""',
      source,
      '"""',
      "",
      '只返回 JSON，格式：{"title": "…"}，不要输出其他内容。',
    ].join("\n");

    let lastMessage: string | null = null;
    for (const model of models) {
      try {
        const handle = await paseo.workspaces.ref(workspaceId).agents.create({
          config: {
            provider: model.provider + (model.model ? `/${model.model}` : ""),
            ...(model.thinkingOptionId ? { thinkingOptionId: model.thinkingOptionId } : {}),
          },
          title: OUR_AGENT_TITLE,
          prompt: promptText,
          labels: { "paseo.parent-agent-id": agent.id },
        });
        try {
          const result = await handle.waitForFinish(GENERATE_TIMEOUT_MS);
          if (result.status === "idle" && sanitizeTitle(extractTitle(result.lastMessage) ?? "")) {
            lastMessage = result.lastMessage;
            break;
          }
          console.log(`[mypaseo:title] generation ended with status ${result.status}${result.error ? `: ${result.error}` : ""}`);
        } finally {
          await handle.archive().catch(error => console.log(`[mypaseo:title] archiving generator failed: ${String(error)}`));
        }
      } catch (error) {
        console.log(`[mypaseo:title] model ${model.provider} failed: ${String(error)}`);
      }
    }

    const generated = sanitizeTitle(extractTitle(lastMessage) ?? "");
    if (!generated) {
      console.log("[mypaseo:title] model returned no usable title");
      return;
    }

    const current = (await ws.refresh())?.name ?? null;
    if (current === generated) {
      processed.add(workspaceId);
      return;
    }
    const unchanged =
      current === titleAtStart ||
      current === provisional ||
      current === ourTitles.get(workspaceId);
    const builtInLanded = Date.now() - createdAt < BUILTIN_WINDOW_MS;
    if (!unchanged && !builtInLanded) {
      console.log(`[mypaseo:title] workspace renamed by user ("${current}"), skipping`);
      return;
    }

    await ws.setTitle(generated);
    ourTitles.set(workspaceId, generated);
    processed.add(workspaceId);
    console.log(`[mypaseo:title] "${current ?? "(untitled)"}" -> "${generated}"`);
  } catch (error) {
    console.log(`[mypaseo:title] failed: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    inFlight.delete(workspaceId);
  }
}
