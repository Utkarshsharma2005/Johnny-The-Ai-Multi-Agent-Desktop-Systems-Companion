// Prevents additional console window on Windows in release
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::{LogicalPosition, LogicalSize, Manager};

#[tauri::command]
fn set_ignore_cursor_events(window: tauri::WebviewWindow, ignore: bool) -> Result<(), String> {
    window.set_ignore_cursor_events(ignore).map_err(|e| e.to_string())
}

#[tauri::command]
fn start_dragging(window: tauri::WebviewWindow) -> Result<(), String> {
    window.start_dragging().map_err(|e| e.to_string())
}

fn position_bottom_right(window: &tauri::WebviewWindow, width: u32, height: u32, margin: i32) -> Result<(), String> {
    let mut target_w = width as f64;
    let mut target_h = height as f64;

    if let Ok(Some(monitor)) = window.current_monitor() {
        let scale = monitor.scale_factor();
        let mon_pos = monitor.position();
        let mon_size = monitor.size();

        let mon_x = mon_pos.x as f64 / scale;
        let mon_y = mon_pos.y as f64 / scale;
        let mon_w = mon_size.width as f64 / scale;
        let mon_h = mon_size.height as f64 / scale;

        target_w = target_w.min((mon_w - 16.0).max(110.0));
        target_h = target_h.min((mon_h - 16.0).max(110.0));

        window
            .set_size(LogicalSize::new(target_w, target_h))
            .map_err(|e| e.to_string())?;

        let m = margin as f64;
        let x = (mon_x + mon_w - target_w - m).max(mon_x);
        let y = (mon_y + mon_h - target_h - m).max(mon_y);
        window
            .set_position(LogicalPosition::new(x, y))
            .map_err(|e| e.to_string())?;
    } else {
        window
            .set_size(LogicalSize::new(target_w, target_h))
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn set_window_bounds(
    window: tauri::WebviewWindow,
    width: u32,
    height: u32,
    margin: Option<i32>,
    keep_center: Option<bool>,
) -> Result<(), String> {
    if !keep_center.unwrap_or(false) {
        return position_bottom_right(&window, width, height, margin.unwrap_or(24));
    }

    let mut target_w = width as f64;
    let mut target_h = height as f64;

    if let Ok(Some(monitor)) = window.current_monitor() {
        let scale = monitor.scale_factor();
        let mon_pos = monitor.position();
        let mon_size = monitor.size();
        let mon_x = mon_pos.x as f64 / scale;
        let mon_y = mon_pos.y as f64 / scale;
        let mon_w = mon_size.width as f64 / scale;
        let mon_h = mon_size.height as f64 / scale;

        target_w = target_w.min((mon_w - 16.0).max(110.0));
        target_h = target_h.min((mon_h - 16.0).max(110.0));

        // Preserve current window center so Juno stays where the user dragged it
        let cur_pos = window.outer_position().ok();
        let cur_size = window.outer_size().ok();
        let (center_x, center_y) = match (cur_pos, cur_size) {
            (Some(p), Some(s)) => (
                (p.x as f64 / scale) + (s.width as f64 / scale) / 2.0,
                (p.y as f64 / scale) + (s.height as f64 / scale) / 2.0,
            ),
            _ => (mon_x + mon_w - target_w / 2.0 - 24.0, mon_y + mon_h - target_h / 2.0 - 24.0),
        };

        window
            .set_size(LogicalSize::new(target_w, target_h))
            .map_err(|e| e.to_string())?;

        let min_x = mon_x + 8.0;
        let max_x = (mon_x + mon_w - target_w - 8.0).max(min_x);
        let min_y = mon_y + 8.0;
        let max_y = (mon_y + mon_h - target_h - 8.0).max(min_y);

        let x = (center_x - target_w / 2.0).clamp(min_x, max_x);
        let y = (center_y - target_h / 2.0).clamp(min_y, max_y);
        window
            .set_position(LogicalPosition::new(x, y))
            .map_err(|e| e.to_string())?;
    } else {
        window
            .set_size(LogicalSize::new(target_w, target_h))
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = position_bottom_right(&window, 110, 110, 28);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            set_ignore_cursor_events,
            start_dragging,
            set_window_bounds
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
