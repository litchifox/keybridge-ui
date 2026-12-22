import type { AuthAdapter } from '../adapter'

export interface MockPersona {
  id: string
  username: string
  displayName: string
  permissions: string[]
}

export interface MockAdapterController {
  readonly adapter: AuthAdapter
  getPersona(): MockPersona
  setPersona(personaId: string): void
  getPersonas(): MockPersona[]
  isAuthenticated(): boolean
  signIn(): void
  expireSession(): void
  subscribe(listener: () => void): () => void
}

export function createMockAdapter(options: {
  personas: MockPersona[]
  initialPersonaId?: string
}): MockAdapterController {
  if (options.personas.length === 0) {
    throw new Error('MockAdapter requires at least one persona')
  }
  let current =
    options.personas.find((item) => item.id === options.initialPersonaId) ??
    options.personas[0]!
  let authenticated = true
  const listeners = new Set<() => void>()

  function notify() {
    for (const listener of listeners) listener()
  }

  const adapter: AuthAdapter = {
    mode: 'mock',
    credentialsMode: 'same-origin',

    async init() {
      // Ready immediately in memory.
    },

    async applyRequestHeaders(headers) {
      if (authenticated) {
        headers.set('Authorization', `Bearer mock-jwt.${current.id}`)
        headers.set('X-Mock-Persona', current.id)
      }
    },

    async handleUnauthorized() {
      if (authenticated) {
        authenticated = false
        notify()
      }
      return 'redirecting'
    },

    async logout() {
      if (authenticated) {
        authenticated = false
        notify()
      }
    },
  }

  return {
    adapter,
    getPersona: () => current,
    setPersona(personaId) {
      const found = options.personas.find((item) => item.id === personaId)
      if (!found) return
      current = found
      authenticated = true
      notify()
    },
    getPersonas: () => options.personas,
    isAuthenticated: () => authenticated,
    signIn() {
      if (!authenticated) {
        authenticated = true
        notify()
      }
    },
    expireSession() {
      if (authenticated) {
        authenticated = false
        notify()
      }
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
