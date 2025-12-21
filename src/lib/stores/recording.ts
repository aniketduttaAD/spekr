import { writable } from 'svelte/store';
import { copyToClipboard } from '$lib/utils/clipboard';

export type RecordingState = 'idle' | 'recording' | 'processing' | 'complete' | 'error';

export interface RecordingStore {
  state: RecordingState;
  currentTranscript: string;
  interimTranscript: string;
  error: string | null;
  isProcessing: boolean;
  audioLevel: number;
}

const initialState: RecordingStore = {
  state: 'idle',
  currentTranscript: '',
  interimTranscript: '',
  error: null,
  isProcessing: false,
  audioLevel: 0
};

function createRecordingStore() {
  const { subscribe, set, update } = writable<RecordingStore>(initialState);

  return {
    subscribe,

    startRecording: () => {
      update(state => ({
        ...state,
        state: 'recording',
        currentTranscript: '',
        interimTranscript: '',
        error: null,
        isProcessing: false
      }));
    },

    stopRecording: () => {
      update(state => ({
        ...state,
        state: 'processing',
        isProcessing: true,
        interimTranscript: ''
      }));
    },

    completeRecording: () => {
      update(state => ({
        ...state,
        state: 'complete',
        isProcessing: false
      }));
    },

    resetRecording: () => {
      set(initialState);
    },

    setError: (error: string) => {
      update(state => ({
        ...state,
        state: 'error',
        error,
        isProcessing: false
      }));
    },

    clearError: () => {
      update(state => ({
        ...state,
        error: null
      }));
    },

    addTranscript: (text: string, confidence: number, isFinal: boolean) => {
      update(state => {
        if (isFinal) {
          const updatedTranscript = state.currentTranscript
            ? `${state.currentTranscript} ${text}`
            : text;

          return {
            ...state,
            currentTranscript: updatedTranscript,
            interimTranscript: ''
          };
        } else {
          return {
            ...state,
            interimTranscript: text
          };
        }
      });
    },

    setAudioLevel: (level: number) => {
      update(state => ({
        ...state,
        audioLevel: Math.max(0, Math.min(100, level))
      }));
    },

    getFullTranscript: (): string => {
      let fullTranscript = '';
      const unsubscribe = subscribe(state => {
        fullTranscript = state.currentTranscript;
      });
      unsubscribe();
      return fullTranscript;
    },

    copyToClipboard: async (): Promise<boolean> => {
      try {
        let text = '';
        const unsubscribe = subscribe(state => {
          text = state.currentTranscript;
        });
        unsubscribe();

        return await copyToClipboard(text);
      } catch {
        return false;
      }
    }
  };
}

export const recordingStore = createRecordingStore();
