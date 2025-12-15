<script lang="ts">
  import { goto } from '$app/navigation';
  import { saveApiKey, saveOpenAIApiKey } from '$lib/auth/storage';
  import { validateApiKey } from '$lib/services/deepgram';
  import { setupStore } from '$lib/stores/setup';

  let provider = $state<'deepgram' | 'openai'>('deepgram');
  let apiKey = $state('');
  let isValidating = $state(false);
  let error = $state<string | null>(null);
  let success = $state(false);
  let showPassword = $state(false);

  async function handleSubmit(event: Event) {
    event.preventDefault();
    error = null;
    success = false;

    if (!apiKey.trim()) {
      error = provider === 'deepgram'
        ? 'Please enter your Deepgram API key'
        : 'Please enter your OpenAI API key';
      return;
    }

    isValidating = true;

    try {
      const trimmed = apiKey.trim();

      if (provider === 'deepgram') {
        const validation = await validateApiKey(trimmed);

        if (!validation.isValid) {
          error = validation.error || 'Invalid Deepgram API key';
          isValidating = false;
          return;
        }

        await saveApiKey(trimmed);
      } else {

        if (!trimmed.startsWith('sk-') || trimmed.length < 20) {
          error = 'OpenAI API key looks invalid. It should start with "sk-"';
          isValidating = false;
          return;
        }
        await saveOpenAIApiKey(trimmed);
      }

      setupStore.setConfigured(true);

      success = true;

      setTimeout(() => {
        goto('/');
      }, 1500);
    } catch (err) {
      error = err instanceof Error ? err.message : 'Failed to save API key';
      isValidating = false;
    }
  }

  function togglePasswordVisibility() {
    showPassword = !showPassword;
  }
</script>

<main class="setup-container">
  <div class="setup-card">
    <div class="header">
      <h1>Welcome to Spekr</h1>
      <p class="subtitle">Voice-to-Text Desktop Application</p>
    </div>

    <div class="content">
      <div class="info-section">
        <h2>Configure your transcription provider</h2>
        <p>
          Spekr supports multiple speech-to-text providers. At least one API key must be configured
          before you can use the microphone.
        </p>

        <div class="provider-tabs">
          <button
            type="button"
            class:active={provider === 'deepgram'}
            onclick={() => { provider = 'deepgram'; error = null; success = false; }}
          >
            Deepgram
          </button>
          <button
            type="button"
            class:active={provider === 'openai'}
            onclick={() => { provider = 'openai'; error = null; success = false; }}
          >
            OpenAI
          </button>
        </div>

        {#if provider === 'deepgram'}
          <div class="steps">
            <h3>How to get your Deepgram API key:</h3>
            <ol>
              <li>
                Visit <a href="https://console.deepgram.com/signup" target="_blank" rel="noopener noreferrer">
                  console.deepgram.com
                </a>
              </li>
              <li>Sign up or log in to your account</li>
              <li>Navigate to API Keys section</li>
              <li>Create a new API key or copy an existing one</li>
              <li>Paste it below</li>
            </ol>
          </div>
        {:else}
          <div class="steps">
            <h3>How to get your OpenAI API key:</h3>
            <ol>
              <li>
                Visit <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer">
                  platform.openai.com
                </a>
              </li>
              <li>Sign up or log in to your account</li>
              <li>Create a new API key</li>
              <li>Copy the key (it usually starts with <code>sk-</code>)</li>
              <li>Paste it below</li>
            </ol>
          </div>
        {/if}
      </div>

      <form onsubmit={handleSubmit}>
        <div class="form-group">
          <label for="api-key">
            {provider === 'deepgram' ? 'Deepgram API Key' : 'OpenAI API Key'}
          </label>
          <div class="input-wrapper">
            <input
              id="api-key"
              type={showPassword ? 'text' : 'password'}
              bind:value={apiKey}
              placeholder={provider === 'deepgram'
                ? 'Enter your Deepgram API key'
                : 'Enter your OpenAI API key'}
              disabled={isValidating}
              class:error={error !== null}
            />
            <button
              type="button"
              class="toggle-visibility"
              onclick={togglePasswordVisibility}
              disabled={isValidating}
              title={showPassword ? 'Hide API key' : 'Show API key'}
            >
              {showPassword ? '👁️' : '👁️‍🗨️'}
            </button>
          </div>
        </div>

        {#if error}
          <div class="alert alert-error">
            <span class="alert-icon">⚠️</span>
            <span>{error}</span>
          </div>
        {/if}

        {#if success}
          <div class="alert alert-success">
            <span class="alert-icon">✓</span>
            <span>{provider === 'deepgram'
              ? 'Deepgram API key validated and saved successfully! Redirecting...'
              : 'OpenAI API key saved successfully! Redirecting...'}</span>
          </div>
        {/if}

        <button
          type="submit"
          class="submit-button"
          disabled={isValidating || success}
        >
          {#if isValidating}
            <span class="spinner"></span>
            Validating...
          {:else if success}
            <span class="checkmark">✓</span>
            Success!
          {:else}
            Continue
          {/if}
        </button>
      </form>

      <div class="footer-note">
        <p>
          Your API key is encrypted and stored locally on your device.
          It will only be used to communicate with Deepgram's API for transcription.
        </p>
      </div>
    </div>
  </div>
</main>

<style>
  :global(body) {
    margin: 0;
    padding: 0;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
    overflow-x: hidden;
  }

  .setup-container {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--color-bg-primary, #f0f7ff);
    padding: 20px;
    box-sizing: border-box;
  }

  .setup-card {
    background: var(--color-bg-secondary, #ffffff);
    border-radius: 12px;
    border: 1px solid var(--color-border, #e5e7eb);
    box-shadow: var(--shadow-lg, 0 10px 15px -3px rgba(0, 0, 0, 0.1));
    max-width: 600px;
    width: 100%;
    max-height: 90vh;
    overflow-y: auto;
    overflow-x: hidden;
    box-sizing: border-box;
  }

  .header {
    background: var(--color-bg-tertiary, #e6f2ff);
    border-bottom: 1px solid var(--color-border, #cbd5e1);
    padding: 32px 30px;
    text-align: center;
  }

  .header h1 {
    margin: 0;
    font-size: 28px;
    font-weight: 600;
    color: var(--color-text-primary, #1e293b);
  }

  .subtitle {
    margin: 8px 0 0;
    font-size: 15px;
    color: var(--color-text-secondary, #475569);
  }

  .content {
    padding: 32px 30px;
  }

  .info-section h2 {
    margin: 0 0 12px;
    font-size: 18px;
    font-weight: 600;
    color: var(--color-text-primary, #1a1a1a);
  }

  .info-section p {
    color: var(--color-text-secondary, #6b7280);
    line-height: 1.6;
    margin: 0 0 20px;
    font-size: 14px;
  }

  .steps {
    background: var(--color-bg-tertiary, #f5f5f5);
    border-radius: 8px;
    padding: 20px;
    margin-bottom: 28px;
    border: 1px solid var(--color-border-light, #f3f4f6);
  }

  .steps h3 {
    margin: 0 0 12px;
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text-primary, #1a1a1a);
  }

  .steps ol {
    margin: 0;
    padding-left: 20px;
    color: var(--color-text-secondary, #6b7280);
    line-height: 1.8;
    font-size: 14px;
  }

  .steps a {
    color: var(--color-accent, #64748b);
    text-decoration: none;
    font-weight: 500;
  }

  .steps a:hover {
    text-decoration: underline;
    color: var(--color-accent-hover, #475569);
  }

  .provider-tabs {
    display: inline-flex;
    border-radius: 999px;
    border: 1px solid var(--color-border, #e5e7eb);
    overflow: hidden;
    margin: 16px 0 20px;
    background: var(--color-bg-secondary, #ffffff);
  }

  .provider-tabs button {
    border: none;
    background: transparent;
    padding: 6px 14px;
    font-size: 13px;
    font-weight: 500;
    color: var(--color-text-secondary, #475569);
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease;
  }

  .provider-tabs button.active {
    background: var(--color-accent, #3b82f6);
    color: #ffffff;
  }

  form {
    margin-top: 28px;
  }

  .form-group {
    margin-bottom: 20px;
  }

  label {
    display: block;
    margin-bottom: 8px;
    font-weight: 500;
    color: var(--color-text-primary, #1a1a1a);
    font-size: 14px;
  }

  .input-wrapper {
    position: relative;
    display: flex;
  }

  input {
    flex: 1;
    padding: 10px 45px 10px 14px;
    border: 1px solid var(--color-border, #e5e7eb);
    border-radius: 8px;
    font-size: 14px;
    transition: all 0.2s;
    font-family: 'Courier New', monospace;
    color: var(--color-text-primary, #1a1a1a);
    background: var(--color-bg-secondary, #ffffff);
  }

  input:focus {
    outline: none;
    border-color: var(--color-accent, #64748b);
    box-shadow: 0 0 0 3px var(--color-accent-light, #e2e8f0);
  }

  input.error {
    border-color: var(--color-error, #ef4444);
  }

  input:disabled {
    background: var(--color-bg-tertiary, #f5f5f5);
    cursor: not-allowed;
    opacity: 0.6;
  }

  .toggle-visibility {
    position: absolute;
    right: 8px;
    top: 50%;
    transform: translateY(-50%);
    background: none;
    border: none;
    cursor: pointer;
    padding: 8px;
    font-size: 18px;
    opacity: 0.5;
    transition: opacity 0.2s;
  }

  .toggle-visibility:hover {
    opacity: 1;
  }

  .toggle-visibility:disabled {
    cursor: not-allowed;
    opacity: 0.3;
  }

  .alert {
    padding: 12px 14px;
    border-radius: 8px;
    margin-bottom: 20px;
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 13px;
  }

  .alert-error {
    background: var(--color-error-bg, #fee2e2);
    color: var(--color-error, #ef4444);
    border: 1px solid var(--color-error, #ef4444);
  }

  .alert-success {
    background: var(--color-success-bg, #d1fae5);
    color: var(--color-success, #10b981);
    border: 1px solid var(--color-success, #10b981);
  }

  .alert-icon {
    font-size: 16px;
  }

  .submit-button {
    width: 100%;
    padding: 12px 20px;
    background: var(--color-accent, #3b82f6);
    color: white;
    border: none;
    border-radius: 8px;
    font-size: 15px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }

  .submit-button:hover:not(:disabled) {
    background: var(--color-accent-hover, #2563eb);
    transform: translateY(-1px);
    box-shadow: var(--shadow-md, 0 4px 6px -1px rgba(0, 0, 0, 0.1));
  }

  .submit-button:active:not(:disabled) {
    transform: translateY(0);
  }

  .submit-button:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .spinner {
    width: 14px;
    height: 14px;
    border: 2px solid rgba(255, 255, 255, 0.3);
    border-top-color: white;
    border-radius: 50%;
    animation: spin 0.6s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .checkmark {
    font-size: 18px;
  }

  .footer-note {
    margin-top: 24px;
    padding-top: 20px;
    border-top: 1px solid var(--color-border-light, #f3f4f6);
  }

  .footer-note p {
    font-size: 12px;
    color: var(--color-text-tertiary, #64748b);
    line-height: 1.6;
    margin: 0;
    text-align: center;
  }

  .setup-card::-webkit-scrollbar {
    width: 8px;
  }

  .setup-card::-webkit-scrollbar-track {
    background: var(--color-bg-tertiary, #e6f2ff);
    border-radius: 0 12px 12px 0;
  }

  .setup-card::-webkit-scrollbar-thumb {
    background: var(--color-border, #cbd5e1);
    border-radius: 4px;
  }

  .setup-card::-webkit-scrollbar-thumb:hover {
    background: var(--color-accent, #3b82f6);
  }

  * {
    box-sizing: border-box;
  }
</style>
