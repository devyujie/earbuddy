//! What the earbuds' sound is made of, band by band: the last moment of it
//! is cut into frequencies (a Fourier transform of the samples the endpoint
//! gave), and each of 24 bands says how loud its part of the sound is. The
//! home page's meter draws one column for each, the lowest at the left, so
//! that a bass drum and a cymbal move differently (2026-12-14: until then a
//! column showed how loud the sound was at some moment of the last two
//! seconds, there being one loudness a moment; the owner found "各个声调的
//! 都一样", and asked for the frequencies apart).
//!
//! Nothing of it is a measurement of the earbuds': the computer has no ear
//! (`meter`). A band says how loud the fullest of its frequencies is as the
//! endpoint mixes it, before the volume, on the scale the loudness uses (where
//! the fullest is 100). How a column is made of its band and the volume of now
//! is the meter's own (`SoundMeter`).

use std::sync::OnceLock;

/// How many bands the sound is cut into: one for each of the meter's columns, the lowest frequency at the left.
pub const BANDS: usize = 24;
/// The band edges, from this frequency to this, each band as many times as wide as the one before it (so that they are in tune with how the ear hears pitch).
pub const LOWEST: f32 = 50.0;
pub const HIGHEST: f32 = 16_000.0;
/// How many samples a reading is made of, a power of two as the transform needs: at 48 kHz 42.7 ms of sound, where a moment is 40. No shorter: a shorter window cannot tell the lowest bands' frequencies apart (each 14 Hz wide, and a window of 1024 tells 23 Hz apart at 48 kHz).
const WINDOW: usize = 2048;
/// How loud a sound at its fullest is taken to be, to full scale: as `meter` takes it.
const FULLEST: f32 = 100.0;
/// How much of the way down to a reading that is lower a band moves in one moment: half. A reading that is higher is taken at once, and the meter's columns are brought to them by springs (`SoundMeter`); the half is that one moment's loss (a packet the stream did not give) is not a drop.
const FALL: f32 = 0.5;

/// The shape of the sound an endpoint gives: how a sample is written, and how many of them make a frame.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Shape {
    /// Each sample four bytes, an IEEE floating point from -1 to 1.
    Float { channels: u16, rate: u32 },
    /// Each sample two bytes, a signed whole number that is fullest at 32,767.
    Sixteen { channels: u16, rate: u32 },
}

impl Shape {
    /// The shape as a format says of it (`WAVEFORMATEX`): its tag, its channels, its rate, the bits a sample has, and, where the tag is the extensible one's (`WAVE_FORMAT_EXTENSIBLE`), the first word of the sub-format (`1` for the whole numbers, `3` for the floating point). `None` for a shape not kept here: such a sound is read for its loudness alone.
    pub fn told(tag: u16, channels: u16, rate: u32, bits: u16, sub_format: Option<u32>) -> Option<Shape> {
        if channels == 0 || rate == 0 {
            return None;
        }
        // The whole numbers, the floating point, and the tag that tells of either.
        const PCM: u16 = 0x0001;
        const IEEE_FLOAT: u16 = 0x0003;
        const EXTENSIBLE: u16 = 0xFFFE;
        let whole = (tag == PCM && bits == 16) || (tag == EXTENSIBLE && sub_format == Some(1) && bits == 16);
        let floating = (tag == IEEE_FLOAT && bits == 32) || (tag == EXTENSIBLE && sub_format == Some(3) && bits == 32);
        if whole {
            return Some(Shape::Sixteen { channels, rate });
        }
        if floating {
            return Some(Shape::Float { channels, rate });
        }
        None
    }

    /// How many samples a second the shape has.
    pub fn rate(&self) -> u32 {
        match self {
            Shape::Float { rate, .. } | Shape::Sixteen { rate, .. } => *rate,
        }
    }

    /// How many channels a frame of the shape has.
    fn channels(&self) -> usize {
        match self {
            Shape::Float { channels, .. } | Shape::Sixteen { channels, .. } => *channels as usize,
        }
    }

    /// How many bytes a frame of the shape takes.
    pub fn frame(&self) -> usize {
        self.channels()
            * match self {
                Shape::Float { .. } => 4,
                Shape::Sixteen { .. } => 2,
            }
    }

    /// One sample of a frame, as a number from -1 to 1.
    ///
    /// # Panics
    ///
    /// Where the frame is not `frame()` bytes long or `channel` is not one of its.
    fn sample(&self, frame: &[u8], channel: usize) -> f32 {
        match self {
            Shape::Float { .. } => {
                let at = channel * 4;
                f32::from_le_bytes([frame[at], frame[at + 1], frame[at + 2], frame[at + 3]])
            }
            Shape::Sixteen { .. } => {
                let at = channel * 2;
                f32::from(i16::from_le_bytes([frame[at], frame[at + 1]])) / 32768.0
            }
        }
    }

    /// The sound of one frame, the ears as one number from -1 to 1: the mean of its samples.
    fn mono(&self, frame: &[u8]) -> f32 {
        (0..self.channels()).map(|channel| self.sample(frame, channel)).sum::<f32>() / self.channels() as f32
    }
}

/// What the transform is by: the order the samples are read in, and the turns each stage takes.
struct Tables {
    /// For each place, the place whose bits are the reverse of its own.
    rev: Vec<usize>,
    /// The cosine and the sine of `place` turns of the circle's `n`th part, for each place.
    cos: Vec<f32>,
    sin: Vec<f32>,
}

impl Tables {
    fn of(n: usize) -> Tables {
        let bits = n.trailing_zeros();
        let rev = (0..n)
            .map(|at| {
                let mut flipped = 0;
                for bit in 0..bits {
                    flipped |= ((at >> bit) & 1) << (bits - 1 - bit);
                }
                flipped
            })
            .collect();
        let turns: Vec<f64> = (0..n).map(|at| -(2.0 * std::f64::consts::PI * at as f64) / n as f64).collect();
        Tables { rev, cos: turns.iter().map(|turn| turn.cos() as f32).collect(), sin: turns.iter().map(|turn| turn.sin() as f32).collect() }
    }
}

/// The tables of the window: made once.
static TABLES: OnceLock<Tables> = OnceLock::new();

/// The Fourier transform of as many samples as the tables are of, in place, real and imaginary part apart: samples in, frequencies out, each a complex number in the order of its frequency.
fn transform(re: &mut [f32], im: &mut [f32], tables: &Tables) {
    let n = re.len();
    for (at, &to) in tables.rev.iter().enumerate() {
        if to > at {
            re.swap(at, to);
            im.swap(at, to);
        }
    }
    // Each stage joins what the one before it made, in pairs as long as the stage's half.
    let mut len = 2;
    while len <= n {
        let stride = n / len;
        let mut start = 0;
        while start < n {
            for k in 0..len / 2 {
                let (wr, wi) = (tables.cos[k * stride], tables.sin[k * stride]);
                let (i, j) = (start + k, start + k + len / 2);
                let (xr, xi) = (re[j] * wr - im[j] * wi, re[j] * wi + im[j] * wr);
                re[j] = re[i] - xr;
                im[j] = im[i] - xi;
                re[i] += xr;
                im[i] += xi;
            }
            start += len;
        }
        len *= 2;
    }
}

/// The reading of the sound as it comes: the last samples the endpoint gave are kept, and each time there are new ones the bands are read again.
#[derive(Debug)]
pub struct Analyser {
    shape: Shape,
    /// The last `WINDOW` samples, each where the one before it went.
    samples: Box<[f32]>,
    /// Where the next sample goes.
    at: usize,
    /// How many samples came since the reading began, up to the window's size.
    heard: usize,
    /// For each band, the first of its frequencies in the transform (`edges[BANDS]` is the one past the last of them).
    edges: Box<[usize]>,
    /// The bands as last read, on the loudness's scale, as followed.
    bands: Box<[f32]>,
    /// How the window pares each sample off at its ends (a Hann window), and what it leaves of a sound in all: by that a frequency's amplitude is told off its place in the transform.
    taper: Box<[f32]>,
    spread: f32,
    /// The transform's two parts, made once.
    real: Box<[f32]>,
    imaginary: Box<[f32]>,
    /// For the developer only (the probe in `meter`): the last window's bands before they are followed.
    #[cfg(test)]
    raw: Box<[f32]>,
}

impl Analyser {
    /// With no sample heard yet: the bands are read once the window is full.
    pub fn new(shape: Shape) -> Analyser {
        // Each band's edge is as many times the one before it as every other's: from the lowest to the highest over the bands, each at the first of its frequencies. No band is made of nothing, and none stands past what the rate can say (the half of it).
        let width = (HIGHEST / LOWEST).powf(1.0 / BANDS as f32);
        let mut made: Vec<usize> = Vec::with_capacity(BANDS + 1);
        for band in 0..=BANDS {
            let hz = LOWEST * width.powi(band as i32);
            let bin = (hz * WINDOW as f32 / shape.rate() as f32).floor() as usize;
            made.push(bin.max(made.last().map_or(1, |last| last + 1)).min(WINDOW / 2));
        }
        let taper: Vec<f32> = (0..WINDOW)
            .map(|at| (0.5 - 0.5 * (2.0 * std::f64::consts::PI * at as f64 / WINDOW as f64).cos()) as f32)
            .collect();
        let spread = taper.iter().sum();
        Analyser {
            shape,
            samples: vec![0.0; WINDOW].into_boxed_slice(),
            at: 0,
            heard: 0,
            edges: made.into_boxed_slice(),
            bands: vec![0.0; BANDS].into_boxed_slice(),
            taper: taper.into_boxed_slice(),
            spread,
            real: vec![0.0; WINDOW].into_boxed_slice(),
            imaginary: vec![0.0; WINDOW].into_boxed_slice(),
            #[cfg(test)]
            raw: vec![0.0; BANDS].into_boxed_slice(),
        }
    }

    /// Takes what the endpoint gave since last: frames of the shape's own, in a row. `silent` where the endpoint says of them that nothing is played (their bytes are none of a sound then).
    pub fn take(&mut self, sound: &[u8], silent: bool) {
        let frame = self.shape.frame();
        let mut came = 0;
        for frame in sound.chunks_exact(frame) {
            self.samples[self.at] = if silent { 0.0 } else { self.shape.mono(frame) };
            self.at = (self.at + 1) % WINDOW;
            came += 1;
        }
        if came == 0 {
            return;
        }
        self.heard = (self.heard + came).min(WINDOW);
        if self.heard == WINDOW {
            self.read();
        }
    }

    /// The bands as last read, the lowest first: `None` until the window is full the first time.
    pub fn bands(&self) -> Option<&[f32]> {
        if self.heard == WINDOW {
            Some(&self.bands)
        } else {
            None
        }
    }

    /// How many bytes a frame of the shape takes: what a packet's frames are in, the count of them taken by this.
    pub fn frame(&self) -> usize {
        self.shape.frame()
    }

    /// The last window's bands before they are followed, for the developer's probe (`meter`).
    #[cfg(test)]
    pub fn said(&self) -> &[f32] {
        &self.raw
    }

    /// Reads the bands off the window: the samples as they came, pared at both ends, and the transform of that; the loudest frequency of each band is how loud the band is. (Of all its frequencies together it would be 0 to 8 decibels more, and would move less: read on a machine on 2026-12-14, with the owner's music.)
    fn read(&mut self) {
        let tables = TABLES.get_or_init(|| Tables::of(WINDOW));
        for (at, (real, taper)) in self.real.iter_mut().zip(self.taper.iter()).enumerate() {
            // The oldest sample first: the one at `at` is the newest's next.
            *real = self.samples[(self.at + at) % WINDOW] * taper;
        }
        self.imaginary.fill(0.0);
        transform(&mut self.real, &mut self.imaginary, tables);
        for band in 0..BANDS {
            let loudest = (self.edges[band]..self.edges[band + 1])
                .map(|k| (self.real[k] * self.real[k] + self.imaginary[k] * self.imaginary[k]).sqrt())
                .fold(0.0f32, f32::max);
            // The amplitude of the sine that would stand so in the transform: the window takes half of a sound, and a real sound's is told on both sides of none.
            let amplitude = 2.0 * loudest / self.spread;
            let told = if amplitude > 0.0 { (20.0 * amplitude.log10() + FULLEST).clamp(0.0, FULLEST) } else { 0.0 };
            #[cfg(test)]
            {
                self.raw[band] = told;
            }
            if told >= self.bands[band] {
                self.bands[band] = told;
            } else {
                self.bands[band] += (told - self.bands[band]) * FALL;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const PCM: u16 = 0x0001;
    const IEEE_FLOAT: u16 = 0x0003;
    const EXTENSIBLE: u16 = 0xFFFE;

    /// The sound of tones as one stereo sample: each a sine of its amplitude.
    fn ear(rate: u32, at: usize, tones: &[(f32, f32)]) -> f32 {
        tones.iter().map(|(hz, amplitude)| amplitude * (2.0 * std::f64::consts::PI * f64::from(*hz) * at as f64 / rate as f64).sin() as f32).sum()
    }

    /// Four windows of the tones as frames of the shape, in moments of 40 ms as an endpoint gives them.
    fn moments(shape: Shape, tones: &[(f32, f32)]) -> Vec<Vec<u8>> {
        let moment = shape.frame() * (shape.rate() as usize * 40 / 1000);
        let mut bytes = Vec::with_capacity(WINDOW * 4 * shape.frame());
        for at in 0..WINDOW * 4 {
            let one = ear(shape.rate(), at, tones);
            for _ in 0..shape.channels() {
                match shape {
                    Shape::Float { .. } => bytes.extend_from_slice(&one.to_le_bytes()),
                    Shape::Sixteen { .. } => bytes.extend_from_slice(&((one * 32767.0) as i16).to_le_bytes()),
                }
            }
        }
        assert_eq!(bytes.len(), WINDOW * 4 * shape.frame());
        bytes.chunks(moment).map(<[u8]>::to_vec).collect()
    }

    /// The bands after four windows of the tones came, in moments of 40 ms as an endpoint gives them.
    fn heard(shape: Shape, tones: &[(f32, f32)]) -> Vec<f32> {
        let mut analyser = Analyser::new(shape);
        for moment in moments(shape, tones) {
            analyser.take(&moment, false);
        }
        analyser.bands().expect("the window is full").to_vec()
    }

    /// The band a frequency is in, from the lowest.
    fn band_of(hz: f32) -> usize {
        ((hz / LOWEST).ln() / (HIGHEST / LOWEST).ln() * BANDS as f32) as usize
    }

    #[test]
    fn the_transform_is_what_it_says() {
        let n = 64;
        let tables = Tables::of(n);
        let samples: Vec<f32> = (0..n).map(|at| ((at * 7 % 13) as f32 - 6.0) / 6.0).collect();
        let mut re = samples.clone();
        let mut im = vec![0.0; n];
        transform(&mut re, &mut im, &tables);
        // Each frequency is the sum of the samples, each turned by its place.
        for k in 0..n {
            let told = samples.iter().enumerate().fold((0.0f64, 0.0f64), |(sum, turned), (at, sample)| {
                let turn = -2.0 * std::f64::consts::PI * ((k * at) % n) as f64 / n as f64;
                (sum + *sample as f64 * turn.cos(), turned + *sample as f64 * turn.sin())
            });
            assert!((re[k] as f64 - told.0).abs() < 0.005 && (im[k] as f64 - told.1).abs() < 0.005, "{k}: ({}, {}) for {told:?}", re[k], im[k]);
        }
        // And turned back and summed, they are the samples again.
        for at in 0..n {
            let back = (0..n)
                .map(|k| {
                    let turn = 2.0 * std::f64::consts::PI * ((k * at) % n) as f64 / n as f64;
                    (re[k] as f64 * turn.cos() - im[k] as f64 * turn.sin()) / n as f64
                })
                .sum::<f64>();
            assert!((back - samples[at] as f64).abs() < 0.005, "{at}: {back} for {}", samples[at]);
        }
    }

    #[test]
    fn a_tone_is_heard_in_its_band_and_as_loud_as_it_is() {
        let bands = heard(Shape::Float { channels: 2, rate: 48_000 }, &[(1_000.0, 0.5)]);
        // Half of the fullest is six decibels under it; a tone that falls between two of the transform's places is read a little under that.
        let at = band_of(1_000.0);
        assert_eq!(at, 12);
        assert!((92.0..94.2).contains(&bands[at]), "{at}: {}", bands[at]);
        // What is next to it hears the tone's skirt; further off, nothing.
        for (band, loud) in bands.iter().enumerate() {
            let away = (band as i32 - at as i32).abs();
            if away > 0 {
                assert!(if away == 1 { *loud < bands[at] - 22.0 } else { *loud < 50.0 }, "{band}: {loud}");
            }
        }
    }

    #[test]
    fn a_bass_and_a_cymbal_are_apart() {
        let bands = heard(Shape::Float { channels: 2, rate: 44_100 }, &[(80.0, 0.5), (8_000.0, 0.25)]);
        assert_eq!((band_of(80.0), band_of(8_000.0)), (1, 21));
        assert!((89.0..94.5).contains(&bands[1]), "bass {}", bands[1]);
        assert!((85.0..88.5).contains(&bands[21]), "cymbal {}", bands[21]);
        // Between them, where neither is.
        for band in [6, 12, 16] {
            assert!(bands[band] < 45.0, "{band}: {}", bands[band]);
        }
    }

    #[test]
    fn both_shapes_hear_one_sound() {
        let tones = [(1_000.0, 0.5), (4_000.0, 0.1)];
        let floating = heard(Shape::Float { channels: 2, rate: 48_000 }, &tones);
        let whole = heard(Shape::Sixteen { channels: 2, rate: 48_000 }, &tones);
        for (band, (one, other)) in floating.iter().zip(whole.iter()).enumerate() {
            assert!((one - other).abs() < 0.15, "{band}: {one} and {other}");
        }
        // A mono sound of whole numbers is heard the same.
        let mono = heard(Shape::Sixteen { channels: 1, rate: 48_000 }, &tones);
        for (band, (one, other)) in floating.iter().zip(mono.iter()).enumerate() {
            assert!((one - other).abs() < 0.15, "{band}: {one} and {other}");
        }
    }

    #[test]
    fn nothing_is_read_before_the_window_is_full_and_silence_brings_it_down() {
        let shape = Shape::Float { channels: 2, rate: 48_000 };
        let moments = moments(shape, &[(1_000.0, 0.5)]);
        let mut analyser = Analyser::new(shape);
        // One moment is 40 ms of sound, and the window 42.7: full at the second, when the bands are read, and a reading that is louder than the last is taken at once.
        analyser.take(&moments[0], false);
        assert!(analyser.bands().is_none());
        analyser.take(&moments[1], false);
        assert_eq!(analyser.bands().map(<[f32]>::len), Some(BANDS));
        assert!(analyser.bands().unwrap()[12] > 80.0, "{:?}", analyser.bands());
        // What the endpoint says is silence is silence, whatever its bytes: the tone goes out of the window as silence takes its place, and what falls goes half of the rest of the way down a moment.
        let blank = vec![0x3c; moments[0].len()];
        let mut lower = f32::MAX;
        for _ in 0..30 {
            analyser.take(&blank, true);
            let now = analyser.bands().unwrap()[12];
            assert!(now <= lower, "{now} after {lower}");
            lower = now;
        }
        assert!(lower < 1.0, "{lower}");
    }

    #[test]
    fn the_shapes_a_format_can_tell_and_the_bands_it_cuts() {
        // The constants of the headers (`mmreg.h`, `ksmedia.h`): the two tags, the extensible one's two sub-formats.
        assert_eq!((PCM, IEEE_FLOAT, EXTENSIBLE), (1, 3, 0xFFFE));
        assert_eq!(Shape::told(IEEE_FLOAT, 2, 48_000, 32, None), Some(Shape::Float { channels: 2, rate: 48_000 }));
        assert_eq!(Shape::told(PCM, 2, 44_100, 16, None), Some(Shape::Sixteen { channels: 2, rate: 44_100 }));
        assert_eq!(Shape::told(EXTENSIBLE, 6, 48_000, 32, Some(3)), Some(Shape::Float { channels: 6, rate: 48_000 }));
        assert_eq!(Shape::told(EXTENSIBLE, 1, 16_000, 16, Some(1)), Some(Shape::Sixteen { channels: 1, rate: 16_000 }));
        // What is not kept: a rate's worth of bits that is neither, the other sub-formats, and nothing at all.
        assert_eq!(Shape::told(PCM, 2, 48_000, 24, None), None);
        assert_eq!(Shape::told(EXTENSIBLE, 2, 48_000, 32, Some(1)), None);
        assert_eq!(Shape::told(EXTENSIBLE, 2, 48_000, 32, None), None);
        assert_eq!(Shape::told(PCM, 2, 0, 16, None), None);
        assert_eq!(Shape::told(IEEE_FLOAT, 0, 48_000, 32, None), None);
        // The bands: one more edge than bands, none the frequency of none and none past what the rate can say, each past the one before where the rate can tell them apart (a slow one has no frequencies for the highest bands: they are of nothing, and so read nothing).
        for rate in [48_000, 44_100, 16_000] {
            let edges = Analyser::new(Shape::Float { channels: 2, rate }).edges.clone();
            assert_eq!(edges.len(), BANDS + 1);
            assert!(edges.windows(2).all(|pair| pair[0] <= pair[1]) && edges[0] >= 1 && edges[BANDS] <= WINDOW / 2, "{rate}: {edges:?}");
            if rate < 44_100 {
                continue;
            }
            assert!(edges.windows(2).all(|pair| pair[0] < pair[1]), "{rate}: {edges:?}");
            // The lowest band begins under 50 Hz and the highest a little under 12.5 kHz.
            let hz = |bin: usize| bin as f32 * rate as f32 / WINDOW as f32;
            assert!(hz(edges[0]) <= 50.5 && hz(edges[1]) >= 60.0 && hz(edges[BANDS - 1]) >= 12_400.0, "{rate}: {edges:?}");
        }
    }
}
