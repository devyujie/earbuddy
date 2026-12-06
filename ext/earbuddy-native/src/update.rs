//! Whether the update that waits for the end of the run can be put in place
//! then. The runtime's updater puts an update in place by renames: every
//! entry of the app's folder aside, and every entry unpacked beside it in.
//! Security software that looks over a program's files (as the program
//! starts, as it writes new ones) has them open for moments, and a rename
//! that meets such a moment is refused, and the whole change undone. So each
//! of those files and folders is asked, as a rename asks it, whether it could
//! be renamed now.

use std::ffi::{OsStr, OsString};
use std::fs;
use std::path::{Path, PathBuf};

use crate::win32;

/// What an update is unpacked into, beside the app (the runtime's updater):
/// a folder named after this process and the app's folder.
const STAGED: &str = ".nsh-updater-staged-";
/// What a putting in place left aside for the next run to take away: it
/// stays where it was put, and is not renamed again.
const OLD: &str = ".nsh-updater-old-";

/// The files and folders the update's putting in place renames that cannot
/// be renamed now, each from the app folder's parent (`EarBuddy/EarBuddy.exe`,
/// `.nsh-updater-staged-1234-EarBuddy/EarBuddy/nsh/bundle.nshc`): none where
/// the update can be put in place now, and where nothing is unpacked to put
/// in place.
pub fn held() -> Vec<String> {
    let Ok(exe) = std::env::current_exe() else {
        return Vec::new();
    };
    // As the runtime's updater finds the app: the folder the running program is in, by its long name.
    let Ok(exe) = fs::canonicalize(exe) else {
        return Vec::new();
    };
    let Some(app) = exe.parent().map(Path::to_path_buf) else {
        return Vec::new();
    };
    let mut folders = vec![app.clone()];
    let mut staged = OsString::from(format!("{STAGED}{}-", std::process::id()));
    staged.push(app.file_name().unwrap_or_default());
    if let Some(beside) = app.parent()
        && beside.join(&staged).is_dir()
    {
        folders.push(beside.join(staged));
    }
    held_in(&folders)
}

/// As [`held`], for the app's folder and the one the update is unpacked in,
/// each named from their parent.
fn held_in(folders: &[PathBuf]) -> Vec<String> {
    // Nothing unpacked: nothing could be put in place by the end of the run, whatever is open.
    if folders.len() < 2 {
        return Vec::new();
    }
    let mut held = Vec::new();
    if let Some(from) = folders.first().and_then(|app| app.parent()) {
        for folder in folders {
            ask(folder, from, &mut held);
        }
    }
    held
}

/// Asks of every entry of `folder`, and of every entry of a folder's in
/// turn, whether it could be renamed now, and names from `from` those that
/// could not.
fn ask(folder: &Path, from: &Path, held: &mut Vec<String>) {
    let Ok(entries) = fs::read_dir(folder) else {
        return;
    };
    for entry in entries.flatten() {
        let (name, path) = (entry.file_name(), entry.path());
        if installer_owned(&name) || name.to_string_lossy().contains(OLD) {
            continue;
        }
        if win32::renameable(&path).is_err()
            && let Ok(noted) = path.strip_prefix(from)
        {
            held.push(noted.to_string_lossy().replace('\\', "/"));
        }
        if entry.file_type().is_ok_and(|kind| kind.is_dir()) {
            ask(&path, from, held);
        }
    }
}

/// The installer's own files (`unins000.exe`, with its `.dat` and `.msg`),
/// which the runtime's updater leaves where the installer put them.
fn installer_owned(name: &OsStr) -> bool {
    let name = name.to_string_lossy().to_ascii_lowercase();
    let Some((stem, extension)) = name.rsplit_once('.') else {
        return false;
    };
    stem.len() == 8 && stem.starts_with("unins") && stem[5..].bytes().all(|b| b.is_ascii_digit()) && ["exe", "dat", "msg"].contains(&extension)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::os::windows::fs::OpenOptionsExt;
    use std::time::{Duration, Instant, SystemTime};

    /// A folder of the test's own under the temporary one, gone when the test is.
    struct Scratch(PathBuf);

    impl Scratch {
        fn new() -> Scratch {
            let unique = SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |since| since.as_nanos());
            let path = std::env::temp_dir().join(format!("earbuddy-update-{}-{unique}", std::process::id()));
            fs::create_dir_all(&path).unwrap();
            Scratch(path)
        }

        /// A file with something in it, and the folders on the way to it.
        fn file(&self, path: &str) -> PathBuf {
            put(&self.0.join(path))
        }
    }

    impl Drop for Scratch {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    /// A file with something in it at `path`, and the folders on the way to it.
    fn put(path: &Path) -> PathBuf {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, b"program").unwrap();
        path.to_path_buf()
    }

    /// Opens `path` for reading, sharing `share`: where what looks over a file just written has it the moment, the opening waits for it to be done.
    fn opened(path: &Path, share: u32) -> fs::File {
        let until = Instant::now() + Duration::from_secs(10);
        loop {
            match fs::OpenOptions::new().read(true).share_mode(share).open(path) {
                Ok(file) => return file,
                Err(error) if error.raw_os_error() == Some(32) && Instant::now() <= until => std::thread::sleep(Duration::from_millis(20)),
                Err(error) => panic!("{}: {error}", path.display()),
            }
        }
    }

    /// Opened for reading, sharing nothing: as a program keeps a file it has to itself.
    fn held_tight(path: &Path) -> fs::File {
        opened(path, 0)
    }

    /// Opened for reading, others let read and write it but none let delete it: as security software holds a file it looks at, and as a rename needs it not to be.
    fn looked_at(path: &Path) -> fs::File {
        // `FILE_SHARE_READ | FILE_SHARE_WRITE`.
        opened(path, 0x0000_0001 | 0x0000_0002)
    }

    /// Whether the path could be renamed within a few seconds: security
    /// software may look at a file just written, and hold it while it does.
    fn lets_go(path: &Path) -> bool {
        let until = Instant::now() + Duration::from_secs(10);
        while win32::renameable(path).is_err() {
            if Instant::now() > until {
                return false;
            }
            std::thread::sleep(Duration::from_millis(20));
        }
        true
    }

    #[test]
    fn a_file_held_open_cannot_be_renamed_and_one_left_alone_can() {
        let scratch = Scratch::new();
        let file = scratch.file("EarBuddy/EarBuddy.exe");
        let scanner = held_tight(&file);
        assert!(matches!(win32::renameable(&file).unwrap_err().raw_os_error(), Some(32)), "the sharing violation a rename is refused with");
        drop(scanner);
        assert!(lets_go(&file));
        assert!(lets_go(file.parent().unwrap()), "a folder is asked as a file is");
        // Others may read and write it, none may delete it: what a rename needs, as a scanner holds a file it looks at.
        let look = looked_at(&file);
        assert!(win32::renameable(&file).is_err());
        drop(look);
        assert!(lets_go(&file));
    }

    #[test]
    fn what_is_held_is_named_and_nothing_else_is() {
        let scratch = Scratch::new();
        let app = scratch.0.join("EarBuddy");
        let unpacked = scratch.0.join(format!(".nsh-updater-staged-{}-EarBuddy", std::process::id())).join("EarBuddy");
        let mut written = Vec::new();
        for root in [&app, &unpacked] {
            for path in ["EarBuddy.exe", "nsh/bundle.nshc", "nsh/assets/nsh-updater.json"] {
                written.push(put(&root.join(path)));
            }
        }
        // What a putting in place left aside, and the installer's own: neither is renamed, open or not.
        let aside = put(&app.join(".nsh-updater-old-7-nsh/bundle.nshc"));
        let theirs = put(&app.join("unins000.dat"));
        // What was just written may be looked at for a moment, as on the computer this was written on.
        for path in written.iter().chain([&aside, &theirs]) {
            assert!(lets_go(path), "{}", path.display());
        }
        let _aside = held_tight(&aside);
        let _theirs = held_tight(&theirs);
        let look = looked_at(&unpacked.join("nsh/bundle.nshc"));

        let folders = [app.clone(), unpacked.clone()];
        assert_eq!(held_in(&folders), [format!(".nsh-updater-staged-{}-EarBuddy/EarBuddy/nsh/bundle.nshc", std::process::id())]);
        drop(look);
        let until = Instant::now() + Duration::from_secs(10);
        while !held_in(&folders).is_empty() {
            assert!(Instant::now() <= until, "{:?}", held_in(&folders));
            std::thread::sleep(Duration::from_millis(20));
        }
        // With nothing unpacked beside the app, nothing could be put in place by the end of a run.
        assert!(held_in(&[app]).is_empty());
    }
}
