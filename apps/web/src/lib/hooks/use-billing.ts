'use client';

import { useQuery, useMutation } from '@tanstack/react-query';
import { useAuth } from '@clerk/nextjs';
import { api } from '@/lib/api/client';
import type { PlanType } from '@clawdbot/types';

export function useBillingOverview() {
  const { getToken } = useAuth();

  return useQuery({
    queryKey: ['billing', 'overview'],
    queryFn: async () => {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');
      const response = await api.getBillingOverview(token);
      return response.data;
    },
  });
}

export function useCreateCheckout() {
  const { getToken } = useAuth();

  return useMutation({
    mutationFn: async (plan: PlanType) => {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');

      const successUrl = `${window.location.origin}/deploy/progress?checkout=success&plan=${plan}&session_id={CHECKOUT_SESSION_ID}`;
      const cancelUrl = `${window.location.origin}/deploy?checkout=canceled`;

      const response = await api.createCheckout(plan, successUrl, cancelUrl, token);
      return response.data;
    },
    onSuccess: (data) => {
      if (data?.url) {
        window.location.href = data.url;
      }
    },
  });
}

export function useCreatePortalSession() {
  const { getToken } = useAuth();

  return useMutation({
    mutationFn: async () => {
      const token = await getToken();
      if (!token) throw new Error('Not authenticated');

      const returnUrl = `${window.location.origin}/dashboard/billing`;

      const response = await api.createPortalSession(returnUrl, token);
      return response.data;
    },
    onSuccess: (data) => {
      if (data?.url) {
        window.location.href = data.url;
      }
    },
  });
}
