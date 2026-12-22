use keyring::Entry;

const SERVICE_NAME: &str = "exilehud";
const ACCOUNT_NAME: &str = "ggg_oauth_access_token";

fn entry() -> Result<Entry, keyring::Error> {
    Entry::new(SERVICE_NAME, ACCOUNT_NAME)
}

pub fn save_ggg_token(token: &str) -> Result<(), String> {
    let e = entry().map_err(|err| format!("Falha ao acessar cofre do sistema: {err}"))?;
    e.set_password(token)
        .map_err(|err| format!("Falha ao salvar token GGG no cofre do sistema: {err}"))
}

pub fn load_ggg_token() -> Option<String> {
    let e = entry().ok()?;
    match e.get_password() {
        Ok(token) if !token.trim().is_empty() => Some(token),
        _ => None,
    }
}

pub fn delete_ggg_token() {
    if let Ok(e) = entry() {
        let _ = e.delete_credential();
    }
}
