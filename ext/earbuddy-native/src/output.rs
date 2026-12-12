//! What the earbuds put out, as the home page's sound meter shows it:
//! read while the app asks for a device, and not at all otherwise.
//!
//! A reading of the devices says which sound endpoints are a device's
//! (`meter::note`); while one device is followed, what its endpoints that
//! play are putting out is read one moment at a time on a blocking thread,
//! as `meter` does it, and shared with TSX as it changes.

use std::sync::{Mutex, PoisonError};
use std::time::Instant;

use nsh_core::prelude::*;

use crate::meter::{self, Followed, MOMENT};

/// The loudness the followed device's outputs put out, in decibels: an
/// estimate, from the sound in the endpoint before the volume and the
/// volume set on it (`meter`). The computer has no ear: one pair of
/// earbuds is quieter than it says and another louder.
#[derive(Clone, Debug, Default, PartialEq, JsObject)]
pub struct Loudness {
    /// The loudness of each moment of the last two seconds, the oldest first (the meter's columns each show one of them, in places of their own), from 0, where nothing is played, to the fullest; `null` where no moment was read yet. Empty where no device is followed.
    pub moments: Vec<Option<f32>>,
    /// The loudness of the moment, followed closely as it rises and let
    /// down slowly as it falls; 0 where nothing is played.
    pub level: f32,
}

/// What the earbuds put out, as Windows says of it.
#[module]
pub struct Output;

/// The device whose outputs are read, by its address, and which reading is
/// the current one: each change of the address starts one, and the reading
/// that is no longer the current one ends.
static FOLLOWED: Mutex<(u64, String)> = Mutex::new((0, String::new()));

#[module]
impl Output {
    /// What the outputs of the followed device put out, read again every
    /// moment while one is followed. Resolves with what TSX reads, which
    /// reads again when a reading finds the sound different from the
    /// moment before.
    ///
    /// # Rust
    ///
    /// It is `async` as every function here that touches a signal is: the
    /// reactive runtime is entered where a task runs, and not in a function
    /// that runs inside the TSX call.
    pub async fn shown() -> Signal<Loudness> {
        global::<Loudness>()
    }

    /// Reads what the outputs of the device with this Bluetooth address
    /// play, until some other device is followed, or `""`, which reads
    /// nothing and shows nothing. An address followed already is left as
    /// it is, with all its moments. Call again whenever what the page shows
    /// changes: the meter's page left, or the window gone to the tray.
    pub async fn follow(address: String) {
        let address = address.trim().to_ascii_uppercase();
        let run = {
            let mut followed = FOLLOWED.lock().unwrap_or_else(PoisonError::into_inner);
            // Followed already, or let go already.
            if followed.1 == address {
                return;
            }
            followed.0 += 1;
            followed.1 = address.clone();
            followed.0
        };
        if address.is_empty() {
            // Nothing is shown of a device that is not followed.
            global::<Loudness>().set(Loudness::default());
            return;
        }
        spawn(measure(run, address));
    }
}

/// Reads the device's outputs moment by moment and shares what each moment
/// says. The reading runs where it may wait (`blocking`) and takes under a
/// millisecond; the wait between two is the engine's timer, so that between
/// two moments nothing of the app's runs.
async fn measure(run: u64, address: String) {
    let mut followed = Followed::new();
    loop {
        let started = Instant::now();
        let read = address.clone();
        let heard = blocking(move || meter::sound(&meter::endpoints_of(&read))).await;
        // Let go meanwhile by another device or by none: what was heard is of no one now.
        if FOLLOWED.lock().unwrap_or_else(PoisonError::into_inner).0 != run {
            return;
        }
        followed.push(heard.ok().flatten());
        let next = shown(&followed);
        let shared = global::<Loudness>();
        if shared.with_untracked(|now| now != &next) {
            shared.set(next);
        }
        timer(MOMENT.saturating_sub(started.elapsed())).await;
    }
}

/// What a run of moments comes to as TSX is given it.
fn shown(followed: &Followed) -> Loudness {
    Loudness { moments: followed.moments().collect(), level: followed.level() }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Two seconds of moments are kept, the oldest let go as one comes, and the level is between the lowest and the highest of them.
    #[test]
    fn shows_the_moments_and_the_level() {
        let mut followed = Followed::new();
        for moment in 0..(meter::MOMENTS + 12) {
            followed.push(Some(20.0 + moment as f32 * 0.5));
        }
        let loud = shown(&followed);
        assert_eq!(loud.moments.len(), meter::MOMENTS);
        // The first twelve were let go.
        // A place for every column, in the width the meter draws them.
        assert_eq!(loud.moments.len(), meter::MOMENTS);
        assert!(loud.moments.iter().all(|moment| moment.is_some()));
        assert_eq!(loud.moments[0], Some(26.0));
        assert_eq!(*loud.moments.last().unwrap(), Some(20.0 + (meter::MOMENTS + 11) as f32 * 0.5));
        assert!(loud.level > 20.0 && loud.level <= 100.0, "{}", loud.level);
        // At the start there is a place for every column and not one moment in them: the meter draws nothing and keeps its width.
        assert_eq!(shown(&Followed::new()).moments.iter().filter(|moment| moment.is_some()).count(), 0);
        assert_eq!(Loudness::default(), Loudness { moments: Vec::new(), level: 0.0 });
    }
}
