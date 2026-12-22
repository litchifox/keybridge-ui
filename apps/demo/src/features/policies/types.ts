import type { components } from '../../generated/demo'

export type PolicyItem = components['schemas']['PolicyItem']
export type PolicyPage = components['schemas']['PolicyPage']
export type CreatePolicyRequest = components['schemas']['CreatePolicyRequest']

export interface PolicyQueryParams {
  keyword: string
  status: string
  page: number
  pageSize: number
}
