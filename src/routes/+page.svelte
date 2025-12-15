<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { goto } from '$app/navigation';
  import { setupStore } from '$lib/stores/setup';
  import { recordingStore } from '$lib/stores/recording';
  import { AudioCaptureService, convertFloat32ToInt16 } from '$lib/services/audio';
  import { transcribePcm16Audio } from '$lib/services/deepgram';
  import { hasAnyApiKey } from '$lib/auth/storage';
  import PushToTalkButton from '$lib/components/PushToTalkButton.svelte';
  import TranscriptionDisplay from '$lib/components/TranscriptionDisplay.svelte';

  let isLoading = $state(true);
  let isConfigured = $state(false);
  let error = $state<string | null>(null);
  let hasAudioPermission = $state(false);
  let isCheckingPermission = $state(false);


  let recordingState = $state($recordingStore.state);
  let audioLevel = $state($recordingStore.audioLevel);
  let connectionStatus = $state<'idle' | 'recording' | 'requesting' | 'done' | 'error'>('idle');
  let chunksSent = $state(0);
  let transcriptsReceived = $state(0);
  let lastTranscriptSnippet = $state('');
  let provider = $state<'deepgram' | 'openai'>('deepgram');
  let showProviderMenu = $state(false);

  $effect(() => {
    recordingState = $recordingStore.state;
    audioLevel = $recordingStore.audioLevel;
  });

  let audioService: AudioCaptureService | null = null;
  let recordedChunks: Float32Array[] = [];

  onMount(async () => {
    const configured = await setupStore.checkConfiguration();
    isConfigured = configured;
    isLoading = false;

    if (!configured) {
      goto('/setup');
      return;
    }

    try {
      audioService = new AudioCaptureService();
      await checkAudioPermission();
    } catch (err) {
      error = err instanceof Error ? err.message : 'Failed to initialize services';
    }
  });

  async function checkAudioPermission() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      error = 'Your browser does not support audio recording. Please use a modern browser like Chrome, Firefox, or Edge.';
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop());
      hasAudioPermission = true;
      error = null;
    } catch (err) {
      hasAudioPermission = false;
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          error = 'Microphone permission denied. Please allow microphone access in your browser settings.';
        } else if (err.name === 'NotFoundError') {
          error = 'No microphone found. Please connect a microphone and refresh the page.';
        } else {
          error = `Microphone access error: ${err.message}`;
        }
      }
    }
  }

  async function requestPermission() {
    isCheckingPermission = true;
    await checkAudioPermission();
    isCheckingPermission = false;
  }

  onDestroy(async () => {
    if (audioService) {
      await audioService.cleanup();
    }

  });

  async function handleStartRecording() {

    const configured = await hasAnyApiKey();
    if (!configured) {
      error = 'You need to configure an API key before using the microphone.';
      goto('/setup');
      return;
    }

    if (!audioService) {
      recordingStore.setError('Services not initialized');
      return;
    }

    if (!hasAudioPermission) {
      recordingStore.setError('Microphone permission required. Please allow access.');
      return;
    }

    try {
      connectionStatus = 'recording';
      chunksSent = 0;
      transcriptsReceived = 0;
      lastTranscriptSnippet = '';
      recordedChunks = [];

      recordingStore.startRecording();
      error = null;

      await audioService.initialize({
        sampleRate: 16000,
        channels: 1,
        bufferSize: 4096
      });

      audioService.onData((audioData) => {

        recordedChunks.push(new Float32Array(audioData));
        chunksSent += 1;


        const sum = audioData.reduce((acc, val) => acc + Math.abs(val), 0);
        const average = sum / audioData.length;
        const normalized = Math.max(0, average - 0.005);
        const level = Math.min(100, normalized * 1500);
        recordingStore.setAudioLevel(level);
      });

      await audioService.start();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to start recording';
      recordingStore.setError(errorMessage);
      error = errorMessage;
    }
  }

  async function handleStopRecording() {
    try {
      recordingStore.stopRecording();

      if (audioService) {
        await audioService.stop();
      }

      connectionStatus = 'requesting';


      const totalLength = recordedChunks.reduce((sum, chunk) => sum + chunk.length, 0);
      const combined = new Float32Array(totalLength);
      let offset = 0;
      for (const chunk of recordedChunks) {
        combined.set(chunk, offset);
        offset += chunk.length;
      }

    const int16 = convertFloat32ToInt16(combined);
    let result = null;

    if (provider === 'deepgram') {
      result = await transcribePcm16Audio(int16, {
        sampleRate: 16000,
        language: 'en-US',
        model: 'nova-2',
        punctuate: true
      });
    } else {
      const { transcribeWithOpenAI } = await import('$lib/services/openai');
      result = await transcribeWithOpenAI(int16, {
        sampleRate: 16000,
        language: 'en',
        model: 'gpt-4o-mini-transcribe'
      });
    }

      if (result && result.transcript) {
        recordingStore.addTranscript(result.transcript, result.confidence, true);
        transcriptsReceived = 1;
        lastTranscriptSnippet = result.transcript.slice(-120);
      }

      recordingStore.completeRecording();
      connectionStatus = 'done';
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to stop recording';
      recordingStore.setError(errorMessage);
      connectionStatus = 'error';
    }
  }
</script>

<main class="container">
  {#if isLoading}
    <div class="loading">
      <div class="spinner"></div>
      <p>Loading...</p>
    </div>
  {:else if isConfigured}
    <div class="main-interface">
      <div class="header">
        <div class="title-group">
          <h1>Spekr</h1>
          <p class="subtitle">Voice-to-Text</p>
        </div>
        <div class="header-actions">
          <div class="provider-dropdown">
            <button
              type="button"
              class="provider-button"
              onclick={() => showProviderMenu = !showProviderMenu}
              title="Select transcription provider"
            >
              <span class="provider-label">
                {provider === 'deepgram' ? 'Deepgram' : 'OpenAI'}
              </span>
              <span class="provider-chevron">▾</span>
            </button>
            {#if showProviderMenu}
              <div class="provider-menu">
                <button
                  type="button"
                  class="provider-option {provider === 'deepgram' ? 'active' : ''}"
                  onclick={() => { provider = 'deepgram'; showProviderMenu = false; }}
                >
                  <span>Deepgram</span>
                  {#if provider === 'deepgram'}
                    <span class="provider-tick">✓</span>
                  {/if}
                </button>
                <button
                  type="button"
                  class="provider-option {provider === 'openai' ? 'active' : ''}"
                  onclick={() => { provider = 'openai'; showProviderMenu = false; }}
                >
                  <span>OpenAI</span>
                  {#if provider === 'openai'}
                    <span class="provider-tick">✓</span>
                  {/if}
                </button>
              </div>
            {/if}
          </div>
          <button class="settings-button" onclick={() => goto('/setup')} title="Settings">
            <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <circle cx="12" cy="12" r="3" stroke-width="2"/>
              <path d="M12 1v6m0 6v6M1 12h6m6 0h6" stroke-width="2" stroke-linecap="round"/>
              <path d="M4.22 4.22l4.24 4.24m7.08 0l4.24-4.24M4.22 19.78l4.24-4.24m7.08 0l4.24 4.24" stroke-width="2" stroke-linecap="round"/>
            </svg>
          </button>
        </div>
      </div>

      {#if error}
        <div class="error-banner">
          <svg class="error-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <circle cx="12" cy="12" r="10" stroke-width="2"/>
            <path d="M12 8v4" stroke-width="2" stroke-linecap="round"/>
            <path d="M12 16h.01" stroke-width="2" stroke-linecap="round"/>
          </svg>
          <span>{error}</span>
        </div>
      {/if}

      {#if !hasAudioPermission}
        <div class="permission-request">
          <svg class="mic-large-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M12 19v4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M8 23h8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <h2>Microphone Access Required</h2>
          <p>Spekr needs access to your microphone to transcribe your voice.</p>
          <button
            class="permission-button"
            onclick={requestPermission}
            disabled={isCheckingPermission}
          >
            {#if isCheckingPermission}
              <div class="small-spinner"></div>
              Checking...
            {:else}
              <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
              Allow Microphone Access
            {/if}
          </button>
        </div>
      {:else}
        <div class="content-area">
          <div class="recording-section">
            <PushToTalkButton
              onStart={handleStartRecording}
              onStop={handleStopRecording}
              disabled={false}
            />
            <p class="instruction-text">
              Hold the button and speak to start transcription
            </p>
            {#if recordingState === 'recording'}
              <p class="recording-status">
                Listening…
                <span
                  class="level-indicator"
                  style={`transform: scale(${0.8 + audioLevel / 200}); opacity: ${0.4 + audioLevel / 200};`}
                ></span>
                <span class="level-value">{Math.round(audioLevel)}%</span>
              </p>
            {:else if recordingState === 'processing'}
              <p class="recording-status">Processing transcription…</p>
            {:else if recordingState === 'complete'}
              <p class="recording-status">Recording complete.</p>
            {/if}
          </div>

          <div class="transcription-section">
            <TranscriptionDisplay />
            <div class="debug-panel">
              <h3>Connection debug</h3>
              <p><strong>Status:</strong> {connectionStatus}</p>
              <p><strong>Audio chunks sent:</strong> {chunksSent}</p>
              <p><strong>Transcripts received:</strong> {transcriptsReceived}</p>
              {#if lastTranscriptSnippet}
                <p class="debug-snippet">
                  <strong>Last transcript:</strong> {lastTranscriptSnippet}
                </p>
              {/if}
            </div>
          </div>
        </div>
      {/if}
    </div>
  {/if}
</main>

<style>
  :global(body) {
    margin: 0;
    padding: 0;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
    background: var(--color-bg-primary, #f0f7ff);
    min-height: 100vh;
    overflow-x: hidden;
  }

  .container {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    box-sizing: border-box;
  }

  .loading {
    text-align: center;
    color: var(--color-text-primary, #1e293b);
  }

  .spinner {
    width: 40px;
    height: 40px;
    border: 3px solid var(--color-border, #cbd5e1);
    border-top-color: var(--color-accent, #3b82f6);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
    margin: 0 auto 16px;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .loading p {
    font-size: 16px;
    margin: 0;
    color: var(--color-text-secondary, #475569);
  }

  .main-interface {
    background: var(--color-bg-secondary, #ffffff);
    border: 1px solid var(--color-border, #e5e7eb);
    border-radius: 16px;
    box-shadow: var(--shadow-lg, 0 10px 15px -3px rgba(0, 0, 0, 0.1));
    max-width: 900px;
    width: 100%;
    max-height: 90vh;
    overflow-y: auto;
    overflow-x: hidden;
    box-sizing: border-box;
  }

  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 24px 32px;
    background: var(--color-bg-tertiary, #e6f2ff);
    border-bottom: 1px solid var(--color-border-light, #e2e8f0);
    border-radius: 16px 16px 0 0;
  }

  .title-group h1 {
    margin: 0;
    font-size: 24px;
    font-weight: 600;
    color: var(--color-text-primary, #1e293b);
  }

  .title-group .subtitle {
    margin: 0;
    font-size: 14px;
    color: var(--color-text-secondary, #475569);
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .provider-dropdown {
    position: relative;
  }

  .provider-button {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    min-width: 130px;
    padding: 6px 10px;
    border-radius: 999px;
    border: 1px solid var(--color-border, #cbd5e1);
    background: var(--color-bg-secondary, #ffffff);
    color: var(--color-text-secondary, #475569);
    font-size: 12px;
    font-weight: 500;
    cursor: pointer;
    box-shadow: var(--shadow-sm, 0 1px 2px rgba(0, 0, 0, 0.05));
    transition: background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .provider-button:hover {
    background: var(--color-accent-light, #dbeafe);
    border-color: var(--color-accent, #3b82f6);
    box-shadow: var(--shadow-md, 0 4px 6px -1px rgba(0, 0, 0, 0.1));
  }

  .provider-label {
    flex: 1;
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .provider-chevron {
    font-size: 10px;
    color: var(--color-text-tertiary, #64748b);
    margin-left: 6px;
  }

  .provider-menu {
    position: absolute;
    right: 0;
    margin-top: 6px;
    width: 160px;
    border-radius: 10px;
    background: var(--color-bg-secondary, #ffffff);
    box-shadow: var(--shadow-md, 0 4px 6px -1px rgba(0, 0, 0, 0.1));
    border: 1px solid var(--color-border-light, #e2e8f0);
    padding: 4px 0;
    z-index: 20;
  }

  .provider-option {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 6px 10px;
    border: none;
    background: transparent;
    font-size: 12px;
    color: var(--color-text-secondary, #475569);
    cursor: pointer;
    text-align: left;
    transition: background 0.15s ease, color 0.15s ease;
  }

  .provider-option:hover {
    background: var(--color-accent-light, #dbeafe);
    color: var(--color-accent, #3b82f6);
  }

  .provider-option.active {
    background: var(--color-accent, #3b82f6);
    color: #ffffff;
  }

  .provider-tick {
    font-size: 12px;
  }

  .settings-button {
    background: var(--color-bg-secondary, #ffffff);
    border: 1px solid var(--color-border, #cbd5e1);
    border-radius: 8px;
    padding: 8px;
    cursor: pointer;
    transition: all 0.2s;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .settings-button:hover {
    background: var(--color-accent-light, #dbeafe);
    border-color: var(--color-accent, #3b82f6);
  }

  .settings-button .icon {
    width: 20px;
    height: 20px;
    color: var(--color-text-secondary, #475569);
  }

  .settings-button:hover .icon {
    color: var(--color-accent, #3b82f6);
  }

  .error-banner {
    margin: 20px 32px;
    padding: 16px;
    background: var(--color-error-bg, #fee2e2);
    border: 1px solid var(--color-error, #ef4444);
    border-radius: 8px;
    display: flex;
    align-items: center;
    gap: 12px;
    color: var(--color-error, #ef4444);
  }

  .error-icon {
    width: 24px;
    height: 24px;
    flex-shrink: 0;
  }

  .permission-request {
    padding: 48px 32px;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 24px;
  }

  .mic-large-icon {
    width: 80px;
    height: 80px;
    color: var(--color-accent, #3b82f6);
  }

  .permission-request h2 {
    margin: 0;
    font-size: 20px;
    font-weight: 600;
    color: var(--color-text-primary, #1e293b);
  }

  .permission-request p {
    margin: 0;
    font-size: 15px;
    color: var(--color-text-secondary, #475569);
    max-width: 400px;
  }

  .permission-button {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px 28px;
    background: var(--color-accent, #3b82f6);
    color: white;
    border: none;
    border-radius: 8px;
    font-size: 15px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s;
  }

  .permission-button:hover:not(:disabled) {
    background: var(--color-accent-hover, #2563eb);
    transform: translateY(-1px);
    box-shadow: var(--shadow-md, 0 4px 6px -1px rgba(0, 0, 0, 0.1));
  }

  .permission-button:active:not(:disabled) {
    transform: translateY(0);
  }

  .permission-button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .permission-button .icon {
    width: 20px;
    height: 20px;
  }

  .small-spinner {
    width: 16px;
    height: 16px;
    border: 2px solid rgba(255, 255, 255, 0.3);
    border-top-color: white;
    border-radius: 50%;
    animation: spin 0.6s linear infinite;
  }

  .content-area {
    padding: 32px;
    display: flex;
    flex-direction: column;
    gap: 32px;
  }

  .recording-section {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    padding: 24px;
    background: var(--color-bg-tertiary, #e6f2ff);
    border-radius: 12px;
    border: 1px solid var(--color-border-light, #e2e8f0);
  }

  .instruction-text {
    margin: 0;
    font-size: 14px;
    color: var(--color-text-secondary, #475569);
    text-align: center;
  }

  .recording-status {
    margin: 0;
    margin-top: 4px;
    font-size: 13px;
    color: var(--color-text-tertiary, #64748b);
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .level-indicator {
    width: 10px;
    height: 10px;
    border-radius: 999px;
    background: radial-gradient(circle, var(--color-accent, #3b82f6), transparent);
    transition: transform 0.1s ease-out, opacity 0.1s ease-out;
  }

  .level-value {
    font-variant-numeric: tabular-nums;
    font-size: 12px;
    color: var(--color-text-secondary, #475569);
  }

  .transcription-section {
    width: 100%;
  }

  .debug-panel {
    margin-top: 16px;
    padding: 12px 14px;
    border-radius: 8px;
    background: var(--color-bg-tertiary, #e6f2ff);
    border: 1px dashed var(--color-border-light, #e2e8f0);
    font-size: 12px;
    color: var(--color-text-tertiary, #64748b);
  }

  .debug-panel h3 {
    margin: 0 0 6px;
    font-size: 13px;
    font-weight: 600;
    color: var(--color-text-secondary, #475569);
  }

  .debug-snippet {
    margin: 4px 0 0;
    font-size: 12px;
    word-break: break-word;
  }

  .main-interface::-webkit-scrollbar {
    width: 8px;
  }

  .main-interface::-webkit-scrollbar-track {
    background: var(--color-bg-tertiary, #e6f2ff);
    border-radius: 0 16px 16px 0;
  }

  .main-interface::-webkit-scrollbar-thumb {
    background: var(--color-border, #cbd5e1);
    border-radius: 4px;
  }

  .main-interface::-webkit-scrollbar-thumb:hover {
    background: var(--color-accent, #3b82f6);
  }

  * {
    box-sizing: border-box;
  }
</style>
