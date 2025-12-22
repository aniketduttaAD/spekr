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
  } catch (error) {
    throw new Error('Failed to save API key. Please try again.');
  }
}

export async function getApiKey(): Promise<string | null> {
  try {
    const storeInstance = await getStore();
    const apiKey = await storeInstance.get<string>(DEEPGRAM_API_KEY_FIELD);
    return apiKey || null;
  } catch (error) {
    return null;
  }
}


export async function saveOpenAIApiKey(apiKey: string): Promise<void> {
  try {
    const storeInstance = await getStore();
    await storeInstance.set(OPENAI_API_KEY_FIELD, apiKey);
    await storeInstance.save();
  } catch (error) {
    throw new Error('Failed to save OpenAI API key. Please try again.');
  }
}

export async function getOpenAIApiKey(): Promise<string | null> {
  try {
    const storeInstance = await getStore();
    const apiKey = await storeInstance.get<string>(OPENAI_API_KEY_FIELD);
    return apiKey || null;
  } catch (error) {
    return null;
  }
}



export async function hasAnyApiKey(): Promise<boolean> {
  try {
    const deepgramKey = await getApiKey();
    const openaiKey = await getOpenAIApiKey();
    const hasDeepgram = deepgramKey !== null && deepgramKey.trim().length > 0;
    const hasOpenAI = openaiKey !== null && openaiKey.trim().length > 0;
    return hasDeepgram || hasOpenAI;
  } catch (error) {
    return false;
  }
}
