#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
fn validate_deepgram_key(api_key: &str) -> Result<bool, String> {
    #[cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))]
    {
        let url = "https://api.deepgram.com/v1/projects";
        let client = reqwest::blocking::Client::new();

        let resp = client
            .get(url)
            .header("Authorization", format!("Token {}", api_key))
            .header("Content-Type", "application/json")
            .send();

        match resp {
            Ok(r) => {
                let status = r.status();
                if status == reqwest::StatusCode::UNAUTHORIZED || status == reqwest::StatusCode::FORBIDDEN {
                    return Err("Invalid API key. Please check your Deepgram API key.".to_string());
                }
                if !status.is_success() {
                    return Err(format!("API key validation failed ({}).", status.as_u16()));
                }
                return Ok(true);
            }
            Err(e) => {
                return Err(format!("Failed to validate API key: {}", e));
            }
        }
    }

    #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
    Err("Unsupported platform for Deepgram validation".to_string())
}


#[tauri::command]
fn launch_app_macos(app_name: &str) -> Result<bool, String> {
    #[cfg(target_os = "macos")]
    {
        use std::process::Command;
        
        let output = Command::new("osascript")
            .arg("-e")
            .arg(format!("tell application \"{}\" to activate", app_name))
            .output();
        
        match output {
            Ok(result) if result.status.success() => Ok(true),
            Ok(_) => {
                let open_output = Command::new("open")
                    .arg("-a")
                    .arg(app_name)
                    .output();
                
                match open_output {
                    Ok(result) if result.status.success() => Ok(true),
                    Ok(_) => Err(format!("Failed to launch app: {}", app_name)),
                    Err(e) => Err(format!("Error launching app: {}", e)),
                }
            }
            Err(e) => Err(format!("Error launching app: {}", e)),
        }
    }

    #[cfg(not(target_os = "macos"))]
    Err("This command is only available on macOS".to_string())
}

#[tauri::command]
fn discover_installed_apps() -> Result<Vec<String>, String> {
    #[cfg(target_os = "macos")]
    {
        use std::fs;
        use std::path::Path;
        
        let apps_dir = Path::new("/Applications");
        let mut apps = Vec::new();
        
        match fs::read_dir(apps_dir) {
            Ok(entries) => {
                for entry in entries {
                    if let Ok(entry) = entry {
                        let path = entry.path();
                        if path.is_dir() {
                            if let Some(file_name) = path.file_name() {
                                if let Some(name_str) = file_name.to_str() {
                                    if name_str.ends_with(".app") { 
                                        let app_name = name_str.strip_suffix(".app").unwrap_or(name_str);
                                        apps.push(app_name.to_string());
                                    }
                                }
                            }
                        }
                    }
                }
            }
            Err(e) => return Err(format!("Failed to read /Applications: {}", e)),
        }
        
        apps.sort();
        Ok(apps)
    }

    #[cfg(not(target_os = "macos"))]
    Ok(Vec::new())
}

#[tauri::command]
fn open_browser_with_search(query: &str) -> Result<bool, String> {
    use std::process::Command;
    
    let search_url = format!("https://www.google.com/search?q={}", 
        urlencoding::encode(query));
    
    #[cfg(target_os = "macos")]
    {
        let output = Command::new("open")
            .arg(&search_url)
            .output();
        
        match output {
            Ok(result) if result.status.success() => Ok(true),
            Ok(_) => Err("Failed to open browser".to_string()),
            Err(e) => Err(format!("Error opening browser: {}", e)),
        }
    }
    
    #[cfg(target_os = "windows")]
    {
        let output = Command::new("cmd")
            .args(["/C", "start", &search_url])
            .output();
        
        match output {
            Ok(result) if result.status.success() => Ok(true),
            Ok(_) => Err("Failed to open browser".to_string()),
            Err(e) => Err(format!("Error opening browser: {}", e)),
        }
    }
    
    #[cfg(target_os = "linux")]
    {
        let output = Command::new("xdg-open")
            .arg(&search_url)
            .output();
        
        match output {
            Ok(result) if result.status.success() => Ok(true),
            Ok(_) => Err("Failed to open browser".to_string()),
            Err(e) => Err(format!("Error opening browser: {}", e)),
        }
    }
    
    #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
    Err("Unsupported platform".to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_shell::init())
        .setup(|_app| {
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            launch_app_macos,
            discover_installed_apps,
            open_browser_with_search,
            validate_deepgram_key
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
