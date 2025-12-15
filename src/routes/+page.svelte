<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { setupStore } from '$lib/stores/setup';

  let isLoading = $state(true);
  let isConfigured = $state(false);

  onMount(async () => {
    const configured = await setupStore.checkConfiguration();
    isConfigured = configured;
    isLoading = false;

    if (!configured) {
      goto('/setup');
    }
  });
</script>

<main class="container">
  {#if isLoading}
    <div class="loading">
      <div class="spinner"></div>
      <p>Loading...</p>
    </div>
  {:else if isConfigured}
    <div class="welcome">
      <h1>Welcome to Spekr</h1>
      <p class="subtitle">Your Voice-to-Text Desktop Application</p>

      <div class="status-card">
        <div class="status-indicator">
          <span class="status-dot"></span>
          <span class="status-text">Ready</span>
        </div>
        <p class="status-message">
          Your Deepgram API key is configured and ready to use.
        </p>
      </div>

      <div class="info-section">
        <h2>What's Next?</h2>
        <p>
          Core setup is ready. Upcoming additions include:
        </p>
        <ul>
          <li>🎤 Push-to-talk voice recording</li>
          <li>🔄 Real-time transcription</li>
          <li>📝 Transcription display</li>
          <li>⚡ Keyboard shortcuts</li>
          <li>🚀 And much more...</li>
        </ul>
      </div>

      <div class="actions">
        <button class="secondary-button" onclick={() => goto('/setup')}>
          Reconfigure API Key
        </button>
      </div>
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

  .welcome {
    background: var(--color-bg-secondary, #ffffff);
    border: 1px solid var(--color-border, #e5e7eb);
    border-radius: 12px;
    box-shadow: var(--shadow-lg, 0 10px 15px -3px rgba(0, 0, 0, 0.1));
    max-width: 600px;
    width: 100%;
    max-height: 90vh;
    padding: 36px;
    overflow-y: auto;
    overflow-x: hidden;
    box-sizing: border-box;
  }

  h1 {
    margin: 0 0 8px;
    font-size: 28px;
    font-weight: 600;
    color: var(--color-text-primary, #1e293b);
    text-align: center;
  }

  .subtitle {
    text-align: center;
    color: var(--color-text-secondary, #475569);
    margin: 0 0 28px;
    font-size: 15px;
  }

  .status-card {
    background: var(--color-bg-tertiary, #e6f2ff);
    border: 1px solid var(--color-border-light, #e2e8f0);
    border-radius: 10px;
    padding: 20px;
    margin-bottom: 28px;
  }

  .status-indicator {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-bottom: 10px;
  }

  .status-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--color-success, #10b981);
    animation: pulse 2s ease-in-out infinite;
  }

  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
  }

  .status-text {
    font-size: 16px;
    font-weight: 600;
    color: var(--color-text-primary, #1e293b);
  }

  .status-message {
    margin: 0;
    font-size: 14px;
    color: var(--color-text-secondary, #475569);
  }

  .info-section {
    margin-bottom: 28px;
  }

  .info-section h2 {
    margin: 0 0 12px;
    font-size: 18px;
    font-weight: 600;
    color: var(--color-text-primary, #1e293b);
  }

  .info-section p {
    color: var(--color-text-secondary, #475569);
    line-height: 1.6;
    margin: 0 0 12px;
    font-size: 14px;
  }

  .info-section ul {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .info-section li {
    padding: 10px 0;
    color: var(--color-text-secondary, #475569);
    font-size: 14px;
    border-bottom: 1px solid var(--color-border-light, #e2e8f0);
  }

  .info-section li:last-child {
    border-bottom: none;
  }

  .actions {
    display: flex;
    justify-content: center;
    gap: 12px;
  }

  .secondary-button {
    padding: 10px 24px;
    background: transparent;
    color: var(--color-text-secondary, #475569);
    border: 1px solid var(--color-border, #cbd5e1);
    border-radius: 8px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s;
  }

  .secondary-button:hover {
    background: var(--color-bg-tertiary, #e6f2ff);
    border-color: var(--color-accent, #3b82f6);
    color: var(--color-accent, #3b82f6);
    transform: translateY(-1px);
  }

  .secondary-button:active {
    transform: translateY(0);
  }

  .welcome::-webkit-scrollbar {
    width: 8px;
  }

  .welcome::-webkit-scrollbar-track {
    background: var(--color-bg-tertiary, #e6f2ff);
    border-radius: 0 12px 12px 0;
  }

  .welcome::-webkit-scrollbar-thumb {
    background: var(--color-border, #cbd5e1);
    border-radius: 4px;
  }

  .welcome::-webkit-scrollbar-thumb:hover {
    background: var(--color-accent, #3b82f6);
  }

  * {
    box-sizing: border-box;
  }
</style>
