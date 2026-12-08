//! How the app's update reaches the web: the way the browsers' traffic
//! goes, through the proxy the system's settings name where one is set,
//! and straight out otherwise, and again straight out where the proxy does
//! not answer.
//!
//! The runtime's HTTP hears of a proxy from the environment, and once, as
//! the process starts: a proxy turned on after that is not followed. The
//! update is therefore always asked for by a way of the app's own
//! (`nsh_core::runtime::set_updater_transport`), which reads Windows'
//! setting for every request it makes and says which way each one went
//! ([`route`]). What is checked of what arrives (the signature, the
//! version, the size, the hash) the runtime still checks.

use std::io::Read;
use std::sync::atomic::{AtomicU8, Ordering};
use std::sync::mpsc::{self, RecvTimeoutError, SyncSender};
use std::time::Duration;

use nsh_core::access::{UrlParts, parse_url, resolve_reference};
use nsh_core::runtime::{UpdaterSink, set_updater_transport};

use crate::win32;

/// Redirects followed before the last response is answered as it is.
const MAX_REDIRECTS: u32 = 20;
/// Bytes read from a body at a time.
const CHUNK: usize = 64 << 10;
/// To make a connection by.
const CONNECT: Duration = Duration::from_secs(30);
/// For the answer's head by, once the request is sent.
const RESPONSE: Duration = Duration::from_secs(60);
/// How long a body may go on arriving, a byte coming at least that often.
const STALL: Duration = Duration::from_secs(60);
/// How long a body may take altogether. An update is some megabytes: this is
/// for a network that crawls, and is what ends, at the latest, a reading
/// left to itself in [`read`].
const BUDGET: Duration = Duration::from_secs(30 * 60);

/// Makes the app's update go by a way of the app's own, as the browsers'
/// traffic goes: through the proxy the system's settings name where one is
/// set, and straight out where none is. The setting is read again for every
/// request, so one turned on or off since is followed. A proxy the
/// environment names is kept, as what the app was started with. Call before
/// the first look for an update.
///
/// A proxy that does not answer is not waited on past [`PROXY_CONNECT`]:
/// the request is made again straight out, so that an update still comes
/// where the proxy program is closed, and [`route`] says which way took.
///
/// The proxy, as `http://<host>:<port>`; an empty string where the system
/// names none (one that a script names is not read).
pub fn follow_system_proxy() -> String {
    // The way is the app's own from the first call on; it reads the setting itself, every time.
    set_updater_transport(get);
    win32::system_proxy().unwrap_or_default()
}

/// How the last request went. It is said once the request is over: a way that was tried and did not answer is not the way that took.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Went {
    /// No request yet, or none of the update's.
    Nothing,
    /// Straight out, as no proxy is named: `reached` says whether the answer came.
    Direct { reached: bool },
    /// Through the proxy the system names.
    Proxy,
    /// The proxy did not answer, and the request went through straight out.
    ProxyThenDirect,
    /// The proxy did not answer, and nor did the straight way.
    Neither,
}

impl Went {
    fn code(self) -> u8 {
        match self {
            Self::Nothing => 0,
            Self::Direct { reached: true } => 1,
            Self::Proxy => 2,
            Self::ProxyThenDirect => 3,
            Self::Direct { reached: false } => 4,
            Self::Neither => 5,
        }
    }

    fn of(code: u8) -> Self {
        match code {
            1 => Self::Direct { reached: true },
            2 => Self::Proxy,
            3 => Self::ProxyThenDirect,
            4 => Self::Direct { reached: false },
            5 => Self::Neither,
            _ => Self::Nothing,
        }
    }

    /// As the interface has it: `""` until a request went.
    fn told(self) -> &'static str {
        match self {
            Self::Nothing => "",
            Self::Direct { reached: true } => "direct",
            Self::Proxy => "proxy",
            Self::ProxyThenDirect => "proxy then direct",
            Self::Direct { reached: false } => "direct, not reached",
            Self::Neither => "neither reached",
        }
    }
}

/// How the last request of the update went.
static ROUTE: AtomicU8 = AtomicU8::new(0);

/// How the last request of the update went, for the interface to say: `""` until there was one, then `"direct"`, `"proxy"`, `"proxy then direct"`, `"direct, not reached"` or `"neither reached"`.
pub fn route() -> &'static str {
    Went::of(ROUTE.load(Ordering::Relaxed)).told()
}

/// To make a connection through the proxy by: what a proxy that is running answers in, so that one that is not is left early and the request goes straight out.
const PROXY_CONNECT: Duration = Duration::from_secs(8);

/// The app's way of asking for the update, as
/// [`nsh_core::runtime::set_updater_transport`] wants it: `url` from byte
/// `from` on, each piece to `sink` as it arrives, with its place in the
/// resource and the resource's size once known. A server that ignores the
/// range sends from the start.
fn get(url: &str, from: u64, sink: UpdaterSink<'_>) -> Result<(), String> {
    transfer(url, from, sink, STALL)
}

fn transfer(url: &str, from: u64, mut sink: UpdaterSink<'_>, stall: Duration) -> Result<(), String> {
    let mut current = url.to_owned();
    for hop in 0..=MAX_REDIRECTS {
        let (agent, response) = fetch(&current, from)?;
        let status = response.status().as_u16();
        if matches!(status, 301 | 302 | 303 | 307 | 308) {
            // Followed here rather than by the client, so that `Range` and `Accept-Encoding` go with every hop, and every hop is gone to only where the runtime's own way goes.
            let next = header(&response, "location").map(|location| resolve_reference(&current, location.trim()));
            let Some(next) = next else { return Err(format!("HTTP {status}")) };
            if hop == MAX_REDIRECTS {
                return Err("too many redirects".to_owned());
            }
            if !redirect_allowed(&current, &next) {
                return Err(format!("redirect to non-HTTPS URL {next:?} (plain HTTP stays on the feed's origin)"));
            }
            current = next;
            continue;
        }
        let content_range = header(&response, "content-range").map(str::to_owned);
        let length = header(&response, "content-length").and_then(|value| value.trim().parse().ok());
        // Nothing to add: all of it is there already, or the range sent is not the one asked for.
        let Some(place) = where_from(from, status, length, content_range.as_deref()).map_err(|status| format!("HTTP {status}"))? else {
            return Ok(());
        };
        let received = read(agent, response, place, stall, &mut sink)?;
        if let Some(of) = place.of
            && received < of
        {
            return Err(format!("truncated response ({received} of {of} bytes)"));
        }
        return Ok(());
    }
    Err("too many redirects".to_owned())
}

/// What an answer's head says of the body that follows it.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Place {
    /// The byte of the resource the body starts at: `from` where the range asked for was given, the start where the whole is sent.
    at: u64,
    /// How long the resource is, where said.
    total: Option<u64>,
    /// How long the body is, where said: a shorter one did not all arrive.
    of: Option<u64>,
}

/// Where the body of an answer to a request from byte `from` stands in the
/// resource. `Ok(None)`: nothing to add, as where all of it is there
/// already (HTTP 416) or the range sent is not the one asked for. `Err`:
/// the status, where the answer was neither.
fn where_from(from: u64, status: u16, content_length: Option<u64>, said_range: Option<&str>) -> Result<Option<Place>, u16> {
    if from > 0 && status == 206 {
        return Ok(said_range
            .and_then(content_range)
            .filter(|(start, len, _)| *start == from && content_length.is_none_or(|said| said == *len))
            .map(|(start, len, total)| Place { at: start, total, of: Some(len) }));
    }
    if from > 0 && status == 416 {
        return Ok(None);
    }
    if status == 200 {
        return Ok(Some(Place { at: 0, total: content_length, of: content_length }));
    }
    Err(status)
}

/// What the thread reading the body says as it goes.
enum Arriving {
    /// The bytes that came, in the order of the resource.
    Bytes(Vec<u8>),
    /// The last of them: how the reading ended.
    Over(Result<(), String>),
}

/// Hands the body over as it arrives, and says so where it stops arriving
/// for `stall`: the client bounds the connecting and the waiting for the
/// head, and not this. The reading has a thread of its own, since a reading
/// in progress cannot be ended from another thread here: where the body
/// stops, that thread is left to it until the connection does, and at the
/// latest until the client's `BUDGET` for a body is up.
fn read(agent: ureq::Agent, response: ureq::http::Response<ureq::Body>, place: Place, stall: Duration, sink: UpdaterSink<'_>) -> Result<u64, String> {
    let (arriving, next) = mpsc::sync_channel(4);
    let reading = std::thread::Builder::new().name("earbuddy-update".to_owned()).spawn(move || {
        let (_, body) = response.into_parts();
        let mut reader = body.into_with_config().reader();
        let over = read_all(&mut reader, &arriving);
        let _ = arriving.send(Arriving::Over(over));
    });
    if reading.is_err() {
        return Err("the reading of it could not be started".to_owned());
    }
    let mut at = place.at;
    let mut received: u64 = 0;
    loop {
        match next.recv_timeout(stall) {
            Ok(Arriving::Bytes(bytes)) => {
                received = received.saturating_add(bytes.len() as u64);
                if let Err(error) = sink(at, &bytes, place.total) {
                    return Err(error);
                }
                at = at.saturating_add(bytes.len() as u64);
            }
            Ok(Arriving::Over(over)) => {
                over?;
                return Ok(received);
            }
            Err(RecvTimeoutError::Timeout) => {
                // Ends the reading where the platform lets a socket be shut under a read in progress; elsewhere the thread ends with the client's budget for the body.
                agent.shutdown();
                return Err(format!("download stalled (no data for {}s)", stall.as_secs()));
            }
            // The thread is gone without saying how: it panicked.
            Err(RecvTimeoutError::Disconnected) => return Err("the reading of it went away".to_owned()),
        }
    }
}

/// Reads the whole body, each piece sent on as it came; ends when nothing
/// more takes them.
fn read_all(reader: &mut impl Read, arriving: &SyncSender<Arriving>) -> Result<(), String> {
    loop {
        let mut buffer = vec![0u8; CHUNK];
        match reader.read(&mut buffer) {
            Ok(0) => return Ok(()),
            Ok(got) => {
                buffer.truncate(got);
                if arriving.send(Arriving::Bytes(buffer)).is_err() {
                    return Ok(());
                }
            }
            Err(error) => return Err(error.to_string()),
        }
    }
}

/// One request, its answer as it comes: a redirect is for the caller to follow.
/// Through the proxy where one is named for the address, and where that one
/// does not answer, again straight out. Which way took is said ([`route`])
/// once the request is over, and as it went: a way with no answer is not
/// said to be the one that reached.
fn fetch(url: &str, from: u64) -> Result<(ureq::Agent, ureq::http::Response<ureq::Body>), String> {
    let Some(proxy) = proxy_for(url) else {
        let answer = ask(url, from, None, CONNECT);
        ROUTE.store(Went::Direct { reached: answer.is_ok() }.code(), Ordering::Relaxed);
        return answer;
    };
    match ask(url, from, Some(proxy), PROXY_CONNECT) {
        Ok(found) => {
            ROUTE.store(Went::Proxy.code(), Ordering::Relaxed);
            Ok(found)
        }
        Err(through) => {
            let answer = ask(url, from, None, CONNECT).map_err(|direct| format!("through the proxy: {through}; straight out: {direct}"));
            ROUTE.store(if answer.is_ok() { Went::ProxyThenDirect } else { Went::Neither }.code(), Ordering::Relaxed);
            answer
        }
    }
}

/// One request, through `proxy` where there is one, waiting `connect` for the connection.
fn ask(url: &str, from: u64, proxy: Option<ureq::Proxy>, connect: Duration) -> Result<(ureq::Agent, ureq::http::Response<ureq::Body>), String> {
    let agent = ureq::Agent::new_with_config(
        ureq::Agent::config_builder()
            .http_status_as_error(false)
            .tls_config(ureq::tls::TlsConfig::builder().root_certs(ureq::tls::RootCerts::PlatformVerifier).build())
            .proxy(proxy)
            .max_redirects(0)
            .max_redirects_will_error(false)
            .timeout_connect(Some(connect))
            .timeout_recv_response(Some(RESPONSE))
            .timeout_recv_body(Some(BUDGET))
            .build(),
    );
    // No transparent compression: the places of the bytes in the resource, and the hash the manifest has of it, are of the bytes as they are stored.
    let mut request = agent.get(url).header("Accept-Encoding", "identity");
    if from > 0 {
        request = request.header("Range", format!("bytes={from}-"));
    }
    let response = request.call().map_err(|error| error.to_string())?;
    Ok((agent, response))
}

/// The proxy a request of `url` is made through: the one the environment
/// names, else Windows' for anywhere but this computer, which a proxy has
/// nothing to do with.
fn proxy_for(url: &str) -> Option<ureq::Proxy> {
    if to_this_computer(url) {
        return None;
    }
    ureq::Proxy::try_from_env().or_else(|| win32::system_proxy().and_then(|address| ureq::Proxy::new(&address).ok()))
}

/// Whether a request from `from` may be followed to `to`: HTTPS (or this
/// computer over HTTP) always; plain HTTP only from plain HTTP on the same
/// origin, as the runtime's own way has it.
fn redirect_allowed(from: &str, to: &str) -> bool {
    if is_updater_url(to) {
        return true;
    }
    let origin = |url| parse_url(url).filter(|parts| parts.scheme == "http").map(|parts| (parts.host, parts.port.unwrap_or(80)));
    origin(from).is_some_and(|from| origin(to) == Some(from))
}

/// HTTPS, or plain HTTP to this computer: the addresses an update is asked
/// at, so the ones a request may always be followed to.
fn is_updater_url(url: &str) -> bool {
    parse_url(url).is_some_and(|parts| parts.scheme == "https" || plain_to_this_computer(&parts))
}

/// Plain HTTP addressed to this computer (`http://127.0.0.1`, `http://localhost`, `http://[::1]`).
fn to_this_computer(url: &str) -> bool {
    parse_url(url).is_some_and(|parts| plain_to_this_computer(&parts))
}

fn plain_to_this_computer(parts: &UrlParts<'_>) -> bool {
    parts.scheme == "http" && matches!(parts.host.as_str(), "127.0.0.1" | "localhost" | "::1" | "[::1]")
}

/// First value of header `name`, ASCII case-insensitive.
fn header<'a, T>(response: &'a ureq::http::Response<T>, name: &str) -> Option<&'a str> {
    response.headers().get(name).and_then(|value| value.to_str().ok())
}

/// `Content-Range: bytes <start>-<end>/<total>`: where the piece starts,
/// how long it is, and how long the resource is where said.
fn content_range(value: &str) -> Option<(u64, u64, Option<u64>)> {
    fn digits(part: &str) -> Option<u64> {
        (!part.is_empty() && part.bytes().all(|byte| byte.is_ascii_digit())).then(|| part.parse().ok()).flatten()
    }
    let (unit, rest) = value.trim().split_once(' ')?;
    if !unit.eq_ignore_ascii_case("bytes") {
        return None;
    }
    let (range, total) = rest.trim_start().split_once('/')?;
    let (start, end) = range.split_once('-')?;
    let (start, end) = (digits(start)?, digits(end)?);
    let len = end.checked_sub(start)?.checked_add(1)?;
    let total = match total.trim() {
        "*" => None,
        total => Some(digits(total)?),
    };
    Some((start, len, total))
}

#[cfg(test)]
mod tests {
    use std::io::{BufRead, BufReader, Write};
    use std::net::{SocketAddr, TcpListener, TcpStream};

    use super::*;

    /// What a request asked: its head, lower-cased.
    fn asked(reader: &mut BufReader<TcpStream>) -> String {
        let mut request = String::new();
        loop {
            let mut line = String::new();
            if reader.read_line(&mut line).unwrap() == 0 || line == "\r\n" {
                return request;
            }
            request.push_str(&line.to_ascii_lowercase());
        }
    }

    /// An answer on the connection: the status and the headers, then the body.
    fn answer(stream: &mut TcpStream, head: &str, body: &[u8]) {
        stream.write_all(format!("HTTP/1.1 {head}\r\nconnection: close\r\n\r\n").as_bytes()).unwrap();
        stream.write_all(body).unwrap();
        stream.flush().unwrap();
    }

    /// Answers `requests` requests on this computer, each as `by` answers what it asked;
    /// says where, and hands what was asked once all were.
    fn serving(requests: usize, by: impl Fn(&str, &mut TcpStream) + Send + 'static) -> (SocketAddr, std::thread::JoinHandle<Vec<String>>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let at = listener.local_addr().unwrap();
        let served = std::thread::spawn(move || {
            let mut asked_for = Vec::new();
            for _ in 0..requests {
                let (mut stream, _) = listener.accept().unwrap();
                let request = asked(&mut BufReader::new(stream.try_clone().unwrap()));
                by(&request, &mut stream);
                asked_for.push(request);
            }
            asked_for
        });
        (at, served)
    }

    /// Keeps what `sink` is told, for the test to look at.
    fn keeping(pieces: &mut Vec<(u64, String, Option<u64>)>) -> impl FnMut(u64, &[u8], Option<u64>) -> Result<(), String> + '_ {
        move |at, bytes, total| {
            pieces.push((at, String::from_utf8_lossy(bytes).into_owned(), total));
            Ok(())
        }
    }

    #[test]
    fn the_way_is_said_as_a_request_went() {
        // Each way is kept and read back as itself.
        for went in [Went::Nothing, Went::Direct { reached: true }, Went::Proxy, Went::ProxyThenDirect, Went::Direct { reached: false }, Went::Neither] {
            assert_eq!(Went::of(went.code()), went);
        }
        assert_eq!(Went::Nothing.told(), "");
        assert_eq!(Went::Direct { reached: true }.told(), "direct");
        assert_eq!(Went::Proxy.told(), "proxy");
        assert_eq!(Went::ProxyThenDirect.told(), "proxy then direct");
        // A way that was tried and did not answer is not said to have reached.
        assert_eq!(Went::Direct { reached: false }.told(), "direct, not reached");
        assert_eq!(Went::Neither.told(), "neither reached");
        assert_eq!(Went::of(99), Went::Nothing);
    }

    #[test]
    fn the_update_is_asked_for_as_the_runtime_asks() {
        let (at, served) = serving(7, |request, stream| match request.split(' ').nth(1).unwrap_or("") {
            "/moved" => answer(stream, "302 Found\r\ncontent-length: 0\r\nlocation: /there", b""),
            "/elsewhere" => answer(stream, "302 Found\r\ncontent-length: 0\r\nlocation: http://example.com/x", b""),
            "/there" if request.contains("\r\nrange: bytes=6-\r\n") => answer(stream, "206 Partial Content\r\ncontent-range: bytes 6-10/11\r\ncontent-length: 5", b"world"),
            "/missing" => answer(stream, "404 Not Found\r\ncontent-length: 0", b""),
            "/cut" => answer(stream, "200 OK\r\ncontent-length: 10", b"abc"),
            "/whole" => answer(stream, "416 Range Not Satisfiable\r\ncontent-length: 0", b""),
            _ => answer(stream, "200 OK\r\ncontent-length: 5", b"hello"),
        });
        let (mut moved, mut missing, mut cut, mut whole, mut plain, mut elsewhere) = Default::default();
        // A redirect is followed, and the range asked for is asked for again on the other side.
        assert_eq!(get(&format!("http://{at}/moved"), 6, &mut keeping(&mut moved)), Ok(()));
        assert_eq!(moved, [(6, "world".to_owned(), Some(11))]);
        assert_eq!(get(&format!("http://{at}/missing"), 0, &mut keeping(&mut missing)), Err("HTTP 404".to_owned()));
        assert!(missing.is_empty());
        assert!(get(&format!("http://{at}/cut"), 0, &mut keeping(&mut cut)).is_err(), "the body did not all arrive");
        assert_eq!(cut, [(0, "abc".to_owned(), Some(10))]);
        assert_eq!(get(&format!("http://{at}/whole"), 1_000, &mut keeping(&mut whole)), Ok(()));
        assert!(whole.is_empty(), "all of it is there already");
        assert_eq!(get(&format!("http://{at}/plain"), 0, &mut keeping(&mut plain)), Ok(()));
        assert_eq!(plain, [(0, "hello".to_owned(), Some(5))]);
        assert_eq!(
            get(&format!("http://{at}/elsewhere"), 0, &mut keeping(&mut elsewhere)),
            Err(r#"redirect to non-HTTPS URL "http://example.com/x" (plain HTTP stays on the feed's origin)"#.to_owned())
        );
        assert!(elsewhere.is_empty());

        let asked_for = served.join().unwrap();
        assert_eq!(asked_for.len(), 7);
        // Every hop of it carries what was asked: so a redirect is followed without losing the range.
        for (nth, path) in [(0, "/moved"), (1, "/there"), (4, "/whole")] {
            let asked_for = &asked_for[nth];
            assert!(asked_for.starts_with(&format!("get {path} http/1.1\r\n")) && asked_for.contains("\r\naccept-encoding: identity\r\n"), "{asked_for}");
        }
        assert!(asked_for[0].contains("\r\nrange: bytes=6-\r\n") && asked_for[1].contains("\r\nrange: bytes=6-\r\n") && asked_for[4].contains("\r\nrange: bytes=1000-\r\n"));
    }

    #[test]
    fn a_body_that_stops_arriving_is_not_waited_for() {
        let (at, _slow) = serving(1, |_, stream| {
            // Says a million bytes are coming, and leaves it at two.
            answer(stream, "200 OK\r\ncontent-length: 1000000", b"ab");
            std::thread::sleep(Duration::from_millis(1_500));
        });
        let began = std::time::Instant::now();
        let mut pieces = Vec::new();
        assert_eq!(transfer(&format!("http://{at}/slow"), 0, &mut keeping(&mut pieces), Duration::from_millis(300)), Err("download stalled (no data for 0s)".to_owned()));
        assert_eq!(pieces, [(0, "ab".to_owned(), Some(1_000_000))]);
        assert!(began.elapsed() < Duration::from_secs(1), "ended by the stall, not by the server");
    }

    #[test]
    fn the_head_of_an_answer_says_where_its_body_stands() {
        assert_eq!(content_range("bytes 100-199/1000"), Some((100, 100, Some(1000))));
        assert_eq!(content_range("bytes 0-0/*"), Some((0, 1, None)));
        assert_eq!(content_range("bytes 5-4/10"), None, "an end before the start");
        assert_eq!(content_range("items 0-1/2"), None, "another unit");
        assert_eq!(content_range("bytes 1-x/10"), None);

        let whole = |of| Some(Place { at: 0, total: of, of });
        assert_eq!(where_from(0, 200, Some(11), None), Ok(whole(Some(11))));
        assert_eq!(where_from(6, 200, Some(11), None), Ok(whole(Some(11))), "a server that ignores the range sends from the start");
        assert_eq!(where_from(6, 206, Some(5), Some("bytes 6-10/11")), Ok(Some(Place { at: 6, total: Some(11), of: Some(5) })));
        assert_eq!(where_from(6, 206, Some(5), Some("bytes 0-4/11")), Ok(None), "not the range asked for");
        assert_eq!(where_from(6, 206, Some(4), Some("bytes 6-10/11")), Ok(None), "a length the range does not give");
        assert_eq!(where_from(6, 416, None, None), Ok(None), "all of it is there already");
        assert_eq!(where_from(0, 404, Some(0), None), Err(404));
        assert_eq!(where_from(0, 206, Some(5), Some("bytes 0-4/11")), Err(206), "a range not asked for");
    }

    #[test]
    fn a_redirect_goes_only_where_an_update_is_asked_at() {
        for allowed in ["https://github.com/x", "https://objects.githubusercontent.com/x", "http://127.0.0.1:8731/x", "http://localhost/x", "http://[::1]:8731/x"] {
            assert!(redirect_allowed("https://github.com/releases/download/x", allowed) && redirect_allowed("http://127.0.0.1:8731/x", allowed), "{allowed}");
        }
        assert!(redirect_allowed("http://example.com/x", "http://example.com/y"), "plain HTTP stays on its origin");
        assert!(!redirect_allowed("https://github.com/x", "http://github.com/y"), "HTTPS does not go down to plain HTTP");
        assert!(!redirect_allowed("http://192.168.1.2:8731/x", "http://192.168.1.2:8732/y"), "another port is another origin");
        assert!(!redirect_allowed("http://example.com/x", "http://example.org/y"));
        assert!(to_this_computer("http://127.0.0.1:8731/latest.json"));
        assert!(!to_this_computer("https://127.0.0.1/latest.json") && !to_this_computer("http://127.0.0.1.example.com/"));
    }
}
