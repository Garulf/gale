use gale_core::config::{ControlSettings, CurveConfig, VirtualSensorConfig};
use gale_core::presets::CurvePreset;
use schemars::JsonSchema;
use serde::Deserialize;
use serde_json::{Map, Value};
use std::collections::BTreeMap;

#[derive(Deserialize, JsonSchema)]
pub struct Named {
    pub name: String,
}

#[derive(Deserialize, JsonSchema)]
pub struct HardwareId {
    /// Hardware id from get_inventory, such as "superio/nct6798d/pwm1".
    pub id: String,
}

#[derive(Deserialize, JsonSchema)]
pub struct NewConfig {
    /// The whole config, in the shape get_config returns.
    pub config: Map<String, Value>,
}

#[derive(Deserialize, JsonSchema)]
pub struct NewProfile {
    pub name: String,
    /// Existing profile to copy. Leave out for an empty profile.
    pub copy_from: Option<String>,
}

#[derive(Deserialize, JsonSchema)]
pub struct ProfileEdit {
    /// The profile to change.
    pub name: String,
    /// Curves to add or replace, by curve name.
    #[serde(default)]
    pub set_curves: BTreeMap<String, CurveConfig>,
    /// Virtual sensors to add or replace, by name without the "virtual/" prefix.
    #[serde(default)]
    pub set_sensors: BTreeMap<String, VirtualSensorConfig>,
    /// Curve name to drive each control with, by control id.
    #[serde(default)]
    pub set_assignments: BTreeMap<String, String>,
    #[serde(default)]
    pub remove_curves: Vec<String>,
    #[serde(default)]
    pub remove_sensors: Vec<String>,
    /// Control ids to hand back to the hardware.
    #[serde(default)]
    pub remove_assignments: Vec<String>,
}

#[derive(Deserialize, JsonSchema)]
pub struct FanDuty {
    /// Control id from get_inventory.
    pub id: String,
    /// Percent, 0 to 100.
    pub duty: f64,
}

#[derive(Deserialize, JsonSchema)]
pub struct Label {
    /// Sensor or control id from get_inventory.
    pub id: String,
    pub label: String,
}

#[derive(Deserialize, JsonSchema)]
pub struct FanLimits {
    /// Control id from get_inventory.
    pub id: String,
    #[serde(flatten)]
    pub limits: ControlSettings,
}

#[derive(Deserialize, JsonSchema)]
pub struct Preset {
    pub name: String,
    pub preset: CurvePreset,
}

#[derive(Deserialize, JsonSchema)]
pub struct DashboardHidden {
    /// Every sensor or control id to hide. Replaces the current list.
    pub ids: Vec<String>,
}

#[derive(Deserialize, JsonSchema)]
pub struct WebhookValue {
    /// Webhook sensor name without the "virtual/" prefix.
    pub name: String,
    pub value: f64,
}
