<script lang="ts">
  import { recordingStore, type RecordingState } from '$lib/stores/recording';

  interface Props {
    onStart?: () => void;
    onStop?: () => void;
    disabled?: boolean;
  }

  let { onStart, onStop, disabled = false }: Props = $props();

  let isPressed = $state(false);
  let recordingState = $state<RecordingState>('idle');
  let audioLevel = $state(0);

  $effect(() => {
    const unsubscribe = recordingStore.subscribe(($store) => {
      recordingState = $store.state;
      audioLevel = $store.audioLevel;
    });
    return unsubscribe;
  });

  function handlePressStart() {
    if (disabled || recordingState === 'processing') return;
    isPressed = true;
    onStart?.();
  }

  function handlePressEnd() {
    if (!isPressed) return;
    isPressed = false;
    onStop?.();
  }

  function handlePointerLeave() {
    if (isPressed) {
      isPressed = false;
      onStop?.();
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      handlePressStart();
    }
  }

  function handleKeyUp(event: KeyboardEvent) {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      handlePressEnd();
    }
  }
</script>

<div class="push-to-talk-container">
  <button
    class="push-to-talk-button"
    class:active={isPressed}
    class:recording={recordingState === 'recording'}
    class:processing={recordingState === 'processing'}
    class:disabled={disabled}
    type="button"
    onpointerdown={handlePressStart}
    onpointerup={handlePressEnd}
    onpointerleave={handlePointerLeave}
    onkeydown={handleKeyDown}
    onkeyup={handleKeyUp}
    {disabled}
    aria-label="Push to talk"
  >
    <div class="button-content">
      {#if recordingState === 'processing'}
        <div class="spinner"></div>
        <span class="button-text">Processing...</span>
      {:else if recordingState === 'recording'}
        <div class="pulse-ring" style="opacity: {audioLevel / 100}"></div>
        <svg class="mic-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M12 19v4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M8 23h8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span class="button-text">Release to stop</span>
      {:else}
        <svg class="mic-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M12 19v4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M8 23h8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span class="button-text">Hold to speak</span>
      {/if}
    </div>
  </button>

  {#if recordingState === 'recording'}
    <div class="audio-level-bar">
      <div class="audio-level-fill" style="width: {audioLevel}%"></div>
    </div>
  {/if}
</div>

<style>
  .push-to-talk-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    width: 100%;
  }

  .push-to-talk-button {
    position: relative;
    width: 180px;
    height: 180px;
    border-radius: 50%;
    border: 4px solid var(--color-border, #cbd5e1);
    background: var(--color-bg-secondary, #ffffff);
    cursor: pointer;
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    box-shadow: var(--shadow-md, 0 4px 6px -1px rgba(0, 0, 0, 0.1));
    outline: none;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .push-to-talk-button:hover:not(.disabled):not(.processing) {
    border-color: var(--color-accent, #3b82f6);
    transform: scale(1.05);
    box-shadow: var(--shadow-lg, 0 10px 15px -3px rgba(0, 0, 0, 0.1));
  }

  .push-to-talk-button.active,
  .push-to-talk-button.recording {
    background: var(--color-accent, #3b82f6);
    border-color: var(--color-accent-hover, #2563eb);
    transform: scale(0.95);
  }

  .push-to-talk-button.processing {
    cursor: wait;
    opacity: 0.7;
  }

  .push-to-talk-button.disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }

  .button-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
    position: relative;
  }

  .pulse-ring {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 160px;
    height: 160px;
    border-radius: 50%;
    border: 4px solid rgba(59, 130, 246, 0.5); 
    transform: translate(-50%, -50%) scale(0.8);
    transform-origin: center;
    animation: pulse 1.5s ease-out infinite;
    pointer-events: none;
  }

  @keyframes pulse {
    0% {
      transform: translate(-50%, -50%) scale(0.8);
      opacity: 1;
    }
    100% {
      transform: translate(-50%, -50%) scale(1.2);
      opacity: 0;
    }
  }

  .mic-icon {
    width: 48px;
    height: 48px;
    color: var(--color-text-primary, #1e293b);
    transition: color 0.2s;
  }

  .push-to-talk-button.active .mic-icon,
  .push-to-talk-button.recording .mic-icon {
    color: white;
  }

  .button-text {
    font-size: 14px;
    font-weight: 500;
    color: var(--color-text-secondary, #475569);
    transition: color 0.2s;
    text-align: center;
  }

  .push-to-talk-button.active .button-text,
  .push-to-talk-button.recording .button-text {
    color: white;
  }

  .spinner {
    width: 32px;
    height: 32px;
    border: 3px solid rgba(59, 130, 246, 0.3);
    border-top-color: var(--color-accent, #3b82f6);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .audio-level-bar {
    width: 100%;
    max-width: 280px;
    height: 8px;
    background: var(--color-bg-tertiary, #e6f2ff);
    border-radius: 4px;
    overflow: hidden;
    border: 1px solid var(--color-border-light, #e2e8f0);
  }

  .audio-level-fill {
    height: 100%;
    background: linear-gradient(90deg, var(--color-success, #10b981), var(--color-accent, #3b82f6));
    transition: width 0.1s ease-out;
    border-radius: 4px;
  }
</style>
