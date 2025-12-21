import { Store } from '@tauri-apps/plugin-store';

const STORE_FILE = 'automation-settings.json';
const AUTOMATION_SETTINGS_KEY = 'automation_settings';

export interface AutomationSettings {
  autoCopyToClipboard: boolean;
  autoPaste: boolean;
  smartTextDetection: boolean;
  appLauncher: boolean;
}

const defaultSettings: AutomationSettings = {
  autoCopyToClipboard: true,
  autoPaste: false,
  smartTextDetection: false,
  appLauncher: true
};

let store: Store | null = null;
let currentSettings: AutomationSettings = { ...defaultSettings };

async function getStore(): Promise<Store> {
  if (!store) {
    store = await Store.load(STORE_FILE);
  }
  return store;
}

export async function loadAutomationSettings(): Promise<AutomationSettings> {
  try {
    const storeInstance = await getStore();
    const saved = await storeInstance.get<AutomationSettings>(AUTOMATION_SETTINGS_KEY);
    
    if (saved) {
      currentSettings = { ...defaultSettings, ...saved };
    } else {
      currentSettings = { ...defaultSettings };
    }
    
    return currentSettings;
  } catch (error) {
    console.error('Failed to load automation settings:', error);
    return { ...defaultSettings };
  }
}

export async function saveAutomationSettings(settings: AutomationSettings): Promise<void> {
  try {
    const storeInstance = await getStore();
    await storeInstance.set(AUTOMATION_SETTINGS_KEY, settings);
    await storeInstance.save();
    currentSettings = settings;
  } catch (error) {
    console.error('Failed to save automation settings:', error);
    throw new Error('Failed to save automation settings');
  }
}

export async function updateAutomationSetting<K extends keyof AutomationSettings>(
  key: K,
  value: AutomationSettings[K]
): Promise<void> {
  const settings = await loadAutomationSettings();
  settings[key] = value;
  await saveAutomationSettings(settings);
}

export function getAutomationSettings(): AutomationSettings {
  return { ...currentSettings };
}

