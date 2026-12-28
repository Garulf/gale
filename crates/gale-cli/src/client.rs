use serde_json::Value;
use std::time::Duration;

const REQUEST_TIMEOUT: Duration = Duration::from_secs(30);

pub struct GaleClient {
    url: String,
    api_key: Option<String>,
    http: ureq::Agent,
}

impl GaleClient {
    pub fn new(url: &str, api_key: Option<&str>) -> Self {
        Self {
            url: url.trim_end_matches('/').to_string(),
            api_key: api_key.map(str::to_string),
            http: ureq::AgentBuilder::new().timeout(REQUEST_TIMEOUT).build(),
        }
    }

    pub fn get(&self, path: &str) -> Result<Value, String> {
        self.request("GET", path)
            .call()
            .map_err(|error| self.describe(error))?
            .into_json()
            .map_err(|error| error.to_string())
    }

    /// Returns the response body, or None when the daemon answers without one.
    pub fn send(
        &self,
        method: &str,
        path: &str,
        body: Option<Value>,
    ) -> Result<Option<Value>, String> {
        let request = self.request(method, path);
        let response = match body {
            Some(json) => request.send_json(json),
            None => request.call(),
        }
        .map_err(|error| self.describe(error))?;
        let text = response.into_string().map_err(|error| error.to_string())?;
        if text.is_empty() {
            return Ok(None);
        }
        serde_json::from_str(&text)
            .map(Some)
            .map_err(|error| error.to_string())
    }

    fn request(&self, method: &str, path: &str) -> ureq::Request {
        let request = self.http.request(method, &format!("{}{path}", self.url));
        match &self.api_key {
            Some(key) => request.set("X-Api-Key", key),
            None => request,
        }
    }

    fn describe(&self, error: ureq::Error) -> String {
        match error {
            ureq::Error::Status(401, _) => {
                "401 Unauthorized: the daemon wants a valid API key, set GALE_API_KEY or --api-key"
                    .to_string()
            }
            ureq::Error::Status(code, response) => {
                let status = format!("{code} {}", response.status_text());
                match response.into_string() {
                    Ok(body) if body.is_empty() => status,
                    Ok(body) => format!("{status}: {body}"),
                    Err(_) => format!("{status}: <unreadable body>"),
                }
            }
            ureq::Error::Transport(error) => {
                format!("cannot reach the Gale daemon at {}: {error}", self.url)
            }
        }
    }
}

pub fn encode_segment(segment: &str) -> String {
    let mut out = String::with_capacity(segment.len());
    for byte in segment.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(byte as char)
            }
            other => out.push_str(&format!("%{other:02X}")),
        }
    }
    out
}

pub fn encode_id_path(id: &str) -> String {
    id.split('/')
        .map(encode_segment)
        .collect::<Vec<_>>()
        .join("/")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encode_id_path_percent_encodes_each_segment_and_keeps_slashes() {
        assert_eq!(
            encode_id_path("hwmon/nct6798/pwm 1"),
            "hwmon/nct6798/pwm%201"
        );
        assert_eq!(encode_id_path("a/b#c"), "a/b%23c");
    }

    #[test]
    fn encode_segment_percent_encodes_reserved_characters() {
        assert_eq!(encode_segment("quiet profile"), "quiet%20profile");
        assert_eq!(encode_segment("plain-name_1.2~3"), "plain-name_1.2~3");
    }
}
