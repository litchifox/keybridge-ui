import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@keybridge/auth-client'
import type {
  CreatePolicyRequest,
  PolicyItem,
  PolicyPage,
  PolicyQueryParams,
} from '../types'

export function usePolicyList(apiBase: string, params: PolicyQueryParams) {
  const { http } = useAuth()
  return useQuery({
    queryKey: ['demo', 'policies', params],
    queryFn: ({ signal }) => {
      const query = new URLSearchParams({
        page: String(params.page),
        pageSize: String(params.pageSize),
      })
      if (params.keyword) query.set('keyword', params.keyword)
      if (params.status) query.set('status', params.status)
      return http.request<PolicyPage>(`${apiBase}/policies?${query}`, {
        signal,
      })
    },
  })
}

export function useCreatePolicy(apiBase: string) {
  const { http } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreatePolicyRequest) =>
      http.request<PolicyItem>(`${apiBase}/policies`, {
        method: 'POST',
        body: payload,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['demo', 'policies'] })
    },
  })
}

export function useExportPolicies(apiBase: string) {
  const { http } = useAuth()
  return useMutation({
    mutationFn: () =>
      http.request<Blob>(`${apiBase}/policies/export`, {
        mode: 'blob',
      }),
  })
}
