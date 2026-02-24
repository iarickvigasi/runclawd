/**
 * Generates the OpenClaw configuration object (openclaw.json) for a user's VPS.
 *
 * This config is pushed via the phone-home daemon at VPS assignment time.
 * It configures memory search, persona, sessions, and agent defaults.
 *
 * IMPORTANT: This object MUST NOT contain any API keys, tokens, or secrets.
 * LLM keys are isolated in /etc/shikigami/openclaw.env (SECR-05).
 * The gatewayToken is passed separately and written to openclaw.json by the daemon.
 */

export interface OpenclawConfigParams {
  shikigamiName: string;
  gatewayToken: string;
}

export function generateOpenclawConfig(
  params: OpenclawConfigParams,
): Record<string, unknown> {
  return {
    gateway: {
      mode: 'local',
      port: 18789,
      bind: 'loopback',
      auth: {
        mode: 'token',
        token: params.gatewayToken,
      },
      controlUi: {
        enabled: false,
      },
    },
    agents: {
      defaults: {
        workspace: '/home/shikigami/workspace',
        model: {
          primary: 'anthropic/claude-sonnet-4-5',
          fallbacks: ['openai/gpt-4o'],
        },
        contextTokens: 200000,
        maxConcurrent: 1,
        sandbox: { mode: 'off' },
        memorySearch: {
          enabled: true,
          provider: 'openai',
          model: 'text-embedding-3-small',
          sync: { watch: true },
          query: {
            hybrid: {
              enabled: true,
              vectorWeight: 0.7,
              textWeight: 0.3,
              temporalDecay: {
                enabled: true,
                halfLifeDays: 30,
              },
            },
          },
          store: {
            vector: { enabled: true },
            cache: { enabled: true, maxEntries: 50000 },
          },
        },
        compaction: {
          reserveTokensFloor: 20000,
          memoryFlush: {
            enabled: true,
            softThresholdTokens: 4000,
          },
        },
      },
      list: [
        {
          id: 'main',
          default: true,
          name: params.shikigamiName,
          identity: {
            name: params.shikigamiName,
            theme: 'spirit',
          },
        },
      ],
    },
    session: {
      scope: 'per-sender',
      dmScope: 'main',
      reset: {
        mode: 'idle',
        idleMinutes: 120,
      },
    },
    channels: {
      telegram: { enabled: false },
      whatsapp: { enabled: false },
    },
    tools: {
      profile: 'coding',
      allow: ['memory_search', 'memory_get'],
      exec: {
        timeoutSec: 300,
      },
    },
    messages: {
      queue: {
        mode: 'collect',
        debounceMs: 1000,
      },
    },
    logging: {
      level: 'info',
      consoleStyle: 'json',
    },
  };
}
