//! The control center: one window holding the World Building Lab (`apps/lab`). Its only native work so far is printing
//! the frame rate the lab measures, so it can be read in a terminal on the Mac and in the iPhone's system log, where Tauri
//! sends the app's output.

/// Prints one line of the lab's frame rate to the app's standard output.
#[tauri::command]
fn frames(line: String) {
    println!("frames: {line}");
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![frames])
        .run(tauri::generate_context!())
        .expect("the control center could not start");
}
