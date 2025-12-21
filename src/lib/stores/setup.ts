import { writable } from 'svelte/store';
import { hasAnyApiKey } from '$lib/auth/storage';

export interface SetupState {
  isConfigured: boolean;
  isLoading: boolean;
  error: string | null;
}

function createSetupStore() {
  const { subscribe, set, update } = writable<SetupState>({
    isConfigured: false,
    isLoading: true,
    error: null,
  });

  return {
    subscribe,

    async checkConfiguration() {
      update(state => ({ ...state, isLoading: true, error: null }));

      try {
        const configured = await hasAnyApiKey();
        update(state => ({
          ...state,
          isConfigured: configured,
          isLoading: false,
        }));
        return configured;
      } catch (error) {
        update(state => ({
          ...state,
          isLoading: false,
          error: error instanceof Error ? error.message : 'Failed to check configuration',
        }));
        return false;
      }
    },

    setConfigured(configured: boolean) {
      update(state => ({ ...state, isConfigured: configured }));
    },
  };
}

export const setupStore = createSetupStore();
