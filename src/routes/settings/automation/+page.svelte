<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import {
    loadAutomationSettings,
    saveAutomationSettings,
    updateAutomationSetting,
    type AutomationSettings
  } from '$lib/stores/automation';

  let settings = $state<AutomationSettings | null>(null);
  let isLoading = $state(true);
  let error = $state<string | null>(null);
  let success = $state<string | null>(null);

  onMount(async () => {
    await loadSettings();
  });

  async function loadSettings() {
    try {
      isLoading = true;
      error = null;
      settings = await loadAutomationSettings();
    } catch (err) {
      error = err instanceof Error ? err.message : 'Failed to load automation settings';
    } finally {
      isLoading = false;
    }
  }

  async function saveSettings() {
    if (!settings) return;

    try {
      error = null;
      success = null;
      await saveAutomationSettings(settings);
      success = 'Settings saved successfully!';
      
      setTimeout(() => {
        success = null;
      }, 3000);
    } catch (err) {
      error = err instanceof Error ? err.message : 'Failed to save settings';
    }
  }

  async function toggleSetting<K extends keyof AutomationSettings>(key: K) {
    if (!settings) return;

    settings[key] = !settings[key] as AutomationSettings[K];
    await updateAutomationSetting(key, settings[key]);
    await saveSettings();
  }
</script>

<div class="automation-settings">
  <div class="header">
    <button class="back-button" onclick={() => goto('/')} title="Back to main">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <path d="M19 12H5M12 19l-7-7 7-7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </button>
    <h1>Automation Settings</h1>
  </div>

  {#if isLoading}
    <div class="loading">
      <div class="spinner"></div>
      <p>Loading settings...</p>
    </div>
  {:else if settings}
    <div class="content">
      {#if error}
        <div class="error-banner">
          <svg class="error-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <circle cx="12" cy="12" r="10" stroke-width="2"/>
            <path d="M12 8v4M12 16h.01" stroke-width="2" stroke-linecap="round"/>
          </svg>
          <span>{error}</span>
        </div>
      {/if}

      {#if success}
        <div class="success-banner">
          <svg class="success-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <polyline points="22 4 12 14.01 9 11.01" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span>{success}</span>
        </div>
      {/if}

      <div class="settings-section">
        <h2>Clipboard</h2>
        <div class="setting-item">
          <div class="setting-info">
            <h3>Auto-copy to Clipboard</h3>
            <p>Automatically copy transcriptions to clipboard after recording</p>
          </div>
          <label class="toggle-switch">
            <input
              type="checkbox"
              checked={settings.autoCopyToClipboard}
              onchange={() => toggleSetting('autoCopyToClipboard')}
            />
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>

      <div class="settings-section">
        <h2>Text Input</h2>
        <div class="setting-item">
          <div class="setting-info">
            <h3>Auto-paste</h3>
            <p>Automatically paste transcriptions into the active text field (requires permissions)</p>
          </div>
          <label class="toggle-switch">
            <input
              type="checkbox"
              checked={settings.autoPaste}
              onchange={() => toggleSetting('autoPaste')}
            />
            <span class="toggle-slider"></span>
          </label>
        </div>

        <div class="setting-item">
          <div class="setting-info">
            <h3>Smart Text Detection</h3>
            <p>Detect active text input fields and paste automatically</p>
          </div>
          <label class="toggle-switch">
            <input
              type="checkbox"
              checked={settings.smartTextDetection}
              onchange={() => toggleSetting('smartTextDetection')}
            />
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>

      <div class="settings-section">
        <h2>App Launcher</h2>
        <div class="setting-item">
          <div class="setting-info">
            <h3>Voice Commands</h3>
            <p>Enable voice commands to open, switch, or close applications (e.g., "open Chrome", "switch to Slack")</p>
          </div>
          <label class="toggle-switch">
            <input
              type="checkbox"
              checked={settings.appLauncher}
              onchange={() => toggleSetting('appLauncher')}
            />
            <span class="toggle-slider"></span>
          </label>
        </div>

        <div class="info-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <circle cx="12" cy="12" r="10" stroke-width="2"/>
            <path d="M12 16v-4M12 8h.01" stroke-width="2" stroke-linecap="round"/>
          </svg>
          <div>
            <p><strong>Voice Command Examples:</strong></p>
            <ul>
              <li>"open Chrome" - Launches Google Chrome</li>
              <li>"switch to Slack" - Brings Slack to foreground</li>
              <li>"close Spotify" - Closes Spotify</li>
            </ul>
          </div>
        </div>
      </div>

      <div class="actions">
        <button class="save-button" onclick={saveSettings}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <polyline points="17 21 17 13 7 13 7 21" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            <polyline points="7 3 7 8 15 8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          Save Changes
        </button>
      </div>
    </div>
  {/if}
</div>

<style>
  .automation-settings {
    min-height: 100vh;
    background: var(--color-bg-primary, #f0f7ff);
    padding: 20px;
    box-sizing: border-box;
  }

  .header {
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 32px;
  }

  .back-button {
    background: var(--color-bg-secondary, #ffffff);
    border: 1px solid var(--color-border, #cbd5e1);
    border-radius: 8px;
    padding: 8px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s;
  }

  .back-button:hover {
    background: var(--color-accent-light, #dbeafe);
    border-color: var(--color-accent, #3b82f6);
  }

  .back-button svg {
    width: 20px;
    height: 20px;
    color: var(--color-text-secondary, #475569);
  }

  .header h1 {
    margin: 0;
    font-size: 28px;
    font-weight: 600;
    color: var(--color-text-primary, #1e293b);
  }

  .loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 64px 20px;
    gap: 16px;
  }

  .spinner {
    width: 40px;
    height: 40px;
    border: 3px solid var(--color-border, #cbd5e1);
    border-top-color: var(--color-accent, #3b82f6);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .content {
    max-width: 800px;
    margin: 0 auto;
  }

  .error-banner,
  .success-banner {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 16px;
    border-radius: 8px;
    margin-bottom: 24px;
  }

  .error-banner {
    background: var(--color-error-bg, #fee2e2);
    border: 1px solid var(--color-error, #ef4444);
    color: var(--color-error, #ef4444);
  }

  .success-banner {
    background: var(--color-success-bg, #d1fae5);
    border: 1px solid var(--color-success, #10b981);
    color: var(--color-success, #10b981);
  }

  .error-icon,
  .success-icon {
    width: 20px;
    height: 20px;
    flex-shrink: 0;
  }

  .settings-section {
    background: var(--color-bg-secondary, #ffffff);
    border: 1px solid var(--color-border, #cbd5e1);
    border-radius: 12px;
    padding: 24px;
    margin-bottom: 24px;
  }

  .settings-section h2 {
    margin: 0 0 20px;
    font-size: 20px;
    font-weight: 600;
    color: var(--color-text-primary, #1e293b);
  }

  .setting-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 0;
    border-bottom: 1px solid var(--color-border-light, #e2e8f0);
  }

  .setting-item:last-child {
    border-bottom: none;
  }

  .setting-info {
    flex: 1;
    margin-right: 24px;
  }

  .setting-info h3 {
    margin: 0 0 4px;
    font-size: 16px;
    font-weight: 600;
    color: var(--color-text-primary, #1e293b);
  }

  .setting-info p {
    margin: 0;
    font-size: 13px;
    color: var(--color-text-secondary, #475569);
  }

  .toggle-switch {
    position: relative;
    display: inline-block;
    width: 44px;
    height: 24px;
  }

  .toggle-switch input {
    opacity: 0;
    width: 0;
    height: 0;
  }

  .toggle-slider {
    position: absolute;
    cursor: pointer;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: var(--color-border, #cbd5e1);
    transition: 0.3s;
    border-radius: 24px;
  }

  .toggle-slider:before {
    position: absolute;
    content: "";
    height: 18px;
    width: 18px;
    left: 3px;
    bottom: 3px;
    background-color: white;
    transition: 0.3s;
    border-radius: 50%;
  }

  .toggle-switch input:checked + .toggle-slider {
    background-color: var(--color-accent, #3b82f6);
  }

  .toggle-switch input:checked + .toggle-slider:before {
    transform: translateX(20px);
  }

  .info-box {
    display: flex;
    gap: 12px;
    padding: 16px;
    background: var(--color-bg-tertiary, #e6f2ff);
    border: 1px solid var(--color-border-light, #e2e8f0);
    border-radius: 8px;
    margin-top: 16px;
  }

  .info-box svg {
    width: 24px;
    height: 24px;
    color: var(--color-accent, #3b82f6);
    flex-shrink: 0;
    margin-top: 2px;
  }

  .info-box p {
    margin: 0 0 8px;
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text-primary, #1e293b);
  }

  .info-box ul {
    margin: 0;
    padding-left: 20px;
    font-size: 13px;
    color: var(--color-text-secondary, #475569);
  }

  .info-box li {
    margin-bottom: 4px;
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    margin-top: 32px;
  }

  .save-button {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 24px;
    background: var(--color-accent, #3b82f6);
    color: white;
    border: none;
    border-radius: 8px;
    font-size: 15px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s;
  }

  .save-button:hover {
    background: var(--color-accent-hover, #2563eb);
    transform: translateY(-1px);
    box-shadow: var(--shadow-md, 0 4px 6px -1px rgba(0, 0, 0, 0.1));
  }

  .save-button svg {
    width: 18px;
    height: 18px;
  }
</style>

