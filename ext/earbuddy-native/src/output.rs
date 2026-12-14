//! What the earbuds put out, as the home page's sound meter shows it:
//! read while the app asks for a device, and not at all otherwise.
//!
//! A reading of the devices says which sound endpoints are a device's
//! (`meter::note`); while one device is followed, what its endpoints that
//! play are putting out is read one moment at a time, as `meter` does it on
//! a thread of its own, and shared with TSX as it changes.

use std::sync::{Mutex, PoisonError};
use std::time::Instant;

use nsh_core::prelude::*;

use crate::meter::{self, Followed, MOMENT};

/// What the followed device's outputs put out: of what the sound of the
/// moment is made (how loud each band of its frequencies is, from the lowest
/// up: the home page's meter has a column for each), the volume as it is set
/// now, and how loud the whole of the sound is, in decibels (an estimate,
/// `meter`: the computer has no ear, one pair of earbuds is quieter than it
/// says and another louder). The bands and the volume are given apart for the
/// meter, whose columns are a band's sound made loud with the volume of now:
/// a turn of the knob and the mute move them all together (until 2026-12-14
/// each moment carried the volume of its own time, read a sixteenth of the
/// moments: the knob came in steps, and a mute went out of the columns one by
/// one).
#[derive(Clone, Debug, Default, PartialEq, JsObject)]
pub struct Loudness {
    /// How loud each band of the sound's frequencies is, the lowest first, before the volume, from 0, where nothing is played, to the fullest: what the meter's columns each show. Empty until a reading of the bands came, where no device is followed, and where the endpoint's sound is of no shape kept (`meter`): the meter then shows the level alone, in every column.
    pub bands: Vec<f32>,
    /// The volume set on the endpoint, in decibels (0 at the top), as last read.
    pub gain_db: f32,
    /// The endpoint is muted.
    pub muted: bool,
    /// How loud the moment is: its sound followed closely as it rises and let down slowly as it falls, made loud with the volume of now; 0 where nothing is played or it is muted.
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
    /// it is, with all its moments. Call again whenever what can be seen
    /// changes: the window gone to the tray, or the earbuds gone (while the
    /// window is open the reading goes on whatever page it shows: coming
    /// back to the meter, its columns are as they were).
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
/// says. Each moment is one ask of the thread that reads the endpoints
/// (`meter::sound`), made where the ask may wait (`blocking`) and a fraction
/// of a millisecond in all; the wait between two is the engine's timer, so
/// that between two moments nothing of the app's runs.
async fn measure(run: u64, address: String) {
    let mut followed = Followed::new();
    loop {
        let started = Instant::now();
        let read = address.clone();
        let heard = blocking(move || meter::sound(&meter::endpoints_of(&read))).await;
        // Let go meanwhile by another device or by none: what was heard is of no one now. Nothing is named from here, that the endpoints and their streams are let go at once (they would be in any case: the thread that reads lets them go when it is asked of nothing for two seconds).
        if FOLLOWED.lock().unwrap_or_else(PoisonError::into_inner).0 != run {
            let _ = blocking(|| meter::sound(&[])).await;
            return;
        }
        followed.push(heard.unwrap_or(None));
        let (gain_db, muted) = followed.volume();
        let level = followed.level();
        let bands = followed.bands();
        let shared = global::<Loudness>();
        // Compare against slices first so steady/silent moments allocate nothing at all.
        let changed = shared.with_untracked(|now| now.level != level || now.gain_db != gain_db || now.muted != muted || now.bands.as_slice() != bands);
        if changed {
            shared.set(Loudness { bands: bands.to_vec(), gain_db, muted, level });
        }
        timer(MOMENT.saturating_sub(started.elapsed())).await;
    }
}

/// What a run of moments comes to as TSX is given it.
#[cfg(test)]
fn shown(followed: &Followed) -> Loudness {
    let (gain_db, muted) = followed.volume();
    Loudness { bands: followed.bands().to_vec(), gain_db, muted, level: followed.level() }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::spectrum::BANDS;

    /// The bands are those of the last moment that had them, the level between the lowest and the highest of its sound, and the volume is said with them; at the start there is nothing of any.
    #[test]
    fn shows_the_bands_the_level_and_the_volume() {
        // A moment whose sound before the volume is these decibels, the volume at the top, its bands not read.
        let signal = |db: f32| meter::Heard { power: 10f64.powf(f64::from((db - meter::FULLEST) / 10.0)), gain_db: 0.0, muted: false, bands: None };
        let mut followed = Followed::new();
        // The moments that say nothing of the bands leave none: the meter shows the level in every column.
        followed.push(Some(signal(60.0)));
        assert!(shown(&followed).bands.is_empty());
        let bands: Vec<f32> = (0..BANDS).map(|band| 30.0 + band as f32).collect();
        // Ten decibels down by the knob: the level is, the bands are not.
        followed.push(Some(meter::Heard { bands: Some(bands.clone()), gain_db: -10.0, muted: false, ..signal(60.0) }));
        let loud = shown(&followed);
        assert_eq!(loud.bands, bands);
        // The level: the sound as followed (two moments read of 60 dB, a quarter of the way up each time), ten decibels down by the knob. The bands are the sound's own and do not move with it.
        assert!((loud.level - 16.25).abs() < 0.11, "{}", loud.level);
        assert_eq!((loud.gain_db, loud.muted), (-10.0, false));
        // A mute is nothing at once, the bands as they were: the meter makes nothing of them itself.
        followed.push(Some(meter::Heard { bands: Some(bands.clone()), gain_db: -10.0, muted: true, ..signal(60.0) }));
        let muted = shown(&followed);
        assert_eq!((muted.bands.clone(), muted.level, muted.muted), (bands.clone(), 0.0, true));
        // The bands stay as the last moment that had them says, through moments read not at all.
        followed.push(None);
        assert_eq!(shown(&followed).bands, bands);
        // At the start there is nothing: the meter draws nothing and keeps its width.
        assert_eq!(shown(&Followed::new()), Loudness::default());
        assert_eq!(Loudness::default(), Loudness { bands: Vec::new(), gain_db: 0.0, muted: false, level: 0.0 });
    }
}
