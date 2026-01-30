'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@clerk/nextjs';
import { api } from '@/lib/api/client';
import type { Instance, PlanType } from '@clawdbot/types';

export function useInstances() {
  const { getToken } = useAuth();

  return useQuery({
    queryKey: ['instances'],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      const response = await api.getInstances(token);
      return response.data as Instance[];
    },
    refetchInterval: (query) => {
      const instances = query.state.data;
      // Poll more frequently when any instance is transitioning
      const hasTransitioning = instances?.some(
        (i) =>
          i.status === 'provisioning' ||
          i.status === 'starting' ||
          i.status === 'stopping' ||
          i.status === 'deprovisioning'
      );
      return hasTransitioning ? 3000 : 30000;
    },
  });
}

export function useInstance(id: string) {
  const { getToken } = useAuth();

  return useQuery({
    queryKey: ['instances', id],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      const response = await api.getInstance(id, token);
      return response.data as Instance;
    },
    refetchInterval: (query) => {
      const instance = query.state.data;
      // Poll more frequently during transitions
      if (
        instance?.status === 'provisioning' ||
        instance?.status === 'starting' ||
        instance?.status === 'stopping'
      ) {
        return 3000;
      }
      return 30000;
    },
  });
}

export function useCreateInstance() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (plan: PlanType) => {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      const response = await api.createInstance(plan, token);
      return response.data as Instance;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['instances'] });
    },
  });
}

export function useRetryInstance() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      await api.retryInstance(id, token);
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['instances', id] });
      queryClient.invalidateQueries({ queryKey: ['instances'] });
    },
  });
}

export function useDeleteInstance() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      await api.deleteInstance(id, token);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['instances'] });
    },
  });
}

export function useStartInstance() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      await api.startInstance(id, token);
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['instances', id] });
      queryClient.invalidateQueries({ queryKey: ['instances'] });
    },
    onError: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['instances', id] });
      queryClient.invalidateQueries({ queryKey: ['instances'] });
    },
  });
}

export function useStopInstance() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      await api.stopInstance(id, token);
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['instances', id] });
      queryClient.invalidateQueries({ queryKey: ['instances'] });
    },
    onError: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['instances', id] });
      queryClient.invalidateQueries({ queryKey: ['instances'] });
    },
  });
}

export function useRestartInstance() {
  const { getToken } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      await api.restartInstance(id, token);
    },
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['instances', id] });
      queryClient.invalidateQueries({ queryKey: ['instances'] });
    },
    onError: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ['instances', id] });
      queryClient.invalidateQueries({ queryKey: ['instances'] });
    },
  });
}

export function useInstanceActivity(id: string) {
  const { getToken } = useAuth();

  return useQuery({
    queryKey: ['instances', id, 'activity'],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      const response = await api.getInstanceActivity(id, token);
      return response.data;
    },
  });
}
