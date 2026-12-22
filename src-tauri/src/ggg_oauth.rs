use crate::secure_store;
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::io::{ErrorKind, Read, Write};
use std::net::TcpListener;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};
use tauri::Manager;
use tauri_plugin_opener::OpenerExt;

const REDIRECT_URI: &str = "http://127.0.0.1:48921/callback";
const GGG_AUTHORIZE_URL: &str = "https://www.pathofexile.com/oauth/authorize";
const GGG_TOKEN_URL: &str = "https://www.pathofexile.com/oauth/token";
const GGG_API_BASE: &str = "https://api.pathofexile.com";
const OAUTH_TIMEOUT_SECS: u64 = 120;

#[derive(Default)]
pub struct GggAuthState {
    pub access_token: Mutex<Option<String>>,
}

impl GggAuthState {
    pub fn from_secure_store() -> Self {
        Self {
            access_token: Mutex::new(secure_store::load_ggg_token()),
        }
    }
}

#[derive(Debug, Deserialize)]
struct OAuthTokenApiResponse {
    access_token: String,
    expires_in: Option<u64>,
    token_type: Option<String>,
    scope: Option<String>,
    username: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct OAuthSessionInfo {
    pub authenticated: bool,
    pub persisted: bool,
    pub expires_in: Option<u64>,
    pub token_type: Option<String>,
    pub scope: Option<String>,
    pub username: Option<String>,
}

static SHARED_HTTP_CLIENT: OnceLock<reqwest::Client> = OnceLock::new();

pub(crate) fn build_http_client() -> Result<&'static reqwest::Client, String> {
    if let Some(client) = SHARED_HTTP_CLIENT.get() {
        return Ok(client);
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|e| format!("Erro ao inicializar cliente HTTP: {e}"))?;
    Ok(SHARED_HTTP_CLIENT.get_or_init(|| client))
}

#[derive(Debug, Serialize)]
pub struct GggAuthStatus {
    pub authenticated: bool,
}

fn random_urlsafe(len_bytes: usize) -> String {
    let mut bytes = vec![0u8; len_bytes];
    rand::thread_rng().fill_bytes(&mut bytes);
    URL_SAFE_NO_PAD.encode(bytes)
}

fn pkce_challenge(verifier: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(verifier.as_bytes());
    let digest = hasher.finalize();
    URL_SAFE_NO_PAD.encode(digest)
}

fn percent_encode(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for byte in input.as_bytes() {
        match *byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(*byte as char);
            }
            _ => {
                out.push_str(&format!("%{:02X}", byte));
            }
        }
    }
    out
}

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(val) = u8::from_str_radix(hex, 16) {
                    out.push(val);
                    i += 3;
                    continue;
                }
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn extract_query_param(query: &str, key: &str) -> Option<String> {
    for pair in query.split('&') {
        let mut parts = pair.splitn(2, '=');
        if let (Some(k), Some(v)) = (parts.next(), parts.next()) {
            if k == key {
                return Some(percent_decode(v));
            }
        }
    }
    None
}

#[tauri::command]
pub fn get_ggg_auth_status(auth_state: tauri::State<'_, GggAuthState>) -> GggAuthStatus {
    let authenticated = auth_state
        .access_token
        .lock()
        .map(|g| g.is_some())
        .unwrap_or(false);
    GggAuthStatus { authenticated }
}

#[tauri::command]
pub fn logout_ggg(auth_state: tauri::State<'_, GggAuthState>) -> Result<(), String> {
    let mut guard = auth_state
        .access_token
        .lock()
        .map_err(|_| "Erro interno de lock ao encerrar sessão GGG.".to_string())?;
    *guard = None;
    secure_store::delete_ggg_token();
    Ok(())
}

fn validate_client_id(client_id: &str) -> Result<String, String> {
    let trimmed = client_id.trim();
    if trimmed.is_empty() {
        return Err("Informe o Client ID do seu aplicativo registrado na GGG.".to_string());
    }
    if trimmed.len() > 128
        || !trimmed
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_' | '.'))
    {
        return Err("Client ID inválido.".to_string());
    }
    Ok(trimmed.to_string())
}

#[tauri::command]
pub async fn start_ggg_oauth(
    app: tauri::AppHandle,
    auth_state: tauri::State<'_, GggAuthState>,
    client_id: String,
) -> Result<OAuthSessionInfo, String> {
    let trimmed_id = validate_client_id(&client_id)?;

    let verifier = random_urlsafe(48);
    let challenge = pkce_challenge(&verifier);
    let state = random_urlsafe(24);

    let listener = TcpListener::bind("127.0.0.1:48921")
        .map_err(|e| format!("Não foi possível abrir porta local 48921 para OAuth: {e}"))?;
    listener
        .set_nonblocking(true)
        .map_err(|e| format!("Erro ao configurar listener OAuth: {e}"))?;

    let encoded_id = percent_encode(&trimmed_id);
    let auth_url = format!(
        "{}?client_id={}&response_type=code&scope=account:profile%20account:characters&state={}&redirect_uri={}&code_challenge={}&code_challenge_method=S256",
        GGG_AUTHORIZE_URL,
        encoded_id,
        state,
        "http%3A%2F%2F127.0.0.1%3A48921%2Fcallback",
        challenge
    );

    app.opener()
        .open_url(&auth_url, None::<&str>)
        .map_err(|e| format!("Falha ao abrir navegador para login GGG: {e}"))?;

    let is_en = app
        .try_state::<crate::LocaleState>()
        .and_then(|s| s.locale.lock().ok().map(|g| crate::is_en_locale(&g)))
        .unwrap_or(false);

    // Wait for callback on a blocking thread with timeout so port 48921 is never leaked
    let (code, returned_state) =
        tauri::async_runtime::spawn_blocking(move || -> Result<(String, String), String> {
            let deadline = Instant::now() + Duration::from_secs(OAUTH_TIMEOUT_SECS);
            let mut stream = loop {
                match listener.accept() {
                    Ok((s, _)) => break s,
                    Err(ref e) if e.kind() == ErrorKind::WouldBlock => {
                        if Instant::now() >= deadline {
                            return Err(
                                "Tempo esgotado aguardando retorno do login GGG (120s). Tente novamente."
                                    .to_string(),
                            );
                        }
                        std::thread::sleep(Duration::from_millis(100));
                    }
                    Err(e) => return Err(format!("Erro aguardando callback OAuth: {e}")),
                }
            };

            let _ = stream.set_nonblocking(false);
            let _ = stream.set_read_timeout(Some(Duration::from_secs(10)));

            let mut buffer = [0u8; 4096];
            let n = stream
                .read(&mut buffer)
                .map_err(|e| format!("Erro lendo requisição de callback: {e}"))?;
            let request_str = String::from_utf8_lossy(&buffer[..n]);
            let first_line = request_str.lines().next().unwrap_or("");
            let path = first_line.split_whitespace().nth(1).unwrap_or("");
            let query = path.splitn(2, '?').nth(1).unwrap_or("");

            if let Some(err) = extract_query_param(query, "error") {
                let html = if is_en {
                    "<html><body style='background:#111;color:#f87171;font-family:sans-serif;padding:40px'><h2>Authorization cancelled or denied</h2><p>You can close this tab and return to ExileHUD.</p></body></html>"
                } else {
                    "<html><body style='background:#111;color:#f87171;font-family:sans-serif;padding:40px'><h2>Autorização cancelada ou negada</h2><p>Você pode fechar esta aba e voltar para o ExileHUD.</p></body></html>"
                };
                let resp = format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\n\r\n{}",
                    html.len(),
                    html
                );
                let _ = stream.write_all(resp.as_bytes());
                return Err(format!("GGG OAuth retornou erro: {err}"));
            }

            let code = extract_query_param(query, "code")
                .ok_or_else(|| "Código de autorização não encontrado no callback.".to_string())?;
            let returned_state = extract_query_param(query, "state").unwrap_or_default();

            let html = if is_en {
                "<html><body style='background:#0d0f16;color:#f3d28a;font-family:sans-serif;padding:40px'><h2>GGG login complete!</h2><p>You can now close this tab and return to ExileHUD Overlay.</p></body></html>"
            } else {
                "<html><body style='background:#0d0f16;color:#f3d28a;font-family:sans-serif;padding:40px'><h2>Login GGG concluído!</h2><p>Você já pode fechar esta aba e voltar para o ExileHUD Overlay.</p></body></html>"
            };
            let resp = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\n\r\n{}",
                html.len(),
                html
            );
            let _ = stream.write_all(resp.as_bytes());

            Ok((code, returned_state))
        })
        .await
        .map_err(|e| format!("Erro na tarefa OAuth: {e}"))??;

    if returned_state != state {
        return Err("State OAuth inválido (possível CSRF). Tente novamente.".to_string());
    }

    let client = build_http_client()?;
    let params = [
        ("client_id", trimmed_id.as_str()),
        ("grant_type", "authorization_code"),
        ("code", code.as_str()),
        ("redirect_uri", REDIRECT_URI),
        ("code_verifier", verifier.as_str()),
    ];

    let resp = client
        .post(GGG_TOKEN_URL)
        .header("User-Agent", format!("OAuth {trimmed_id}/0.1.0 (contact: exilehud)"))
        .form(&params)
        .send()
        .await
        .map_err(|e| format!("Erro ao trocar código por token GGG: {e}"))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let body = resp.text().await.unwrap_or_default();
        return Err(format!("GGG Token API erro ({status}): {body}"));
    }

    let token_data = resp
        .json::<OAuthTokenApiResponse>()
        .await
        .map_err(|e| format!("Erro ao interpretar resposta de token GGG: {e}"))?;

    let persisted = if let Ok(mut guard) = auth_state.access_token.lock() {
        let save_res = secure_store::save_ggg_token(&token_data.access_token);
        if let Err(ref err) = save_res {
            eprintln!("Aviso: {err}");
        }
        *guard = Some(token_data.access_token);
        save_res.is_ok()
    } else {
        return Err("Erro interno ao armazenar sessão OAuth.".to_string());
    };

    Ok(OAuthSessionInfo {
        authenticated: true,
        persisted,
        expires_in: token_data.expires_in,
        token_type: token_data.token_type,
        scope: token_data.scope,
        username: token_data.username,
    })
}

fn get_stored_token(auth_state: &tauri::State<'_, GggAuthState>) -> Result<String, String> {
    let guard = auth_state
        .access_token
        .lock()
        .map_err(|_| "Erro de lock ao acessar sessão GGG.".to_string())?;
    guard
        .clone()
        .ok_or_else(|| "Sessão GGG não autenticada. Faça login novamente.".to_string())
}

#[tauri::command]
pub async fn fetch_ggg_characters(
    auth_state: tauri::State<'_, GggAuthState>,
    client_id: String,
) -> Result<serde_json::Value, String> {
    let access_token = get_stored_token(&auth_state)?;
    let trimmed_id = validate_client_id(&client_id)?;

    let client = build_http_client()?;
    let resp = client
        .get(format!("{GGG_API_BASE}/character"))
        .bearer_auth(&access_token)
        .header("User-Agent", format!("OAuth {trimmed_id}/0.1.0 (contact: exilehud)"))
        .send()
        .await
        .map_err(|e| format!("Erro ao buscar personagens GGG: {e}"))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let body = resp.text().await.unwrap_or_default();
        return Err(format!("GGG Character API erro ({status}): {body}"));
    }

    resp.json::<serde_json::Value>()
        .await
        .map_err(|e| format!("Erro ao ler JSON de personagens: {e}"))
}

fn validate_character_name(name: &str) -> Result<String, String> {
    let trimmed = name.trim();
    if trimmed.is_empty() || trimmed == "." || trimmed == ".." {
        return Err("Nome de personagem inválido.".to_string());
    }
    Ok(trimmed.to_string())
}

#[tauri::command]
pub async fn fetch_ggg_character_detail(
    auth_state: tauri::State<'_, GggAuthState>,
    client_id: String,
    character_name: String,
) -> Result<serde_json::Value, String> {
    let access_token = get_stored_token(&auth_state)?;
    let trimmed_id = validate_client_id(&client_id)?;
    let valid_name = validate_character_name(&character_name)?;
    let encoded_name = percent_encode(&valid_name);

    let client = build_http_client()?;
    let resp = client
        .get(format!("{GGG_API_BASE}/character/{encoded_name}"))
        .bearer_auth(&access_token)
        .header("User-Agent", format!("OAuth {trimmed_id}/0.1.0 (contact: exilehud)"))
        .send()
        .await
        .map_err(|e| format!("Erro ao buscar detalhes do personagem: {e}"))?;

    if !resp.status().is_success() {
        let status = resp.status();
        let body = resp.text().await.unwrap_or_default();
        return Err(format!("GGG Character Detail API erro ({status}): {body}"));
    }

    resp.json::<serde_json::Value>()
        .await
        .map_err(|e| format!("Erro ao ler JSON do personagem: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_extract_query_param() {
        let q = "code=abc%2B123&state=xyz789&empty=";
        assert_eq!(extract_query_param(q, "code").as_deref(), Some("abc+123"));
        assert_eq!(extract_query_param(q, "state").as_deref(), Some("xyz789"));
        assert_eq!(extract_query_param(q, "empty").as_deref(), Some(""));
        assert_eq!(extract_query_param(q, "missing"), None);
    }

    #[test]
    fn test_validate_character_name_rejects_dot_segments() {
        assert!(validate_character_name("").is_err());
        assert!(validate_character_name(".").is_err());
        assert!(validate_character_name("..").is_err());
        assert_eq!(
            validate_character_name("  MyChar_01  ").as_deref(),
            Ok("MyChar_01")
        );
    }

    #[test]
    fn test_percent_encode() {
        assert_eq!(percent_encode("MyChar_01"), "MyChar_01");
        assert_eq!(percent_encode("Char Name/.."), "Char%20Name%2F..");
        assert_eq!(percent_encode("a&b=c"), "a%26b%3Dc");
    }

    #[test]
    fn test_pkce_challenge_deterministic() {
        let c1 = pkce_challenge("test-verifier");
        let c2 = pkce_challenge("test-verifier");
        assert_eq!(c1, c2);
        assert!(!c1.contains('='));
    }
}
