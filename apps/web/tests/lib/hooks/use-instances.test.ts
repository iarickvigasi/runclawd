import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import {
  useInstances,
  useInstance,
  useCreateInstance,
  useDeleteInstance,
  useStartInstance,
  useStopInstance,
  useRestartInstance,
  useInstanceActivity,
} from '@/lib/hooks/use-instances';

// Mock the API client
vi.mock('@/lib/api/client', () => ({
  api: {
    getInstances: vi.fn(),
    getInstance: vi.fn(),
    createInstance: vi.fn(),
    deleteInstance: vi.fn(),
    startInstance: vi.fn(),
    stopInstance: vi.fn(),
    restartInstance: vi.fn(),
    getInstanceActivity: vi.fn(),
    admin: {},
  },
}));

import { api } from '@/lib/api/client';

const mockApi = api as unknown as { [K in keyof typeof api]: ReturnType<typeof vi.fn> };

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);
  Wrapper.displayName = 'QueryWrapper';
  return Wrapper;
}

describe('useInstances', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches instances with auth token', async () => {
    const instances = [{ id: 'inst_1' }, { id: 'inst_2' }];
    mockApi.getInstances.mockResolvedValue({ success: true, data: instances });

    const { result } = renderHook(() => useInstances(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(instances);
    expect(mockApi.getInstances).toHaveBeenCalledWith('mock_token');
  });

  it('uses instances query key', async () => {
    mockApi.getInstances.mockResolvedValue({ success: true, data: [] });

    const { result } = renderHook(() => useInstances(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });
});

describe('useInstance', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches single instance by id', async () => {
    const instance = { id: 'inst_1', status: 'running' };
    mockApi.getInstance.mockResolvedValue({ success: true, data: instance });

    const { result } = renderHook(() => useInstance('inst_1'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(instance);
    expect(mockApi.getInstance).toHaveBeenCalledWith('inst_1', 'mock_token');
  });
});

describe('useCreateInstance', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates instance with plan', async () => {
    const newInstance = { id: 'inst_new', plan: 'starter' };
    mockApi.createInstance.mockResolvedValue({ success: true, data: newInstance });

    const { result } = renderHook(() => useCreateInstance(), {
      wrapper: createWrapper(),
    });

    result.current.mutate('starter' as any);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockApi.createInstance).toHaveBeenCalledWith('starter', 'mock_token');
  });
});

describe('useDeleteInstance', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deletes instance by id', async () => {
    mockApi.deleteInstance.mockResolvedValue({ success: true, data: { message: 'deleted' } });

    const { result } = renderHook(() => useDeleteInstance(), {
      wrapper: createWrapper(),
    });

    result.current.mutate('inst_1');

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockApi.deleteInstance).toHaveBeenCalledWith('inst_1', 'mock_token');
  });
});

describe('useStartInstance', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('starts instance by id', async () => {
    mockApi.startInstance.mockResolvedValue({ success: true, data: { message: 'starting' } });

    const { result } = renderHook(() => useStartInstance(), {
      wrapper: createWrapper(),
    });

    result.current.mutate('inst_1');

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockApi.startInstance).toHaveBeenCalledWith('inst_1', 'mock_token');
  });
});

describe('useStopInstance', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('stops instance by id', async () => {
    mockApi.stopInstance.mockResolvedValue({ success: true, data: { message: 'stopping' } });

    const { result } = renderHook(() => useStopInstance(), {
      wrapper: createWrapper(),
    });

    result.current.mutate('inst_1');

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockApi.stopInstance).toHaveBeenCalledWith('inst_1', 'mock_token');
  });
});

describe('useRestartInstance', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('restarts instance by id', async () => {
    mockApi.restartInstance.mockResolvedValue({
      success: true,
      data: { message: 'restarting' },
    });

    const { result } = renderHook(() => useRestartInstance(), {
      wrapper: createWrapper(),
    });

    result.current.mutate('inst_1');

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(mockApi.restartInstance).toHaveBeenCalledWith('inst_1', 'mock_token');
  });
});

describe('useInstanceActivity', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches activity for instance', async () => {
    const activity = [{ id: 'log_1', action: 'instance.created' }];
    mockApi.getInstanceActivity.mockResolvedValue({ success: true, data: activity });

    const { result } = renderHook(() => useInstanceActivity('inst_1'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(activity);
    expect(mockApi.getInstanceActivity).toHaveBeenCalledWith('inst_1', 'mock_token');
  });
});
