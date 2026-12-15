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

/// Half the window size: a 2048-point real FFT is computed via a 1024-point complex FFT plus O(N/2) real unpack.
const HALF: usize = WINDOW / 2;

/// Precomputed bit-reversal and twiddle tables for the half-size complex FFT (`M = WINDOW / 2`)
/// and the real-to-complex unpack stage (`k = 0..M`).
struct RealTables {
    /// Bit-reversal permutation for size `M = HALF`.
    rev: Box<[usize]>,
    /// Stage-contiguous twiddle factors for the size-`M` complex FFT (contiguous per butterfly stage for L1 cache locality).
    stage_cos: Box<[f32]>,
    stage_sin: Box<[f32]>,
    /// Unpack twiddle factors `cos(-2*pi*k/WINDOW)` and `sin(-2*pi*k/WINDOW)` for `k = 0..HALF`.
    unpack_cos: Box<[f32]>,
    unpack_sin: Box<[f32]>,
}

impl RealTables {
    fn of_window() -> RealTables {
        let m = HALF;
        let bits = m.trailing_zeros();
        let rev: Vec<usize> = (0..m)
            .map(|at| {
                let mut flipped = 0;
                for bit in 0..bits {
                    flipped |= ((at >> bit) & 1) << (bits - 1 - bit);
                }
                flipped
            })
            .collect();
        let mut stage_cos = Vec::with_capacity(m - 1);
        let mut stage_sin = Vec::with_capacity(m - 1);
        let mut len = 2usize;
        while len <= m {
            let half = len >> 1;
            let step = -2.0 * std::f64::consts::PI / len as f64;
            for k in 0..half {
                let angle = step * k as f64;
                stage_cos.push(angle.cos() as f32);
                stage_sin.push(angle.sin() as f32);
            }
            len <<= 1;
        }
        let unpack_step = -2.0 * std::f64::consts::PI / WINDOW as f64;
        let unpack_cos: Vec<f32> = (0..m).map(|k| (unpack_step * k as f64).cos() as f32).collect();
        let unpack_sin: Vec<f32> = (0..m).map(|k| (unpack_step * k as f64).sin() as f32).collect();
        RealTables {
            rev: rev.into_boxed_slice(),
            stage_cos: stage_cos.into_boxed_slice(),
            stage_sin: stage_sin.into_boxed_slice(),
            unpack_cos: unpack_cos.into_boxed_slice(),
            unpack_sin: unpack_sin.into_boxed_slice(),
        }
    }
}

/// The half-size real FFT tables: made once.
static REAL_TABLES: OnceLock<RealTables> = OnceLock::new();

/// In-place complex FFT of length `HALF` using stage-contiguous twiddles for maximum cache locality.
fn transform_half(re: &mut [f32; HALF], im: &mut [f32; HALF], tables: &RealTables) {
    for (at, &to) in tables.rev.iter().enumerate() {
        if to > at {
            re.swap(at, to);
            im.swap(at, to);
        }
    }
    let mut tw_base = 0usize;
    let mut len = 2usize;
    while len <= HALF {
        let half = len >> 1;
        let cos = &tables.stage_cos[tw_base..tw_base + half];
        let sin = &tables.stage_sin[tw_base..tw_base + half];
        tw_base += half;
        let mut start = 0usize;
        while start < HALF {
            let (re_lo, re_hi) = re[start..start + len].split_at_mut(half);
            let (im_lo, im_hi) = im[start..start + len].split_at_mut(half);
            for k in 0..half {
                let wr = cos[k];
                let wi = sin[k];
                let rj = re_hi[k];
                let ij = im_hi[k];
                let xr = rj * wr - ij * wi;
                let xi = rj * wi + ij * wr;
                let ri = re_lo[k];
                let ii = im_lo[k];
                re_hi[k] = ri - xr;
                im_hi[k] = ii - xi;
                re_lo[k] = ri + xr;
                im_lo[k] = ii + xi;
            }
            start += len;
        }
        len <<= 1;
    }
}

/// Reference general-length complex FFT tables (kept for unit tests).
#[cfg(test)]
struct Tables {
    rev: Vec<usize>,
    cos: Vec<f32>,
    sin: Vec<f32>,
}

#[cfg(test)]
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

#[cfg(test)]
fn transform(re: &mut [f32], im: &mut [f32], tables: &Tables) {
    let n = re.len();
    for (at, &to) in tables.rev.iter().enumerate() {
        if to > at {
            re.swap(at, to);
            im.swap(at, to);
        }
    }
    let cos = &tables.cos;
    let sin = &tables.sin;
    let mut len = 2;
    while len <= n {
        let half = len >> 1;
        let stride = n / len;
        let mut start = 0;
        while start < n {
            let mut tw = 0;
            for k in 0..half {
                let (wr, wi) = (cos[tw], sin[tw]);
                tw += stride;
                let i = start + k;
                let j = i + half;
                let rj = re[j];
                let ij = im[j];
                let xr = rj * wr - ij * wi;
                let xi = rj * wi + ij * wr;
                let ri = re[i];
                let ii = im[i];
                re[j] = ri - xr;
                im[j] = ii - xi;
                re[i] = ri + xr;
                im[i] = ii + xi;
            }
            start += len;
        }
        len <<= 1;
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
    /// How many trailing samples in the ring buffer are known to be exact zeros, up to `WINDOW`.
    silent_run: usize,
    /// Whether every band has already decayed to zero, so a silent window needs no work at all.
    bands_quiet: bool,
    /// For each band, the first of its frequencies in the transform (`edges[BANDS]` is the one past the last of them).
    edges: Box<[usize]>,
    /// The bands as last read, on the loudness's scale, as followed.
    bands: Box<[f32]>,
    /// How the window pares each sample off at its ends (a Hann window), and what it leaves of a sound in all: by that a frequency's amplitude is told off its place in the transform.
    taper: Box<[f32]>,
    /// `(2.0 / spread)^2`, precomputed so each band computes `10 * log10(max_sq * inv_spread_sq)` without per-bin `sqrt`.
    inv_spread_sq: f32,
    /// Half-size complex FFT working buffers (`HALF = 1024`, fits cleanly in L1 cache).
    real: Box<[f32; HALF]>,
    imaginary: Box<[f32; HALF]>,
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
        let spread: f32 = taper.iter().sum();
        let inv_spread = 2.0 / spread;
        Analyser {
            shape,
            samples: vec![0.0; WINDOW].into_boxed_slice(),
            at: 0,
            heard: 0,
            silent_run: WINDOW,
            bands_quiet: true,
            edges: made.into_boxed_slice(),
            bands: vec![0.0; BANDS].into_boxed_slice(),
            taper: taper.into_boxed_slice(),
            inv_spread_sq: inv_spread * inv_spread,
            real: Box::new([0.0; HALF]),
            imaginary: Box::new([0.0; HALF]),
            #[cfg(test)]
            raw: vec![0.0; BANDS].into_boxed_slice(),
        }
    }

    /// Appends `frames` silent samples into the ring buffer without allocating or decoding bytes.
    /// Returns `true` if at least one frame was ingested.
    pub fn ingest_silence(&mut self, frames: usize) -> bool {
        if frames == 0 {
            return false;
        }
        if frames >= WINDOW {
            self.samples.fill(0.0);
            self.at = 0;
            self.heard = WINDOW;
            self.silent_run = WINDOW;
            return true;
        }
        let first = (WINDOW - self.at).min(frames);
        self.samples[self.at..self.at + first].fill(0.0);
        let rest = frames - first;
        if rest > 0 {
            self.samples[..rest].fill(0.0);
        }
        self.at = (self.at + frames) & (WINDOW - 1);
        self.heard = (self.heard + frames).min(WINDOW);
        self.silent_run = (self.silent_run + frames).min(WINDOW);
        true
    }

    /// Appends raw audio frames into the ring buffer without running the FFT yet.
    /// Callers that drain multiple WASAPI packets per moment call `ingest` for each packet
    /// and `analyze()` once at the end, avoiding redundant transforms.
    pub fn ingest(&mut self, sound: &[u8], silent: bool) -> bool {
        let frame_bytes = self.shape.frame();
        if silent {
            return self.ingest_silence(sound.len() / frame_bytes);
        }
        let mut came = 0usize;
        let mut at = self.at;
        let mut any_nonzero = false;
        let samples = &mut *self.samples;
        const MASK: usize = WINDOW - 1;
        match self.shape {
            Shape::Float { channels: 2, .. } => {
                for chunk in sound.chunks_exact(8) {
                    let l = f32::from_le_bytes([chunk[0], chunk[1], chunk[2], chunk[3]]);
                    let r = f32::from_le_bytes([chunk[4], chunk[5], chunk[6], chunk[7]]);
                    let s = (l + r) * 0.5;
                    if s != 0.0 {
                        any_nonzero = true;
                    }
                    samples[at] = s;
                    at = (at + 1) & MASK;
                    came += 1;
                }
            }
            Shape::Sixteen { channels: 2, .. } => {
                const SCALE: f32 = 0.5 / 32768.0;
                for chunk in sound.chunks_exact(4) {
                    let l = f32::from(i16::from_le_bytes([chunk[0], chunk[1]]));
                    let r = f32::from(i16::from_le_bytes([chunk[2], chunk[3]]));
                    let s = (l + r) * SCALE;
                    if s != 0.0 {
                        any_nonzero = true;
                    }
                    samples[at] = s;
                    at = (at + 1) & MASK;
                    came += 1;
                }
            }
            Shape::Float { channels: 1, .. } => {
                for chunk in sound.chunks_exact(4) {
                    let s = f32::from_le_bytes([chunk[0], chunk[1], chunk[2], chunk[3]]);
                    if s != 0.0 {
                        any_nonzero = true;
                    }
                    samples[at] = s;
                    at = (at + 1) & MASK;
                    came += 1;
                }
            }
            Shape::Sixteen { channels: 1, .. } => {
                const SCALE: f32 = 1.0 / 32768.0;
                for chunk in sound.chunks_exact(2) {
                    let s = f32::from(i16::from_le_bytes([chunk[0], chunk[1]])) * SCALE;
                    if s != 0.0 {
                        any_nonzero = true;
                    }
                    samples[at] = s;
                    at = (at + 1) & MASK;
                    came += 1;
                }
            }
            _ => {
                let shape = self.shape;
                for frame in sound.chunks_exact(frame_bytes) {
                    let s = shape.mono(frame);
                    if s != 0.0 {
                        any_nonzero = true;
                    }
                    samples[at] = s;
                    at = (at + 1) & MASK;
                    came += 1;
                }
            }
        }
        if came == 0 {
            return false;
        }
        self.at = at;
        self.heard = (self.heard + came).min(WINDOW);
        if any_nonzero {
            self.silent_run = 0;
            self.bands_quiet = false;
        } else {
            self.silent_run = (self.silent_run + came).min(WINDOW);
        }
        true
    }

    /// Runs the frequency analysis once over the current window (if full).
    pub fn analyze(&mut self) {
        if self.heard == WINDOW {
            self.read();
        }
    }

    /// Takes what the endpoint gave since last: frames of the shape's own, in a row. `silent` where the endpoint says of them that nothing is played (their bytes are none of a sound then).
    #[cfg(test)]
    pub fn take(&mut self, sound: &[u8], silent: bool) {
        if self.ingest(sound, silent) {
            self.analyze();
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
        // Fast path: when every sample in the window is zero, the FFT is identically zero.
        // Decay existing bands without paying for a 2048-point FFT, and skip entirely once settled.
        if self.silent_run >= WINDOW {
            #[cfg(test)]
            self.raw.fill(0.0);
            if self.bands_quiet {
                return;
            }
            let mut still_active = false;
            for band in self.bands.iter_mut() {
                if *band > 0.0 {
                    *band *= 1.0 - FALL;
                    if *band < 0.05 {
                        *band = 0.0;
                    } else {
                        still_active = true;
                    }
                }
            }
            self.bands_quiet = !still_active;
            return;
        }
        let tables = REAL_TABLES.get_or_init(RealTables::of_window);
        // Pack 2048 Hann-windowed real samples as 1024 complex pairs: `z[m] = x[2m] + i*x[2m+1]`.
        let samples = &*self.samples;
        let taper = &*self.taper;
        let at = self.at;
        const MASK: usize = WINDOW - 1;
        if at & 1 == 0 {
            // Even offset: both segments align on pairs so we avoid per-sample modulo completely.
            let tail_pairs = (WINDOW - at) >> 1;
            for m in 0..tail_pairs {
                let s = at + (m << 1);
                let t = m << 1;
                self.real[m] = samples[s] * taper[t];
                self.imaginary[m] = samples[s + 1] * taper[t + 1];
            }
            let head_pairs = at >> 1;
            for m in 0..head_pairs {
                let s = m << 1;
                let t = (tail_pairs + m) << 1;
                self.real[tail_pairs + m] = samples[s] * taper[t];
                self.imaginary[tail_pairs + m] = samples[s + 1] * taper[t + 1];
            }
        } else {
            for m in 0..HALF {
                let t = m << 1;
                let s0 = (at + t) & MASK;
                let s1 = (s0 + 1) & MASK;
                self.real[m] = samples[s0] * taper[t];
                self.imaginary[m] = samples[s1] * taper[t + 1];
            }
        }
        transform_half(&mut self.real, &mut self.imaginary, tables);
        let inv_spread_sq = self.inv_spread_sq;
        let re = &*self.real;
        let im = &*self.imaginary;
        let ucos = &*tables.unpack_cos;
        let usin = &*tables.unpack_sin;
        let mut still_active = false;
        for band in 0..BANDS {
            let start = self.edges[band];
            let end = self.edges[band + 1];
            let mut max_sq = 0.0f32;
            for k in start..end {
                let mag_sq = if k < HALF {
                    // Unpack exact bin `k` of the 2048-point real FFT in registers without storing a 2048-element output buffer.
                    let c = HALF - k;
                    let rk = re[k];
                    let ik = im[k];
                    let rc = re[c];
                    let ic = im[c];
                    let er = 0.5 * (rk + rc);
                    let ei = 0.5 * (ik - ic);
                    let or = 0.5 * (ik + ic);
                    let oi = 0.5 * (rc - rk);
                    let wr = ucos[k];
                    let wi = usin[k];
                    let xr = er + (or * wr - oi * wi);
                    let xi = ei + (or * wi + oi * wr);
                    xr * xr + xi * xi
                } else {
                    // Nyquist bin (`k == HALF`).
                    let nyq = re[0] - im[0];
                    nyq * nyq
                };
                if mag_sq > max_sq {
                    max_sq = mag_sq;
                }
            }
            // The amplitude of the sine that would stand so in the transform: the window takes half of a sound, and a real sound's is told on both sides of none.
            // `20 * log10(2 * sqrt(max_sq) / spread) == 10 * log10(max_sq * (2 / spread)^2)`.
            let power = max_sq * inv_spread_sq;
            let told = if power > 0.0 { (10.0 * power.log10() + FULLEST).clamp(0.0, FULLEST) } else { 0.0 };
            #[cfg(test)]
            {
                self.raw[band] = told;
            }
            if told >= self.bands[band] {
                self.bands[band] = told;
            } else {
                self.bands[band] += (told - self.bands[band]) * FALL;
                if self.bands[band] < 0.05 {
                    self.bands[band] = 0.0;
                }
            }
            if self.bands[band] > 0.0 {
                still_active = true;
            }
        }
        self.bands_quiet = !still_active;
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

    #[test]
    fn batched_ingest_and_silence_fast_path_match_expected_behaviour() {
        let shape = Shape::Float { channels: 2, rate: 48_000 };
        let chunks = moments(shape, &[(1_000.0, 0.5)]);
        let mut batched = Analyser::new(shape);
        // Feed 10 ms sub-packets as WASAPI loopback delivers them, then analyze once per 40 ms moment.
        for chunk in &chunks {
            for sub in chunk.chunks(chunk.len() / 4) {
                batched.ingest(sub, false);
            }
            batched.analyze();
        }
        let peak = batched.bands().expect("window full")[band_of(1_000.0)];
        assert!((92.0..94.2).contains(&peak), "batched peak: {peak}");

        // Pure silence via `ingest_silence` decays smoothly to exact zero and settles cleanly.
        for _ in 0..40 {
            batched.ingest_silence(48_000 * 40 / 1000);
            batched.analyze();
        }
        assert!(batched.bands().unwrap().iter().all(|&b| b == 0.0), "settled silence: {:?}", batched.bands());
        assert!(batched.bands_quiet);

        // New sound wakes immediately out of the quiet fast path.
        for chunk in &chunks[..2] {
            batched.ingest(chunk, false);
        }
        batched.analyze();
        assert!(!batched.bands_quiet);
        assert!(batched.bands().unwrap()[band_of(1_000.0)] > 85.0);
    }

    #[test]
    fn half_size_real_fft_matches_full_complex_fft_across_all_bins() {
        let samples: Vec<f32> = (0..WINDOW).map(|i| (((i * 13 + 5) % 29) as f32 - 14.0) / 14.0).collect();
        // Full 2048-point complex FFT reference.
        let full_tables = Tables::of(WINDOW);
        let mut full_re = samples.clone();
        let mut full_im = vec![0.0f32; WINDOW];
        transform(&mut full_re, &mut full_im, &full_tables);

        // Half-size 1024-point real-to-complex FFT + unpack.
        let real_tables = RealTables::of_window();
        let mut re = Box::new([0.0f32; HALF]);
        let mut im = Box::new([0.0f32; HALF]);
        for m in 0..HALF {
            re[m] = samples[m * 2];
            im[m] = samples[m * 2 + 1];
        }
        transform_half(&mut re, &mut im, &real_tables);
        for k in 1..HALF {
            let c = HALF - k;
            let er = 0.5 * (re[k] + re[c]);
            let ei = 0.5 * (im[k] - im[c]);
            let or = 0.5 * (im[k] + im[c]);
            let oi = 0.5 * (re[c] - re[k]);
            let wr = real_tables.unpack_cos[k];
            let wi = real_tables.unpack_sin[k];
            let xr = er + (or * wr - oi * wi);
            let xi = ei + (or * wi + oi * wr);
            assert!((xr - full_re[k]).abs() < 0.01 && (xi - full_im[k]).abs() < 0.01, "bin {k}: ({xr}, {xi}) vs ({}, {})", full_re[k], full_im[k]);
        }
        // Nyquist bin.
        let nyq = re[0] - im[0];
        assert!((nyq - full_re[HALF]).abs() < 0.01 && full_im[HALF].abs() < 0.01, "nyquist: {nyq} vs ({}, {})", full_re[HALF], full_im[HALF]);
    }
}
