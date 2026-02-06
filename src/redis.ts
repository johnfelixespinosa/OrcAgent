import { Redis } from 'ioredis';

// Singleton Redis client
let redisClient: Redis | null = null;

export function getRedis(): Redis {
  if (!redisClient) {
    redisClient = new Redis({
      host: '127.0.0.1',
      port: 6379,
      maxRetriesPerRequest: 3,
      retryStrategy(times: number) {
        const delay = Math.min(times * 100, 3000);
        return delay;
      }
    });

    redisClient.on('error', (err: Error) => {
      console.error('[Redis] Connection error:', err.message);
    });

    redisClient.on('connect', () => {
      console.log('[Redis] Connected to 127.0.0.1:6379');
    });
  }

  return redisClient;
}

export async function closeRedis(): Promise<void> {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
  }
}

// Agent state management
export const AGENT_STATES_KEY = 'agent:states';

export async function setAgentState(role: string, state: 'idle' | 'busy'): Promise<void> {
  const redis = getRedis();
  await redis.hset(AGENT_STATES_KEY, role, state);
}

export async function getAgentState(role: string): Promise<string | null> {
  const redis = getRedis();
  return redis.hget(AGENT_STATES_KEY, role);
}

export async function getAllAgentStates(): Promise<Record<string, string>> {
  const redis = getRedis();
  return redis.hgetall(AGENT_STATES_KEY);
}

// Agent metadata
export function agentMetadataKey(role: string): string {
  return `agent:${role}`;
}

export interface AgentMetadata {
  sessionId: string;
  cwd: string;
  registeredAt: string;
}

export async function setAgentMetadata(role: string, metadata: AgentMetadata): Promise<void> {
  const redis = getRedis();
  await redis.hset(agentMetadataKey(role), {
    sessionId: metadata.sessionId,
    cwd: metadata.cwd,
    registeredAt: metadata.registeredAt
  });
}

export async function getAgentMetadata(role: string): Promise<AgentMetadata | null> {
  const redis = getRedis();
  const data = await redis.hgetall(agentMetadataKey(role));
  if (!data.sessionId) return null;
  return {
    sessionId: data.sessionId,
    cwd: data.cwd,
    registeredAt: data.registeredAt
  };
}

// Task queue management
export function queueKey(role: string): string {
  return `queue:${role}`;
}

export interface TaskMessage {
  uuid: string;
  from: string;
  file: string;
  instruction: string;
  git: {
    branch: string;
    worktree: string | null;
    cwd: string;
  };
  timestamp: number;
}

export async function pushTask(role: string, task: TaskMessage): Promise<void> {
  const redis = getRedis();
  await redis.rpush(queueKey(role), JSON.stringify(task));
}

export async function popTask(role: string, timeout: number = 0): Promise<TaskMessage | null> {
  const redis = getRedis();
  const result = await redis.blpop(queueKey(role), timeout);
  if (!result) return null;
  return JSON.parse(result[1]) as TaskMessage;
}

export async function getQueueLength(role: string): Promise<number> {
  const redis = getRedis();
  return redis.llen(queueKey(role));
}
