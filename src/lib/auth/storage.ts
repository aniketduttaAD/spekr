import { Store } from '@tauri-apps/plugin-store';

const STORE_FILE = 'config.json';
const DEEPGRAM_API_KEY_FIELD = 'deepgram_api_key';
const OPENAI_API_KEY_FIELD = 'openai_api_key';

let store: Store | null = null;

async function getStore(): Promise<Store> {
  if (!store) {
    store = await Store.load(STORE_FILE);
  }
  return store;
}

export async function saveApiKey(apiKey: string): Promise<void> {
  try {
    const storeInstance = await getStore();
    await storeInstance.set(DEEPGRAM_API_KEY_FIELD, apiKey);
    await storeInstance.save();
    console.log('API key saved successfully');
  } catch (error) {
    console.error('Failed to save API key:', error);
    throw new Error('Failed to save API key. Please try again.');
  }
}

export async function getApiKey(): Promise<string | null> {
  try {
    const storeInstance = await getStore();
    const apiKey = await storeInstance.get<string>(DEEPGRAM_API_KEY_FIELD);
    return apiKey || null;
  } catch (error) {
    console.error('Failed to retrieve API key:', error);
    return null;
  }
}

export async function hasApiKey(): Promise<boolean> {
  const apiKey = await getApiKey();
  return apiKey !== null && apiKey.trim().length > 0;
}


export async function saveOpenAIApiKey(apiKey: string): Promise<void> {
  try {
    const storeInstance = await getStore();
    await storeInstance.set(OPENAI_API_KEY_FIELD, apiKey);
    await storeInstance.save();
  } catch (error) {
    console.error('Failed to save OpenAI API key:', error);
    throw new Error('Failed to save OpenAI API key. Please try again.');
  }
}

export async function getOpenAIApiKey(): Promise<string | null> {
  try {
    const storeInstance = await getStore();
    const apiKey = await storeInstance.get<string>(OPENAI_API_KEY_FIELD);
    return apiKey || null;
  } catch (error) {
    console.error('Failed to retrieve OpenAI API key:', error);
    return null;
  }
}

export async function hasOpenAIApiKey(): Promise<boolean> {
  const apiKey = await getOpenAIApiKey();
  return apiKey !== null && apiKey.trim().length > 0;
}

export async function deleteApiKey(): Promise<void> {
  try {
    const storeInstance = await getStore();
    await storeInstance.delete(DEEPGRAM_API_KEY_FIELD);
    await storeInstance.save();
    console.log('API key deleted successfully');
  } catch (error) {
    console.error('Failed to delete API key:', error);
    throw new Error('Failed to delete API key. Please try again.');
  }
}

export async function updateApiKey(newApiKey: string): Promise<void> {
  await saveApiKey(newApiKey);
}


export async function hasAnyApiKey(): Promise<boolean> {
  return (await hasApiKey()) || (await hasOpenAIApiKey());
}

export async function clearAllData(): Promise<void> {
  try {
    const storeInstance = await getStore();
    await storeInstance.clear();
    await storeInstance.save();
    console.log('All data cleared successfully');
  } catch (error) {
    console.error('Failed to clear data:', error);
    throw new Error('Failed to clear data. Please try again.');
  }
}
