<script lang="ts">
  import { recordingStore } from '$lib/stores/recording';
  import { onMount } from 'svelte';

  interface Props {
    onCopy?: () => void;
    onClear?: () => void;
  }

  let { onCopy, onClear }: Props = $props();

  let currentTranscript = $state($recordingStore.currentTranscript);
  let interimTranscript = $state($recordingStore.interimTranscript);
  let state = $state($recordingStore.state);
  let error = $state($recordingStore.error);
  let segments = $state($recordingStore.segments);

  let transcriptContainer: HTMLDivElement;
  let copySuccess = $state(false);

  $effect(() => {
    currentTranscript = $recordingStore.currentTranscript;
    interimTranscript = $recordingStore.interimTranscript;
    state = $recordingStore.state;
    error = $recordingStore.error;
    segments = $recordingStore.segments;
  });

  $effect(() => {
    if (transcriptContainer && (currentTranscript || interimTranscript)) {
      transcriptContainer.scrollTop = transcriptContainer.scrollHeight;
    }
  });

  async function handleCopy() {
    const success = await recordingStore.copyToClipboard();
    if (success) {
      copySuccess = true;
      onCopy?.();
      setTimeout(() => {
        copySuccess = false;
      }, 2000);
    }
  }

  function handleClear() {
    recordingStore.resetRecording();
    onClear?.();
  }
</script>

<div class="transcription-display">
  <div class="display-header">
    <h3>Transcription</h3>
    <div class="header-actions">
      {#if currentTranscript}
        <button class="action-button" onclick={handleCopy} title="Copy to clipboard">
          {#if copySuccess}
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path d="M20 6L9 17l-5-5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            Copied!
          {:else}
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            Copy
          {/if}
        </button>
        <button class="action-button" onclick={handleClear} title="Clear transcription">
          <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path d="M3 6h18" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          Clear
        </button>
      {/if}
    </div>
  </div>

  <div class="transcript-container" bind:this={transcriptContainer}>
    {#if error}
      <div class="error-message">
        <svg class="error-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <circle cx="12" cy="12" r="10" stroke-width="2"/>
          <path d="M12 8v4" stroke-width="2" stroke-linecap="round"/>
          <path d="M12 16h.01" stroke-width="2" stroke-linecap="round"/>
        </svg>
        <span>{error}</span>
      </div>
    {:else if !currentTranscript && !interimTranscript}
      <div class="empty-state">
        <svg class="empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M12 19v4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M8 23h8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <p>Hold the button and start speaking</p>
        <p class="empty-subtext">Your transcription will appear here</p>
      </div>
    {:else}
      <div class="transcript-content">
        {#if currentTranscript}
          <p class="final-transcript">{currentTranscript}</p>
        {/if}
        {#if interimTranscript}
          <p class="interim-transcript">{interimTranscript}</p>
        {/if}
      </div>
    {/if}
  </div>

  {#if segments.length > 0}
    <div class="transcript-stats">
      <div class="stat">
        <span class="stat-label">Words:</span>
        <span class="stat-value">{currentTranscript.split(' ').filter(w => w.length > 0).length}</span>
      </div>
      <div class="stat">
        <span class="stat-label">Segments:</span>
        <span class="stat-value">{segments.length}</span>
      </div>
      {#if segments.length > 0}
        <div class="stat">
          <span class="stat-label">Confidence:</span>
          <span class="stat-value">
            {Math.round((segments.reduce((sum, s) => sum + s.confidence, 0) / segments.length) * 100)}%
          </span>
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .transcription-display {
    background: var(--color-bg-secondary, #ffffff);
    border: 1px solid var(--color-border, #cbd5e1);
    border-radius: 12px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    width: 100%;
    box-shadow: var(--shadow-md, 0 4px 6px -1px rgba(0, 0, 0, 0.1));
  }

  .display-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 20px;
    background: var(--color-bg-tertiary, #e6f2ff);
    border-bottom: 1px solid var(--color-border-light, #e2e8f0);
  }

  .display-header h3 {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: var(--color-text-primary, #1e293b);
  }

  .header-actions {
    display: flex;
    gap: 8px;
  }

  .action-button {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    background: var(--color-bg-secondary, #ffffff);
    border: 1px solid var(--color-border, #cbd5e1);
    border-radius: 6px;
    font-size: 13px;
    font-weight: 500;
    color: var(--color-text-secondary, #475569);
    cursor: pointer;
    transition: all 0.2s;
  }

  .action-button:hover {
    background: var(--color-accent-light, #dbeafe);
    border-color: var(--color-accent, #3b82f6);
    color: var(--color-accent, #3b82f6);
  }

  .action-button .icon {
    width: 16px;
    height: 16px;
  }

  .transcript-container {
    flex: 1;
    padding: 20px;
    min-height: 200px;
    max-height: 400px;
    overflow-y: auto;
    overflow-x: hidden;
  }

  .transcript-content {
    line-height: 1.8;
  }

  .final-transcript {
    margin: 0 0 12px;
    font-size: 15px;
    color: var(--color-text-primary, #1e293b);
    white-space: pre-wrap;
    word-wrap: break-word;
  }

  .interim-transcript {
    margin: 0;
    font-size: 15px;
    color: var(--color-text-secondary, #475569);
    font-style: italic;
    opacity: 0.7;
    white-space: pre-wrap;
    word-wrap: break-word;
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100%;
    text-align: center;
    color: var(--color-text-tertiary, #64748b);
  }

  .empty-icon {
    width: 64px;
    height: 64px;
    color: var(--color-border, #cbd5e1);
    margin-bottom: 16px;
  }

  .empty-state p {
    margin: 0;
    font-size: 15px;
  }

  .empty-subtext {
    font-size: 13px;
    margin-top: 8px;
    color: var(--color-text-tertiary, #64748b);
  }

  .error-message {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 16px;
    background: var(--color-error-bg, #fee2e2);
    border: 1px solid var(--color-error, #ef4444);
    border-radius: 8px;
    color: var(--color-error, #ef4444);
  }

  .error-icon {
    width: 24px;
    height: 24px;
    flex-shrink: 0;
  }

  .transcript-stats {
    display: flex;
    gap: 24px;
    padding: 12px 20px;
    background: var(--color-bg-tertiary, #e6f2ff);
    border-top: 1px solid var(--color-border-light, #e2e8f0);
  }

  .stat {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .stat-label {
    font-size: 13px;
    color: var(--color-text-secondary, #475569);
  }

  .stat-value {
    font-size: 13px;
    font-weight: 600;
    color: var(--color-text-primary, #1e293b);
  }

  .transcript-container::-webkit-scrollbar {
    width: 8px;
  }

  .transcript-container::-webkit-scrollbar-track {
    background: var(--color-bg-tertiary, #e6f2ff);
  }

  .transcript-container::-webkit-scrollbar-thumb {
    background: var(--color-border, #cbd5e1);
    border-radius: 4px;
  }

  .transcript-container::-webkit-scrollbar-thumb:hover {
    background: var(--color-accent, #3b82f6);
  }
</style>
