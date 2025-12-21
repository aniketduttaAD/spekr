export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text || text.trim().length === 0) {
    return false;
  }

  try {
    try {
      const { writeText } = await import('@tauri-apps/plugin-clipboard-manager');
      await writeText(text);
      console.log('✓ Copied to clipboard via Tauri:', text.substring(0, 50));
      return true;
    } catch (tauriError) {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        console.log('✓ Copied to clipboard via navigator:', text.substring(0, 50));
        return true;
      }
      
      throw tauriError;
    }
  } catch (error) {
    console.error('✗ Clipboard copy failed:', error);
    return false;
  }
}

