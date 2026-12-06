//! Small, dependency-free networking helpers for Uirlis (std only).
//! Used for things a web view cannot do: raw TCP connects, UDP broadcast, plain-HTTP requests to devices on the LAN.

use std::io::{Read, Write};
use std::net::{TcpStream, ToSocketAddrs, UdpSocket};
use std::thread;
use std::time::Duration;

#[derive(serde::Serialize, Debug)]
pub struct HttpResp {
    pub status: u16,
    pub body: String,
}

fn connect(host: &str, port: u16, ms: u64) -> Option<TcpStream> {
    let addr = (host, port).to_socket_addrs().ok()?.next()?;
    TcpStream::connect_timeout(&addr, Duration::from_millis(ms)).ok()
}

/// Returns the open ports among `ports` on `host`.
pub fn port_scan(host: &str, ports: Vec<u16>, ms: u64) -> Vec<u16> {
    let mut open = Vec::new();
    for chunk in ports.chunks(128) {
        let handles: Vec<_> = chunk
            .iter()
            .map(|&p| {
                let h = host.to_string();
                thread::spawn(move || (p, connect(&h, p, ms).is_some()))
            })
            .collect();
        for t in handles {
            if let Ok((p, ok)) = t.join() {
                if ok {
                    open.push(p);
                }
            }
        }
    }
    open.sort_unstable();
    open
}

/// Scans `prefix.1` to `prefix.254` for hosts with any of `ports` open.
pub fn lan_scan(prefix: &str, ports: Vec<u16>, ms: u64) -> Vec<(String, Vec<u16>)> {
    let mut res = Vec::new();
    let mut start = 1u16;
    while start <= 254 {
        let end = (start + 64).min(255);
        let handles: Vec<_> = (start..end)
            .map(|i| {
                let ip = format!("{}.{}", prefix, i);
                let ports = ports.clone();
                thread::spawn(move || {
                    let open: Vec<u16> = ports.iter().copied().filter(|&p| connect(&ip, p, ms).is_some()).collect();
                    (ip, open)
                })
            })
            .collect();
        for t in handles {
            if let Ok((ip, open)) = t.join() {
                if !open.is_empty() {
                    res.push((ip, open));
                }
            }
        }
        start = end;
    }
    res
}

/// Best-effort primary LAN IPv4 of this device. Opens a UDP socket "connected" to a
/// public address (no packets are actually sent) and reads back the local address the
/// OS picked — that is the interface with the default route, i.e. the real Wi-Fi IP,
/// not a virtual adapter. Returns the dotted string, or None if it can't be determined.
pub fn local_ip() -> Option<String> {
    let sock = UdpSocket::bind("0.0.0.0:0").ok()?;
    // 1.1.1.1 is just a routable target to select the outbound interface; nothing is sent.
    sock.connect("1.1.1.1:80").ok()?;
    match sock.local_addr().ok()?.ip() {
        std::net::IpAddr::V4(v4) if !v4.is_loopback() && !v4.is_unspecified() => Some(v4.to_string()),
        _ => None,
    }
}

/// Sends a Wake-on-LAN magic packet to the local broadcast address.
pub fn wake_on_lan(mac: &str) -> Result<(), String> {
    let hex: String = mac.chars().filter(|c| c.is_ascii_hexdigit()).collect();
    if hex.len() != 12 {
        return Err("Invalid MAC address".into());
    }
    let mut m = [0u8; 6];
    for (i, b) in m.iter_mut().enumerate() {
        *b = u8::from_str_radix(&hex[i * 2..i * 2 + 2], 16).map_err(|e| e.to_string())?;
    }
    let mut p = vec![0xffu8; 6];
    for _ in 0..16 {
        p.extend_from_slice(&m);
    }
    let s = UdpSocket::bind("0.0.0.0:0").map_err(|e| e.to_string())?;
    s.set_broadcast(true).map_err(|e| e.to_string())?;
    let mut sent = false;
    for addr in ["255.255.255.255:9", "255.255.255.255:7"] {
        if s.send_to(&p, addr).is_ok() {
            sent = true;
        }
    }
    if sent { Ok(()) } else { Err("Could not send. Is Wi-Fi on and local network access allowed?".into()) }
}

fn dechunk(d: &[u8]) -> Vec<u8> {
    let mut out = Vec::new();
    let mut i = 0;
    loop {
        if i >= d.len() {
            break;
        }
        let Some(p) = d[i..].windows(2).position(|w| w == b"\r\n") else { break };
        let line = String::from_utf8_lossy(&d[i..i + p]).to_string();
        let sz = usize::from_str_radix(line.split(';').next().unwrap_or("").trim(), 16).unwrap_or(0);
        i += p + 2;
        if sz == 0 {
            break;
        }
        let end = (i + sz).min(d.len());
        out.extend_from_slice(&d[i..end]);
        i = end + 2;
    }
    out
}

/// Minimal HTTP/1.1 client for plain `http://` URLs (LAN devices, Ollama, LM Studio, Roku, Tasmota ...).
pub fn http_request(method: &str, url: &str, headers: Vec<(String, String)>, body: Option<String>, ms: u64) -> Result<HttpResp, String> {
    let rest = url.strip_prefix("http://").ok_or("Only http:// URLs are supported natively")?;
    let (hostport, path) = match rest.find('/') {
        Some(i) => (&rest[..i], &rest[i..]),
        None => (rest, "/"),
    };
    let (host, port) = match hostport.rsplit_once(':') {
        Some((h, p)) => (h, p.parse::<u16>().map_err(|_| "Bad port in URL".to_string())?),
        None => (hostport, 80),
    };
    let addr = (host, port).to_socket_addrs().map_err(|e| format!("Could not resolve host: {e}"))?.next().ok_or("Could not resolve host")?;
    let mut s = TcpStream::connect_timeout(&addr, Duration::from_millis(ms.min(15000))).map_err(|e| format!("Connect failed: {e}"))?;
    s.set_read_timeout(Some(Duration::from_millis(ms))).ok();
    s.set_write_timeout(Some(Duration::from_millis(ms))).ok();
    let body_s = body.unwrap_or_default();
    let mut req = format!("{} {} HTTP/1.1\r\nHost: {}\r\nConnection: close\r\nUser-Agent: Uirlis\r\nAccept: */*\r\n", method, path, hostport);
    let mut has_ct = false;
    for (k, v) in &headers {
        if k.eq_ignore_ascii_case("content-type") {
            has_ct = true;
        }
        req.push_str(&format!("{}: {}\r\n", k, v));
    }
    if !body_s.is_empty() || method == "POST" || method == "PUT" {
        if !has_ct {
            req.push_str("Content-Type: application/json\r\n");
        }
        req.push_str(&format!("Content-Length: {}\r\n", body_s.len()));
    }
    req.push_str("\r\n");
    req.push_str(&body_s);
    s.write_all(req.as_bytes()).map_err(|e| format!("Send failed: {e}"))?;
    let mut raw = Vec::new();
    let mut buf = [0u8; 8192];
    loop {
        match s.read(&mut buf) {
            Ok(0) => break,
            Ok(n) => raw.extend_from_slice(&buf[..n]),
            Err(e) => {
                if raw.is_empty() {
                    return Err(format!("Read failed: {e}"));
                }
                break;
            }
        }
    }
    let split = raw.windows(4).position(|w| w == b"\r\n\r\n").ok_or("Malformed response")?;
    let head = String::from_utf8_lossy(&raw[..split]).to_string();
    let mut body_b = raw[split + 4..].to_vec();
    let status = head.lines().next().and_then(|l| l.split_whitespace().nth(1)).and_then(|c| c.parse::<u16>().ok()).ok_or("Bad status line")?;
    if head.to_lowercase().contains("transfer-encoding: chunked") {
        body_b = dechunk(&body_b);
    }
    Ok(HttpResp { status, body: String::from_utf8_lossy(&body_b).to_string() })
}


/// Reads whatever a service says when you connect (SSH, FTP, SMTP ...), nudging silent ones.
pub fn banner_grab(host: &str, port: u16, ms: u64) -> Result<String, String> {
    let mut s = connect(host, port, ms).ok_or("Could not connect")?;
    s.set_read_timeout(Some(Duration::from_millis(ms))).ok();
    s.set_write_timeout(Some(Duration::from_millis(ms))).ok();
    let mut buf = [0u8; 1024];
    let mut n = s.read(&mut buf).unwrap_or(0);
    if n == 0 {
        let probe = if matches!(port, 80 | 8080 | 8000 | 8123 | 3000) { format!("HEAD / HTTP/1.0\r\nHost: {}\r\n\r\n", host) } else { "\r\n".to_string() };
        let _ = s.write_all(probe.as_bytes());
        n = s.read(&mut buf).unwrap_or(0);
    }
    if n == 0 {
        return Ok("Connected, but the service sent no banner".into());
    }
    Ok(String::from_utf8_lossy(&buf[..n]).replace('\r', ""))
}

fn rcon_pkt(id: i32, ty: i32, body: &str) -> Vec<u8> {
    let b = body.as_bytes();
    let mut v = Vec::with_capacity(14 + b.len());
    v.extend_from_slice(&((10 + b.len()) as i32).to_le_bytes());
    v.extend_from_slice(&id.to_le_bytes());
    v.extend_from_slice(&ty.to_le_bytes());
    v.extend_from_slice(b);
    v.extend_from_slice(&[0, 0]);
    v
}

fn rcon_read(s: &mut TcpStream) -> Result<(i32, i32, String), String> {
    let mut l = [0u8; 4];
    s.read_exact(&mut l).map_err(|e| format!("RCON read failed: {e}"))?;
    let len = i32::from_le_bytes(l);
    if !(10..=8192).contains(&len) {
        return Err("Bad RCON packet".into());
    }
    let len = len as usize;
    let mut b = vec![0u8; len];
    s.read_exact(&mut b).map_err(|e| format!("RCON read failed: {e}"))?;
    let id = i32::from_le_bytes([b[0], b[1], b[2], b[3]]);
    let ty = i32::from_le_bytes([b[4], b[5], b[6], b[7]]);
    Ok((id, ty, String::from_utf8_lossy(&b[8..len - 2]).to_string()))
}

/// Source RCON protocol (Minecraft, Valheim mods, Source games). Authenticates, runs one command, returns its output.
pub fn rcon(host: &str, port: u16, password: &str, command: &str, ms: u64) -> Result<String, String> {
    let mut s = connect(host, port, ms.min(10000)).ok_or("Could not connect. Is RCON enabled and the port open?")?;
    s.set_read_timeout(Some(Duration::from_millis(ms))).ok();
    s.set_write_timeout(Some(Duration::from_millis(ms))).ok();
    s.write_all(&rcon_pkt(1, 3, password)).map_err(|e| e.to_string())?;
    loop {
        let (id, ty, _) = rcon_read(&mut s)?;
        if ty == 2 {
            if id == -1 {
                return Err("RCON password rejected".into());
            }
            break;
        }
    }
    s.write_all(&rcon_pkt(2, 2, command)).map_err(|e| e.to_string())?;
    let (_, _, body) = rcon_read(&mut s)?;
    Ok(body)
}


/// Sends bytes over TCP to a host you choose and returns whatever comes back (netcat-style).
pub fn tcp_send(host: &str, port: u16, data: Vec<u8>, wait_ms: u64) -> Result<Vec<u8>, String> {
    let mut s = connect(host, port, wait_ms.min(10000)).ok_or("Could not connect")?;
    s.set_read_timeout(Some(Duration::from_millis(wait_ms))).ok();
    s.set_write_timeout(Some(Duration::from_millis(wait_ms))).ok();
    if !data.is_empty() {
        s.write_all(&data).map_err(|e| format!("Send failed: {e}"))?;
    }
    let mut out = Vec::new();
    let mut buf = [0u8; 4096];
    loop {
        match s.read(&mut buf) {
            Ok(0) => break,
            Ok(n) => {
                out.extend_from_slice(&buf[..n]);
                if out.len() > 65536 {
                    break;
                }
            }
            Err(_) => break,
        }
    }
    Ok(out)
}

/// Sends one UDP datagram and waits briefly for a reply.
pub fn udp_send(host: &str, port: u16, data: Vec<u8>, wait_ms: u64) -> Result<Vec<u8>, String> {
    let addr = (host, port).to_socket_addrs().map_err(|e| format!("Could not resolve host: {e}"))?.next().ok_or("Could not resolve host")?;
    let s = UdpSocket::bind("0.0.0.0:0").map_err(|e| e.to_string())?;
    s.set_read_timeout(Some(Duration::from_millis(wait_ms))).ok();
    s.send_to(&data, addr).map_err(|e| format!("Send failed: {e}"))?;
    let mut buf = [0u8; 8192];
    match s.recv_from(&mut buf) {
        Ok((n, _)) => Ok(buf[..n].to_vec()),
        Err(_) => Ok(Vec::new()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn dechunk_works() {
        assert_eq!(dechunk(b"5\r\nhello\r\n6\r\n world\r\n0\r\n\r\n"), b"hello world");
    }
    #[test]
    fn wol_rejects_bad_mac() {
        assert!(wake_on_lan("nope").is_err());
    }
    #[test]
    fn http_roundtrip() {
        use std::net::TcpListener;
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = l.local_addr().unwrap().port();
        thread::spawn(move || {
            let (mut c, _) = l.accept().unwrap();
            let mut b = [0u8; 2048];
            let n = c.read(&mut b).unwrap();
            let req = String::from_utf8_lossy(&b[..n]).to_string();
            let reply = if req.contains("POST /echo") && req.contains("{\"a\":1}") { "ok-post" } else { "other" };
            let resp = format!("HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n{:x}\r\n{}\r\n0\r\n\r\n", reply.len(), reply);
            c.write_all(resp.as_bytes()).unwrap();
        });
        let r = http_request("POST", &format!("http://127.0.0.1:{port}/echo"), vec![], Some("{\"a\":1}".into()), 3000).unwrap();
        assert_eq!(r.status, 200);
        assert_eq!(r.body, "ok-post");
    }
    #[test]
    fn port_scan_finds_listener() {
        use std::net::TcpListener;
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = l.local_addr().unwrap().port();
        let open = port_scan("127.0.0.1", vec![port, 1], 500);
        assert!(open.contains(&port));
    }

    #[test]
    fn rcon_roundtrip() {
        use std::net::TcpListener;
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = l.local_addr().unwrap().port();
        thread::spawn(move || {
            let (mut c, _) = l.accept().unwrap();
            let (id, ty, body) = rcon_read(&mut c).unwrap();
            assert_eq!(ty, 3);
            let ok = body == "secret";
            c.write_all(&rcon_pkt(0, 0, "")).unwrap();
            c.write_all(&rcon_pkt(if ok { id } else { -1 }, 2, "")).unwrap();
            if ok {
                let (id2, ty2, cmd) = rcon_read(&mut c).unwrap();
                assert_eq!(ty2, 2);
                c.write_all(&rcon_pkt(id2, 0, &format!("ran: {cmd}"))).unwrap();
            }
        });
        assert_eq!(rcon("127.0.0.1", port, "secret", "list", 3000).unwrap(), "ran: list");
    }
    #[test]
    fn rcon_rejects_bad_password() {
        use std::net::TcpListener;
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = l.local_addr().unwrap().port();
        thread::spawn(move || {
            let (mut c, _) = l.accept().unwrap();
            let _ = rcon_read(&mut c).unwrap();
            c.write_all(&rcon_pkt(-1, 2, "")).unwrap();
        });
        assert!(rcon("127.0.0.1", port, "wrong", "list", 3000).is_err());
    }
    #[test]
    fn banner_reads_greeting() {
        use std::net::TcpListener;
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = l.local_addr().unwrap().port();
        thread::spawn(move || {
            let (mut c, _) = l.accept().unwrap();
            c.write_all(b"SSH-2.0-TestServer\r\n").unwrap();
        });
        assert!(banner_grab("127.0.0.1", port, 2000).unwrap().contains("SSH-2.0-TestServer"));
    }

    #[test]
    fn tcp_send_echo() {
        use std::net::TcpListener;
        let l = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = l.local_addr().unwrap().port();
        thread::spawn(move || {
            let (mut c, _) = l.accept().unwrap();
            let mut b = [0u8; 64];
            let n = c.read(&mut b).unwrap();
            c.write_all(&b[..n]).unwrap();
        });
        assert_eq!(tcp_send("127.0.0.1", port, b"ping\r\n".to_vec(), 1500).unwrap(), b"ping\r\n");
    }
    #[test]
    fn udp_send_echo() {
        let srv = UdpSocket::bind("127.0.0.1:0").unwrap();
        let port = srv.local_addr().unwrap().port();
        thread::spawn(move || {
            let mut b = [0u8; 64];
            let (n, from) = srv.recv_from(&mut b).unwrap();
            srv.send_to(&b[..n], from).unwrap();
        });
        assert_eq!(udp_send("127.0.0.1", port, vec![1, 2, 3], 1500).unwrap(), vec![1, 2, 3]);
    }
}
