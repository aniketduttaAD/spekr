import { detectPlatform, type Platform } from '$lib/permissions/platform';
import { Command } from '@tauri-apps/plugin-shell';

export interface TextInputInfo {
  hasInput: boolean;
  isFocused: boolean;
  canType: boolean;
  appName?: string;
  windowTitle?: string;
}

export async function getActiveApplication(): Promise<string | null> {
  const platform = detectPlatform();
  
  try {
    if (platform === 'macos') {
      const script = 'tell application "System Events" to get name of first process whose frontmost is true';
      const command = Command.create('osascript', ['-e', script]);
      const child = await command.execute();
      
      if (child.code === 0 && child.stdout) {
        return child.stdout.trim();
      }
    } else if (platform === 'windows') {
      const psScript = 'Get-Process | Where-Object {$_.MainWindowTitle -ne ""} | Sort-Object WorkingSet -Descending | Select-Object -First 1 | Select-Object -ExpandProperty ProcessName';
      const command = Command.create('powershell', ['-Command', psScript]);
      const child = await command.execute();
      
      if (child.code === 0 && child.stdout) {
        return child.stdout.trim();
      }
    } else if (platform === 'linux') {
      try {
        const command = Command.create('xdotool', ['getactivewindow', 'getwindowclassname']);
        const child = await command.execute();
        
        if (child.code === 0 && child.stdout) {
          return child.stdout.trim();
        }
      } catch {
        try {
          const command = Command.create('xprop', ['-id', '$(xdotool getactivewindow)', 'WM_CLASS']);
          const child = await command.execute();
          
          if (child.code === 0 && child.stdout) {
            const match = child.stdout.match(/"([^"]+)"/);
            return match ? match[1] : null;
          }
        } catch {
          return null;
        }
      }
    }
  } catch (error) {
    console.error('Failed to get active application:', error);
  }
  
  return null;
}

export async function detectActiveTextInput(): Promise<TextInputInfo> {
  const platform = detectPlatform();
  const appName = await getActiveApplication();
  
  try {
    if (platform === 'macos') {
      const script = `
        tell application "System Events"
          set frontApp to first application process whose frontmost is true
          try
            set focusedElement to value of focused UI element of frontApp
            return "true"
          on error
            return "false"
          end try
        end tell
      `;
      
      try {
        const command = Command.create('osascript', ['-e', script]);
        const child = await command.execute();
        
        if (child.code === 0 && child.stdout && child.stdout.trim() === 'true') {
          return {
            hasInput: true,
            isFocused: true,
            canType: true,
            appName: appName || undefined,
            windowTitle: undefined
          };
        }
      } catch {
        return {
          hasInput: appName !== null,
          isFocused: appName !== null,
          canType: appName !== null,
          appName: appName || undefined,
          windowTitle: undefined
        };
      }
    } else if (platform === 'windows') {
      return {
        hasInput: appName !== null,
        isFocused: appName !== null,
        canType: appName !== null,
        appName: appName || undefined,
        windowTitle: undefined
      };
    } else if (platform === 'linux') {
      return {
        hasInput: appName !== null,
        isFocused: appName !== null,
        canType: appName !== null,
        appName: appName || undefined,
        windowTitle: undefined
      };
    }
  } catch (error) {
    console.error('Failed to detect active text input:', error);
  }
  
  return {
    hasInput: false,
    isFocused: false,
    canType: false,
    appName: appName || undefined,
    windowTitle: undefined
  };
}

export async function canTypeIntoActiveWindow(): Promise<boolean> {
  const info = await detectActiveTextInput();
  return info.canType && info.hasInput && info.isFocused;
}

export async function simulatePasteKeystroke(): Promise<boolean> {
  const platform = detectPlatform();
  
  try {
    if (platform === 'macos') {
      const script = 'tell application "System Events" to keystroke "v" using command down';
      const command = Command.create('osascript', ['-e', script]);
      const child = await command.execute();
      return child.code === 0;
    } else if (platform === 'windows') {
      const psScript = 'Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait("^v")';
      const command = Command.create('powershell', ['-Command', psScript]);
      const child = await command.execute();
      return child.code === 0;
    } else if (platform === 'linux') {
      try {
        const command = Command.create('xdotool', ['key', 'ctrl+v']);
        const child = await command.execute();
        return child.code === 0;
      } catch {
        try {
          const command = Command.create('ydotool', ['key', '29:1', '47:1', '47:0', '29:0']);
          const child = await command.execute();
          return child.code === 0;
        } catch {
          return false;
        }
      }
    }
  } catch (error) {
    console.error('Failed to simulate paste keystroke:', error);
    return false;
  }
  
  return false;
}

export async function typeIntoActiveInput(text: string): Promise<boolean> {
  return await simulatePasteKeystroke();
}

export async function isTextInputDetectionAvailable(): Promise<boolean> {
  const platform = detectPlatform();
  
  const appName = await getActiveApplication();
  
  if (appName === null) {
    return false;
  }
  
  return true;
}

