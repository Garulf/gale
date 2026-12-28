mod params;
mod profiles;

use crate::client::{encode_id_path, encode_segment, GaleClient};
use params::*;
use profiles::profile_path;
use rmcp::handler::server::wrapper::Parameters;
use rmcp::model::{Implementation, ServerCapabilities, ServerConfig};
use rmcp::{tool, tool_handler, tool_router, ServerHandler, ServiceExt};
use serde::Serialize;
use serde_json::{json, Value};
use std::sync::Arc;

const INSTRUCTIONS: &str = "\
Gale is a fan control daemon. These tools cover its REST API.

Start with get_inventory for the ids and labels of sensors (inputs) and controls (fans and \
pumps), and get_status for live readings. Fan speeds are duties in percent.

The active profile decides fan speeds: assignments map a control to a curve, curves turn a sensor \
or other curves into a duty, and virtual sensors, used as \"virtual/<name>\", combine other \
sensors. Changes to the active profile reach the fans at once and are saved. To try something \
without losing the current setup, create_profile with copy_from, edit the copy and activate it.

set_fan_duty overrides the curves whatever the temperature until release_fan or a daemon restart, \
so always release what you set. Take care with pumps: slowing or calibrating one can overheat the \
machine. A label or the user can tell you which control is a pump.";

type ToolResult = Result<String, String>;

pub fn serve(client: GaleClient) -> Result<(), String> {
    let runtime = tokio::runtime::Runtime::new().map_err(|error| error.to_string())?;
    runtime.block_on(async {
        let server = GaleMcp {
            client: Arc::new(client),
        };
        let session = server
            .serve(rmcp::transport::stdio())
            .await
            .map_err(|error| error.to_string())?;
        session.waiting().await.map_err(|error| error.to_string())?;
        Ok(())
    })
}

struct GaleMcp {
    client: Arc<GaleClient>,
}

impl GaleMcp {
    async fn run<F>(&self, work: F) -> ToolResult
    where
        F: FnOnce(&GaleClient) -> Result<Option<Value>, String> + Send + 'static,
    {
        let client = self.client.clone();
        let answer = tokio::task::spawn_blocking(move || work(&client))
            .await
            .map_err(|error| error.to_string())??;
        Ok(answer.map_or_else(|| "Done.".to_string(), |json| json.to_string()))
    }

    async fn get(&self, path: impl Into<String>) -> ToolResult {
        let path = path.into();
        self.run(move |client| client.get(&path).map(Some)).await
    }

    async fn send(&self, method: &'static str, path: String) -> ToolResult {
        self.run(move |client| client.send(method, &path, None))
            .await
    }

    async fn put(&self, path: impl Into<String>, body: impl Serialize) -> ToolResult {
        let path = path.into();
        let body = serde_json::to_value(body).map_err(|error| error.to_string())?;
        self.run(move |client| client.send("PUT", &path, Some(body)))
            .await
    }
}

fn hardware_path(resource: &str, id: &str) -> String {
    format!("/api/{resource}/{}", encode_id_path(id))
}

fn preset_path(name: &str) -> String {
    format!("/api/presets/{}", encode_segment(name))
}

fn webhook_url_path(name: &str) -> String {
    format!("/api/webhook-url/{}", encode_segment(name))
}

fn send_webhook_value(client: &GaleClient, hook: WebhookValue) -> Result<Option<Value>, String> {
    let answer = client.get(&webhook_url_path(&hook.name))?;
    let token = answer["url"]
        .as_str()
        .and_then(|url| url.rsplit('/').next())
        .ok_or("the daemon sent no webhook url")?;
    client.send(
        "POST",
        &format!("/api/webhook/{token}"),
        Some(json!({ "value": hook.value })),
    )
}

#[tool_router]
impl GaleMcp {
    /// Live readings: every sensor value, applied fan duties, curve outputs, manual overrides and the active profile.
    #[tool(annotations(read_only_hint = true))]
    async fn get_status(&self) -> ToolResult {
        self.get("/api/status").await
    }

    /// Sensors and controls with id, label and kind, plus the active profile's virtual sensors.
    #[tool(annotations(read_only_hint = true))]
    async fn get_inventory(&self) -> ToolResult {
        self.get("/api/inventory").await
    }

    /// Current problems, such as missing drivers or a curve that reads a sensor the machine does not have.
    #[tool(annotations(read_only_hint = true))]
    async fn get_warnings(&self) -> ToolResult {
        self.get("/api/warnings").await
    }

    /// The daemon's version. Daemons up to 0.12 answer 404.
    #[tool(annotations(read_only_hint = true))]
    async fn get_version(&self) -> ToolResult {
        self.get("/api/version").await
    }

    /// The whole config with secrets left out. It can be large; get_profile is enough for one profile.
    #[tool(annotations(read_only_hint = true))]
    async fn get_config(&self) -> ToolResult {
        self.get("/api/config").await
    }

    /// Replace the whole config. Prefer the narrower tools where one fits. Start from get_config: anything left out is reset, except that null secrets and empty webhook tokens keep their stored value. An empty api_key removes the key.
    #[tool(annotations(read_only_hint = false, destructive_hint = true))]
    async fn set_config(&self, Parameters(new): Parameters<NewConfig>) -> ToolResult {
        self.put("/api/config", new.config).await
    }

    /// One profile's curves, virtual sensors and assignments.
    #[tool(annotations(read_only_hint = true))]
    async fn get_profile(&self, Parameters(profile): Parameters<Named>) -> ToolResult {
        self.run(move |client| profiles::read(client, &profile.name).map(Some))
            .await
    }

    /// Create a profile, empty or as a copy of another. It does not become active. Webhook sensors in a copy get a new URL.
    #[tool(annotations(read_only_hint = false, destructive_hint = false))]
    async fn create_profile(&self, Parameters(new): Parameters<NewProfile>) -> ToolResult {
        self.run(move |client| profiles::create(client, &new.name, new.copy_from.as_deref()))
            .await
    }

    /// Add, replace or remove curves, virtual sensors and assignments in one profile, all or nothing. Everything not named stays as it is. Curve fields named temp use the unit of the sensor they read, and duties are percent. Curves refer to a sensor by hardware id or "virtual/<name>".
    #[tool(annotations(read_only_hint = false, destructive_hint = true))]
    async fn edit_profile(&self, Parameters(edit): Parameters<ProfileEdit>) -> ToolResult {
        self.run(move |client| profiles::edit(client, edit)).await
    }

    /// Delete a profile. The active one is refused.
    #[tool(annotations(read_only_hint = false, destructive_hint = true))]
    async fn delete_profile(&self, Parameters(profile): Parameters<Named>) -> ToolResult {
        self.send("DELETE", profile_path(&profile.name)).await
    }

    /// Switch the fans to another profile. The choice is saved.
    #[tool(annotations(read_only_hint = false, destructive_hint = false))]
    async fn activate_profile(&self, Parameters(profile): Parameters<Named>) -> ToolResult {
        self.send("POST", format!("{}/activate", profile_path(&profile.name)))
            .await
    }

    /// Hold a fan at a fixed duty, ignoring its curve and any temperature, until release_fan or a daemon restart.
    #[tool(annotations(read_only_hint = false, destructive_hint = false))]
    async fn set_fan_duty(&self, Parameters(fan): Parameters<FanDuty>) -> ToolResult {
        self.put(
            hardware_path("controls", &fan.id),
            json!({ "duty": fan.duty }),
        )
        .await
    }

    /// End a set_fan_duty override and return the fan to its curve.
    #[tool(annotations(read_only_hint = false, destructive_hint = false))]
    async fn release_fan(&self, Parameters(fan): Parameters<HardwareId>) -> ToolResult {
        self.send("DELETE", hardware_path("controls", &fan.id))
            .await
    }

    /// Set the display name of a sensor or control.
    #[tool(annotations(read_only_hint = false, destructive_hint = false))]
    async fn set_label(&self, Parameters(label): Parameters<Label>) -> ToolResult {
        self.put(
            hardware_path("labels", &label.id),
            json!({ "label": label.label }),
        )
        .await
    }

    /// Restore the hardware's own name for a sensor or control.
    #[tool(annotations(read_only_hint = false, destructive_hint = false))]
    async fn clear_label(&self, Parameters(hardware): Parameters<HardwareId>) -> ToolResult {
        self.send("DELETE", hardware_path("labels", &hardware.id))
            .await
    }

    /// Set a fan's duty limits in percent, for every profile. Replaces all four: requests below stop_duty stop the fan, start_duty is the least that starts it from standstill, min_duty and max_duty bound it. Current values are under controls in get_config.
    #[tool(annotations(read_only_hint = false, destructive_hint = false))]
    async fn set_fan_limits(&self, Parameters(fan): Parameters<FanLimits>) -> ToolResult {
        self.put(hardware_path("control-settings", &fan.id), fan.settings())
            .await
    }

    /// Remove a fan's duty limits.
    #[tool(annotations(read_only_hint = false, destructive_hint = false))]
    async fn clear_fan_limits(&self, Parameters(fan): Parameters<HardwareId>) -> ToolResult {
        self.send("DELETE", hardware_path("control-settings", &fan.id))
            .await
    }

    /// Curve shapes that can be reused in edit_profile, built in and saved.
    #[tool(annotations(read_only_hint = true))]
    async fn get_presets(&self) -> ToolResult {
        self.get("/api/presets").await
    }

    /// Save a curve shape for reuse, replacing a saved one of the same name.
    #[tool(annotations(read_only_hint = false, destructive_hint = false))]
    async fn save_preset(&self, Parameters(new): Parameters<Preset>) -> ToolResult {
        self.put(preset_path(&new.name), new.preset).await
    }

    /// Delete a saved preset.
    #[tool(annotations(read_only_hint = false, destructive_hint = true))]
    async fn delete_preset(&self, Parameters(preset): Parameters<Named>) -> ToolResult {
        self.send("DELETE", preset_path(&preset.name)).await
    }

    /// Measure a fan's stop, start and minimum duty and save them as its limits. Takes a few minutes and brings the fan to a standstill, so never use it on a pump. Follow it with get_calibration.
    #[tool(annotations(read_only_hint = false, destructive_hint = true))]
    async fn start_calibration(&self, Parameters(fan): Parameters<HardwareId>) -> ToolResult {
        self.send("POST", hardware_path("calibrate", &fan.id)).await
    }

    /// Progress or result of a fan's calibration.
    #[tool(annotations(read_only_hint = true))]
    async fn get_calibration(&self, Parameters(fan): Parameters<HardwareId>) -> ToolResult {
        self.get(hardware_path("calibrate", &fan.id)).await
    }

    /// Stop a running calibration and return the fan to its curve.
    #[tool(annotations(read_only_hint = false, destructive_hint = false))]
    async fn cancel_calibration(&self, Parameters(fan): Parameters<HardwareId>) -> ToolResult {
        self.send("DELETE", hardware_path("calibrate", &fan.id))
            .await
    }

    /// The URL other software posts to for one of the active profile's webhook sensors. It contains the sensor's secret token.
    #[tool(annotations(read_only_hint = true))]
    async fn get_webhook_url(&self, Parameters(sensor): Parameters<Named>) -> ToolResult {
        self.get(webhook_url_path(&sensor.name)).await
    }

    /// Give one of the active profile's webhook sensors a new value.
    #[tool(annotations(read_only_hint = false, destructive_hint = false))]
    async fn send_webhook_value(&self, Parameters(hook): Parameters<WebhookValue>) -> ToolResult {
        self.run(move |client| send_webhook_value(client, hook))
            .await
    }

    /// Choose which sensors and controls the web dashboard hides.
    #[tool(annotations(read_only_hint = false, destructive_hint = false))]
    async fn set_dashboard_hidden(
        &self,
        Parameters(dashboard): Parameters<DashboardHidden>,
    ) -> ToolResult {
        self.put("/api/ui/dashboard", json!({ "hidden": dashboard.ids }))
            .await
    }
}

#[tool_handler]
impl ServerHandler for GaleMcp {
    fn get_info(&self) -> ServerConfig {
        ServerConfig::new(ServerCapabilities::builder().enable_tools().build())
            .with_server_info(Implementation::new("gale", env!("CARGO_PKG_VERSION")))
            .with_instructions(INSTRUCTIONS)
    }
}
