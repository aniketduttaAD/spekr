import { copyToClipboard } from '$lib/utils/clipboard';
import { simulatePasteKeystroke } from './text-detection';

export async function pasteToActiveWindow(text: string): Promise<boolean> {
  try {
    const copied = await copyToClipboard(text);
    if (!copied) {
      return false;
    }
    
    await new Promise(resolve => setTimeout(resolve, 100));
    
    const pasted = await simulatePasteKeystroke();
    
    if (pasted) {
      console.log('✓ Text pasted to active window');
      return true;
    } else {
      console.log('✓ Text copied to clipboard. User can paste with Cmd+V / Ctrl+V');
      return true;
    }
  } catch (error) {
    console.error('Failed to paste to active window:', error);
    return true;
  }
}
