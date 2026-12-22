use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};
use std::time::{Instant, SystemTime, UNIX_EPOCH};

const FETCH_COOLDOWN_SECS: u64 = 600;
static LAST_FETCH_AT: OnceLock<Mutex<Option<Instant>>> = OnceLock::new();
static CACHED_TRADE_STATS: OnceLock<Mutex<Option<Vec<Poe2TradeStat>>>> = OnceLock::new();

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CurrencyMarket {
    pub league: String,
    pub market_id: String,
    pub market_pair: Vec<String>,
    pub volume_traded: HashMap<String, f64>,
    pub lowest_stock: HashMap<String, f64>,
    pub highest_stock: HashMap<String, f64>,
    pub lowest_ratio: HashMap<String, f64>,
    pub highest_ratio: HashMap<String, f64>,
}

#[derive(Debug, Deserialize)]
struct ApiCurrencyExchangeResponse {
    next_change_id: Option<u64>,
    #[serde(default)]
    markets: Vec<CurrencyMarket>,
}

#[derive(Debug, Serialize)]
pub struct CurrencyExchangeResult {
    pub realm: String,
    pub hour_id: u64,
    pub next_change_id: Option<u64>,
    pub markets: Vec<CurrencyMarket>,
}

async fn fetch_hour(
    client: &reqwest::Client,
    realm: &str,
    hour_id: u64,
) -> Result<ApiCurrencyExchangeResponse, String> {
    let url = format!("https://web.poecdn.com/api/currency-exchange/{realm}/{hour_id}");
    let resp = client
        .get(&url)
        .header("User-Agent", "ExileHUD/0.1.0 (https://github.com/exilehud)")
        .send()
        .await
        .map_err(|e| format!("Erro de rede ao consultar Currency Exchange: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!(
            "API da GGG retornou status {} para {url}",
            resp.status()
        ));
    }

    resp.json::<ApiCurrencyExchangeResponse>()
        .await
        .map_err(|e| format!("Erro ao interpretar JSON do Currency Exchange: {e}"))
}

#[derive(Debug, Serialize)]
pub struct StaticItemIcon {
    pub id: String,
    pub text: String,
    pub image_url: String,
    pub file_stem: String,
}

#[derive(Debug, Deserialize)]
struct TradeStaticEntry {
    id: String,
    text: String,
    image: Option<String>,
}

#[derive(Debug, Deserialize)]
struct TradeStaticCategory {
    #[serde(default)]
    entries: Vec<TradeStaticEntry>,
}

#[derive(Debug, Deserialize)]
struct TradeStaticResponse {
    #[serde(default)]
    result: Vec<TradeStaticCategory>,
}

#[tauri::command]
pub async fn fetch_poe2_static_items() -> Result<Vec<StaticItemIcon>, String> {
    let client = crate::ggg_oauth::build_http_client()?;

    let resp = client
        .get("https://www.pathofexile.com/api/trade2/data/static")
        .header("User-Agent", "ExileHUD/0.1.0 (https://github.com/exilehud)")
        .send()
        .await
        .map_err(|e| format!("Erro de rede ao buscar ícones do PoE 2: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!(
            "API estática da GGG retornou status {}",
            resp.status()
        ));
    }

    let parsed = resp
        .json::<TradeStaticResponse>()
        .await
        .map_err(|e| format!("Erro ao interpretar JSON estático do PoE 2: {e}"))?;

    let mut out = Vec::new();
    for category in parsed.result {
        for entry in category.entries {
            if let Some(img) = entry.image {
                let image_url = if img.starts_with("https://") {
                    img
                } else if img.starts_with('/') {
                    format!("https://web.poecdn.com{img}")
                } else {
                    continue;
                };
                let file_stem = image_url
                    .rsplit('/')
                    .next()
                    .unwrap_or("")
                    .trim_end_matches(".png")
                    .to_string();
                out.push(StaticItemIcon {
                    id: entry.id,
                    text: entry.text,
                    image_url,
                    file_stem,
                });
            }
        }
    }

    Ok(out)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Poe2TradeStat {
    pub id: String,
    pub text: String,
    pub category: String,
    pub stat_type: String,
}

#[derive(Debug, Deserialize)]
struct TradeStatsEntry {
    id: String,
    text: String,
    #[serde(rename = "type")]
    stat_type: Option<String>,
}

#[derive(Debug, Deserialize)]
struct TradeStatsCategory {
    #[serde(default)]
    id: String,
    #[serde(default)]
    label: String,
    #[serde(default)]
    entries: Vec<TradeStatsEntry>,
}

#[derive(Debug, Deserialize)]
struct TradeStatsResponse {
    #[serde(default)]
    result: Vec<TradeStatsCategory>,
}

fn parse_trade_stats_response(parsed: TradeStatsResponse) -> Vec<Poe2TradeStat> {
    let mut out = Vec::new();
    let mut seen = std::collections::HashSet::new();

    for category in parsed.result {
        if category.id.eq_ignore_ascii_case("pseudo") {
            continue;
        }
        let cat_label = if category.label.is_empty() {
            category.id.clone()
        } else {
            category.label.clone()
        };

        for entry in category.entries {
            let trimmed = entry.text.trim();
            if trimmed.is_empty() {
                continue;
            }
            let normalized_key = trimmed.to_lowercase();
            if !seen.insert(normalized_key) {
                continue;
            }
            out.push(Poe2TradeStat {
                id: entry.id,
                text: trimmed.to_string(),
                category: cat_label.clone(),
                stat_type: entry
                    .stat_type
                    .unwrap_or_else(|| category.id.clone()),
            });
        }
    }

    out
}

#[tauri::command]
pub async fn fetch_poe2_trade_stats() -> Result<Vec<Poe2TradeStat>, String> {
    let cache = CACHED_TRADE_STATS.get_or_init(|| Mutex::new(None));
    if let Ok(guard) = cache.lock() {
        if let Some(cached) = guard.as_ref() {
            return Ok(cached.clone());
        }
    }

    let client = crate::ggg_oauth::build_http_client()?;

    let resp = client
        .get("https://www.pathofexile.com/api/trade2/data/stats")
        .header("User-Agent", "ExileHUD/0.1.0 (https://github.com/exilehud)")
        .send()
        .await
        .map_err(|e| format!("Erro de rede ao buscar mods do PoE 2: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!(
            "API de stats da GGG retornou status {}",
            resp.status()
        ));
    }

    let parsed = resp
        .json::<TradeStatsResponse>()
        .await
        .map_err(|e| format!("Erro ao interpretar JSON de stats do PoE 2: {e}"))?;

    let stats = parse_trade_stats_response(parsed);
    if let Ok(mut guard) = cache.lock() {
        *guard = Some(stats.clone());
    }

    Ok(stats)
}

#[tauri::command]
pub async fn fetch_currency_exchange(
    realm: Option<String>,
    hour_id: Option<u64>,
) -> Result<CurrencyExchangeResult, String> {
    let target_realm = realm
        .map(|r| r.trim().to_lowercase())
        .filter(|r| !r.is_empty())
        .unwrap_or_else(|| "poe2".to_string());

    if !matches!(target_realm.as_str(), "poe2" | "pc" | "xbox" | "sony") {
        return Err("Realm inválido para consulta de Currency Exchange.".to_string());
    }

    let lock = LAST_FETCH_AT.get_or_init(|| Mutex::new(None));
    if let Ok(guard) = lock.lock() {
        if let Some(last) = *guard {
            let elapsed = last.elapsed().as_secs();
            if elapsed < FETCH_COOLDOWN_SECS {
                let remaining = FETCH_COOLDOWN_SECS - elapsed;
                let mins = remaining / 60;
                let secs = remaining % 60;
                return Err(format!(
                    "Limite de 10 minutos ativo. Aguarde {mins}m {secs:02}s para atualizar novamente."
                ));
            }
        }
    }

    let client = crate::ggg_oauth::build_http_client()?;

    let now_secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| format!("Erro de relógio do sistema: {e}"))?
        .as_secs();
    let latest_completed_hour = (now_secs / 3600).saturating_sub(1) * 3600;
    let initial_hour = hour_id.unwrap_or(latest_completed_hour);

    let mut data = fetch_hour(&client, &target_realm, initial_hour).await?;
    let mut resolved_hour = initial_hour;

    // If the latest hour snapshot isn't published yet, fall back one more hour
    if hour_id.is_none() && data.markets.is_empty() && initial_hour >= 3600 {
        let fallback_hour = initial_hour - 3600;
        let fallback_data = fetch_hour(&client, &target_realm, fallback_hour).await?;
        if !fallback_data.markets.is_empty() {
            data = fallback_data;
            resolved_hour = fallback_hour;
        }
    }

    if let Ok(mut guard) = lock.lock() {
        *guard = Some(Instant::now());
    }

    Ok(CurrencyExchangeResult {
        realm: target_realm,
        hour_id: resolved_hour,
        next_change_id: data.next_change_id,
        markets: data.markets,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_deserialize_currency_exchange_response() {
        let json = r#"{
            "next_change_id": 1766401200,
            "markets": [
                {
                    "league": "Standard",
                    "market_id": "divine|exalted",
                    "market_pair": ["divine", "exalted"],
                    "volume_traded": { "divine": 10.0, "exalted": 500.0 },
                    "lowest_stock": { "divine": 1.0, "exalted": 48.0 },
                    "highest_stock": { "divine": 5.0, "exalted": 250.0 },
                    "lowest_ratio": { "divine": 0.02, "exalted": 48.0 },
                    "highest_ratio": { "divine": 0.021, "exalted": 52.0 }
                }
            ]
        }"#;
        let parsed: ApiCurrencyExchangeResponse = serde_json::from_str(json).unwrap();
        assert_eq!(parsed.next_change_id, Some(1766401200));
        assert_eq!(parsed.markets.len(), 1);
        assert_eq!(parsed.markets[0].market_id, "divine|exalted");
        assert_eq!(parsed.markets[0].lowest_ratio.get("exalted"), Some(&48.0));
    }

    #[test]
    fn test_deserialize_trade_static_response() {
        let json = r#"{
            "result": [
                {
                    "entries": [
                        {
                            "id": "divine",
                            "text": "Divine Orb",
                            "image": "/gen/image/divine.png"
                        },
                        {
                            "id": "noimg",
                            "text": "No Image"
                        }
                    ]
                }
            ]
        }"#;
        let parsed: TradeStaticResponse = serde_json::from_str(json).unwrap();
        assert_eq!(parsed.result.len(), 1);
        assert_eq!(parsed.result[0].entries.len(), 2);
        assert_eq!(parsed.result[0].entries[0].id, "divine");
        assert_eq!(
            parsed.result[0].entries[0].image.as_deref(),
            Some("/gen/image/divine.png")
        );
        assert!(parsed.result[0].entries[1].image.is_none());
    }

    #[test]
    fn test_parse_trade_stats_skips_pseudo_and_deduplicates() {
        let json = r##"{
            "result": [
                {
                    "id": "pseudo",
                    "label": "Pseudo",
                    "entries": [
                        { "id": "pseudo.pseudo_total_life", "text": "+# to maximum Life", "type": "pseudo" }
                    ]
                },
                {
                    "id": "explicit",
                    "label": "Explicit",
                    "entries": [
                        { "id": "explicit.stat_1", "text": "+# to Maximum Life", "type": "explicit" },
                        { "id": "explicit.stat_2", "text": "#% increased Physical Damage", "type": "explicit" }
                    ]
                },
                {
                    "id": "implicit",
                    "label": "Implicit",
                    "entries": [
                        { "id": "implicit.stat_1", "text": "+# to maximum life", "type": "implicit" }
                    ]
                }
            ]
        }"##;
        let parsed: TradeStatsResponse = serde_json::from_str(json).unwrap();
        let stats = parse_trade_stats_response(parsed);
        assert_eq!(stats.len(), 2);
        assert_eq!(stats[0].id, "explicit.stat_1");
        assert_eq!(stats[1].id, "explicit.stat_2");
    }
}
