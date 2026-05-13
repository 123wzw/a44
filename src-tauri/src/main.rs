#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use notify::{Config, RecommendedWatcher, RecursiveMode, Watcher, Event};
use std::collections::HashMap;
use std::fs::File;
use std::io::{BufRead, BufReader, Seek, SeekFrom};
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter};

type FilePositions = Arc<Mutex<HashMap<PathBuf, u64>>>;
type WatcherHolder = Arc<Mutex<Option<RecommendedWatcher>>>;

struct AppState {
    watcher: WatcherHolder,
    file_positions: FilePositions,
}

#[tauri::command]
fn start_watching(
    app_handle: AppHandle,
    path: String,
    state: tauri::State<AppState>,
) -> Result<(), String> {
    let path_buf = PathBuf::from(&path);
    
    if !path_buf.exists() {
        return Err("文件不存在".to_string());
    }
    
    println!("开始监听文件: {}", path);
    
    let mut file_positions = state.file_positions.lock().unwrap();
    file_positions.insert(path_buf.clone(), 0);
    drop(file_positions);

    let file_positions_clone = state.file_positions.clone();
    let app_handle_clone = app_handle.clone();
    let path_clone = path.clone();

    let mut watcher_lock = state.watcher.lock().unwrap();
    
    if let Some(existing_watcher) = watcher_lock.take() {
        drop(existing_watcher);
    }
    
    let new_watcher_result = RecommendedWatcher::new(
        move |res: Result<Event, notify::Error>| {
            match res {
                Ok(event) => {
                    println!("收到文件事件: {:?}", event.kind);
                    if event.kind.is_modify() || event.kind.is_create() {
                        let path_buf = PathBuf::from(&path_clone);
                        let mut positions = file_positions_clone.lock().unwrap();
                        let last_pos = positions.get(&path_buf).copied().unwrap_or(0);
                        println!("上次位置: {}, 读取新内容", last_pos);

                        if let Ok(mut file) = File::open(&path_buf) {
                            if file.seek(SeekFrom::Start(last_pos)).is_ok() {
                                let reader = BufReader::new(file);
                                let mut new_lines = Vec::new();
                                
                                for line in reader.lines() {
                                    if let Ok(line) = line {
                                        new_lines.push(line);
                                    }
                                }

                                if let Ok(new_pos) = file.seek(SeekFrom::Current(0)) {
                                    positions.insert(path_buf, new_pos);
                                    println!("新位置: {}", new_pos);
                                }

                                if !new_lines.is_empty() {
                                    println!("发送 {} 行新内容到前端", new_lines.len());
                                    let _ = app_handle_clone.emit("log_update", new_lines.clone());
                                }
                            }
                        }
                    }
                }
                Err(e) => eprintln!("watch error: {:?}", e),
            }
        },
        Config::default(),
    );

    match new_watcher_result {
        Ok(mut new_watcher) => {
            if let Err(e) = new_watcher.watch(path_buf.as_path(), RecursiveMode::NonRecursive) {
                return Err(format!("无法监听文件: {}", e));
            }
            
            *watcher_lock = Some(new_watcher);
            println!("文件监听器已启动");
            Ok(())
        }
        Err(e) => Err(format!("创建监听器失败: {}", e)),
    }
}

#[tauri::command]
fn stop_watching(state: tauri::State<AppState>) -> Result<(), String> {
    let mut watcher = state.watcher.lock().unwrap();
    if let Some(w) = watcher.take() {
        drop(w);
    }
    Ok(())
}

#[tauri::command]
fn read_initial_logs(path: String) -> Result<Vec<String>, String> {
    let path_buf = PathBuf::from(&path);
    if !path_buf.exists() {
        return Err("文件不存在".to_string());
    }

    let file = File::open(&path_buf).map_err(|e| e.to_string())?;
    let reader = BufReader::new(file);
    let mut lines = Vec::new();

    for line in reader.lines() {
        if let Ok(line) = line {
            lines.push(line);
        }
    }

    Ok(lines)
}

fn main() {
    let file_positions: FilePositions = Arc::new(Mutex::new(HashMap::new()));
    let watcher: WatcherHolder = Arc::new(Mutex::new(None));

    let app_state = AppState {
        watcher,
        file_positions,
    };

    tauri::Builder::default()
        .manage(app_state)
        .invoke_handler(tauri::generate_handler![
            start_watching,
            stop_watching,
            read_initial_logs
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
