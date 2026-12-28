mod client;
mod mcp;

use clap::{Parser, Subcommand};
use client::{encode_id_path, encode_segment, GaleClient};
use gale_core::config::GaleConfig;
use serde_json::Value;

#[derive(Parser)]
#[command(name = "gale", about = "Gale fan control CLI")]
struct Cli {
    #[arg(
        long,
        global = true,
        env = "GALE_URL",
        default_value = "http://127.0.0.1:5250"
    )]
    url: String,
    #[arg(long, global = true, env = "GALE_API_KEY")]
    api_key: Option<String>,
    #[command(subcommand)]
    command: Command,
}

#[derive(Subcommand)]
enum Command {
    Status,
    Inventory,
    Set {
        id: String,
        pct: f64,
    },
    Release {
        id: String,
    },
    Profile {
        name: String,
    },
    Config,
    /// Serve the daemon's API to AI agents as an MCP server on stdio
    Mcp,
}

fn main() {
    let cli = Cli::parse();
    let result = run(&cli);
    if let Err(message) = result {
        eprintln!("{message}");
        std::process::exit(1);
    }
}

fn run(cli: &Cli) -> Result<(), String> {
    let client = GaleClient::new(&cli.url, cli.api_key.as_deref());
    match &cli.command {
        Command::Status => {
            let status: Value = client.get("/api/status")?;
            print!("{}", render_status(&status));
            Ok(())
        }
        Command::Inventory => {
            let inventory: Value = client.get("/api/inventory")?;
            print!("{}", render_inventory(&inventory));
            Ok(())
        }
        Command::Set { id, pct } => client
            .send(
                "PUT",
                &format!("/api/controls/{}", encode_id_path(id)),
                Some(serde_json::json!({ "duty": pct })),
            )
            .map(drop),
        Command::Release { id } => client
            .send(
                "DELETE",
                &format!("/api/controls/{}", encode_id_path(id)),
                None,
            )
            .map(drop),
        Command::Profile { name } => client
            .send(
                "POST",
                &format!("/api/profiles/{}/activate", encode_segment(name)),
                None,
            )
            .map(drop),
        Command::Mcp => mcp::serve(client),
        Command::Config => {
            let config: GaleConfig =
                serde_json::from_value(client.get("/api/config")?).map_err(|e| e.to_string())?;
            print!("{}", config.to_toml().map_err(|e| e.to_string())?);
            Ok(())
        }
    }
}

fn render_status(status: &Value) -> String {
    let mut out = String::from("sensors:\n");
    push_map(&mut out, &status["sensors"], |v| {
        v.as_f64()
            .map(|n| format!("{n:.1}"))
            .unwrap_or_else(|| "n/a".into())
    });
    out.push_str("controls:\n");
    let manual = &status["manual"];
    if let Some(duties) = status["duties"].as_object() {
        let mut keys: Vec<_> = duties.keys().collect();
        keys.sort();
        for key in keys {
            let duty = duties[key].as_f64().unwrap_or(0.0);
            let marker = if manual.get(key).is_some() {
                " (manual)"
            } else {
                ""
            };
            out.push_str(&format!("  {key}  {duty:.1}%{marker}\n"));
        }
    }
    out
}

fn render_inventory(inventory: &Value) -> String {
    let mut out = String::from("sensors:\n");
    for sensor in inventory["sensors"].as_array().unwrap_or(&Vec::new()) {
        out.push_str(&format!(
            "  {}  [{}]  {}\n",
            sensor["id"].as_str().unwrap_or(""),
            sensor["kind"].as_str().unwrap_or(""),
            sensor["label"].as_str().unwrap_or("")
        ));
    }
    out.push_str("controls:\n");
    for control in inventory["controls"].as_array().unwrap_or(&Vec::new()) {
        out.push_str(&format!(
            "  {}  {}\n",
            control["id"].as_str().unwrap_or(""),
            control["label"].as_str().unwrap_or("")
        ));
    }
    if let Some(virtual_sensors) = inventory["virtual"].as_array() {
        if !virtual_sensors.is_empty() {
            out.push_str("virtual:\n");
            for sensor in virtual_sensors {
                let inputs: Vec<&str> = sensor["inputs"]
                    .as_array()
                    .map(Vec::as_slice)
                    .unwrap_or(&[])
                    .iter()
                    .map(|v| v.as_str().unwrap_or(""))
                    .collect();
                out.push_str(&format!(
                    "  {}  [{}]  {}\n",
                    sensor["id"].as_str().unwrap_or(""),
                    sensor["type"].as_str().unwrap_or(""),
                    inputs.join(", ")
                ));
            }
        }
    }
    out
}

fn push_map(out: &mut String, map: &Value, fmt: impl Fn(&Value) -> String) {
    if let Some(object) = map.as_object() {
        let mut keys: Vec<_> = object.keys().collect();
        keys.sort();
        for key in keys {
            out.push_str(&format!("  {key}  {}\n", fmt(&object[key])));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn render_status_sorts_and_marks_manual() {
        let status = serde_json::json!({
            "sensors": {"b/t": 45.5, "a/t": null},
            "duties": {"p2": 70.0, "p1": 42.0},
            "manual": {"p2": 70.0},
            "active_profile": "default"
        });
        let text = render_status(&status);
        assert_eq!(
            text,
            "sensors:\n  a/t  n/a\n  b/t  45.5\ncontrols:\n  p1  42.0%\n  p2  70.0% (manual)\n"
        );
    }

    #[test]
    fn render_inventory_lists_virtual_sensors() {
        let inventory = serde_json::json!({
            "sensors": [],
            "controls": [],
            "virtual": [{"id": "virtual/cpu_hot", "type": "max", "inputs": ["t1", "t2"]}]
        });
        let text = render_inventory(&inventory);
        assert!(text.contains("virtual/cpu_hot  [max]  t1, t2"));

        let no_virtual = serde_json::json!({"sensors": [], "controls": []});
        assert!(!render_inventory(&no_virtual).contains("virtual:"));
    }

    #[test]
    fn render_inventory_lists_labels_and_kinds() {
        let inventory = serde_json::json!({
            "sensors": [{"id": "hwmon/x/temp1", "label": "CPUTIN", "kind": "temp"}],
            "controls": [{"id": "hwmon/x/pwm1", "label": "x pwm1"}]
        });
        let text = render_inventory(&inventory);
        assert!(text.contains("hwmon/x/temp1  [temp]  CPUTIN"));
        assert!(text.contains("hwmon/x/pwm1  x pwm1"));
    }
}
