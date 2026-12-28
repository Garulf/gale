mod support;

use gale_core::config::{CurveConfig, VirtualSensorConfig};
use serde_json::json;
use support::{Agent, Daemon};

const CONFIG: &str = r#"
active_profile = "main"

[api]
api_key = "stored-key"

[mqtt]
password = "mqtt-secret"

[profiles.main.sensors.room]
type = "webhook"
token = "room-token"

[profiles.main.curves.cpu]
type = "point"
sensor = "desk/temp1"
points = [[30.0, 20.0], [70.0, 100.0]]

[profiles.main.assignments]
"desk/pwm1" = "cpu"

[profiles.quiet.curves.low]
type = "flat"
duty = 10.0

[ui.graph.main]
"curve:cpu" = [10.0, 20.0]
"#;

async fn desk() -> (Daemon, Agent) {
    let daemon = Daemon::start(CONFIG, None).await;
    let agent = Agent::connect(&daemon.url, None).await;
    (daemon, agent)
}

#[tokio::test(flavor = "multi_thread")]
async fn agents_get_described_tools_and_usage_instructions() {
    let (_daemon, agent) = desk().await;

    let tools = agent.tools().await;
    assert!(tools
        .iter()
        .all(|tool| tool.description.as_ref().is_some_and(|d| !d.is_empty())));
    assert!(agent.instructions().contains("get_inventory"));

    let hints = |name: &str| {
        let tool = tools.iter().find(|tool| tool.name == name).unwrap();
        let hints = tool.annotations.clone().unwrap();
        (hints.read_only_hint, hints.destructive_hint)
    };
    assert_eq!(hints("get_status").0, Some(true));
    assert_eq!(hints("create_profile"), (Some(false), Some(false)));
    assert_eq!(hints("edit_profile"), (Some(false), Some(true)));
}

#[tokio::test(flavor = "multi_thread")]
async fn edit_profile_schema_spells_out_the_curve_types() {
    let (_daemon, agent) = desk().await;
    let tools = agent.tools().await;
    let edit = tools.iter().find(|t| t.name == "edit_profile").unwrap();
    let schema = serde_json::to_string(&edit.input_schema).unwrap();
    for field in ["hysteresis", "rise_pct_per_sec", "target_temp", "subtract"] {
        assert!(schema.contains(field), "{field} missing from {schema}");
    }
}

#[tokio::test(flavor = "multi_thread")]
async fn reads_live_state() {
    let (_daemon, agent) = desk().await;

    let status = agent.call_json("get_status", json!({})).await;
    assert_eq!(status["sensors"]["desk/temp1"], 40.0);

    let inventory = agent.call_json("get_inventory", json!({})).await;
    assert_eq!(inventory["controls"][0]["id"], "desk/pwm1");

    let version = agent.call_json("get_version", json!({})).await;
    assert_eq!(version["version"], env!("CARGO_PKG_VERSION"));

    let warnings = agent.call_json("get_warnings", json!({})).await;
    assert!(warnings["warnings"].is_array());

    let config = agent.call_json("get_config", json!({})).await;
    assert_eq!(config["active_profile"], "main");

    let profile = agent
        .call_json("get_profile", json!({"name": "quiet"}))
        .await;
    assert_eq!(profile["curves"]["low"]["duty"], 10.0);
}

#[tokio::test(flavor = "multi_thread")]
async fn overrides_and_releases_a_fan() {
    let (daemon, agent) = desk().await;

    agent
        .call("set_fan_duty", json!({"id": "desk/pwm1", "duty": 55.0}))
        .await;
    daemon.host.tick(1.0).await;
    let status = agent.call_json("get_status", json!({})).await;
    assert_eq!(status["manual"]["desk/pwm1"], 55.0);

    agent.call("release_fan", json!({"id": "desk/pwm1"})).await;
    daemon.host.tick(1.0).await;
    let status = agent.call_json("get_status", json!({})).await;
    assert_eq!(status["manual"], json!({}));
}

#[tokio::test(flavor = "multi_thread")]
async fn daemon_rejections_reach_the_agent_as_tool_errors() {
    let (_daemon, agent) = desk().await;
    let error = agent
        .try_call("set_fan_duty", json!({"id": "desk/pwm1", "duty": 150.0}))
        .await
        .unwrap_err();
    assert!(error.contains("0..=100"), "{error}");
}

#[tokio::test(flavor = "multi_thread")]
async fn bodyless_failures_still_say_what_went_wrong() {
    let (_daemon, agent) = desk().await;
    let error = agent
        .try_call("activate_profile", json!({"name": "nope"}))
        .await
        .unwrap_err();
    assert!(error.contains("404 Not Found"), "{error}");
}

#[tokio::test(flavor = "multi_thread")]
async fn api_key_is_sent_and_required() {
    let daemon = Daemon::start(CONFIG, Some("stored-key")).await;

    let trusted = Agent::connect(&daemon.url, Some("stored-key")).await;
    trusted.call("get_status", json!({})).await;

    let stranger = Agent::connect(&daemon.url, None).await;
    let error = stranger
        .try_call("get_status", json!({}))
        .await
        .unwrap_err();
    assert!(error.contains("GALE_API_KEY"), "{error}");
}

#[tokio::test(flavor = "multi_thread")]
async fn an_unreachable_daemon_is_a_tool_error_naming_the_url() {
    let agent = Agent::connect("http://127.0.0.1:1", None).await;
    let error = agent.try_call("get_status", json!({})).await.unwrap_err();
    assert!(error.contains("http://127.0.0.1:1"), "{error}");
}

#[tokio::test(flavor = "multi_thread")]
async fn edit_profile_changes_only_what_it_names() {
    let (daemon, agent) = desk().await;
    let before = daemon.host.config();

    agent
        .call(
            "edit_profile",
            json!({
                "name": "main",
                "set_sensors": {"warm": {"type": "offset", "input": "desk/temp1", "add": 2.0, "scale": 1.0}},
                "set_curves": {"case": {"type": "linear", "sensor": "virtual/warm",
                    "min_temp": 30.0, "max_temp": 60.0, "min_duty": 20.0, "max_duty": 80.0}},
                "set_assignments": {"desk/pwm1": "case"},
                "remove_curves": ["cpu"]
            }),
        )
        .await;

    let mut expected = before;
    let main = expected.profiles.get_mut("main").unwrap();
    main.sensors.insert(
        "warm".into(),
        VirtualSensorConfig::Offset {
            input: "desk/temp1".into(),
            add: 2.0,
            scale: 1.0,
        },
    );
    main.curves.remove("cpu");
    main.curves.insert(
        "case".into(),
        CurveConfig::Linear {
            sensor: "virtual/warm".into(),
            min_temp: 30.0,
            max_temp: 60.0,
            min_duty: 20.0,
            max_duty: 80.0,
            hysteresis: None,
            response: None,
        },
    );
    main.assignments.insert("desk/pwm1".into(), "case".into());
    assert_eq!(daemon.host.config(), expected);
}

#[tokio::test(flavor = "multi_thread")]
async fn a_rejected_edit_changes_nothing() {
    let (daemon, agent) = desk().await;
    let before = daemon.host.config();

    let error = agent
        .try_call(
            "edit_profile",
            json!({"name": "main", "remove_curves": ["cpu"]}),
        )
        .await
        .unwrap_err();
    assert!(error.contains("cpu"), "{error}");

    let error = agent
        .try_call(
            "edit_profile",
            json!({"name": "main", "remove_curves": ["typo"]}),
        )
        .await
        .unwrap_err();
    assert!(error.contains("typo"), "{error}");

    assert_eq!(daemon.host.config(), before);
}

#[tokio::test(flavor = "multi_thread")]
async fn misspelled_arguments_are_refused_instead_of_ignored() {
    let (daemon, agent) = desk().await;
    let before = daemon.host.config();

    for (tool, arguments, typo) in [
        (
            "edit_profile",
            json!({"name": "main", "curves": {}}),
            "curves",
        ),
        (
            "set_fan_limits",
            json!({"id": "desk/pwm1", "minimum": 20.0}),
            "minimum",
        ),
    ] {
        let error = agent.try_call(tool, arguments).await.unwrap_err();
        assert!(error.contains(typo), "{error}");
    }

    assert_eq!(daemon.host.config(), before);
}

#[tokio::test(flavor = "multi_thread")]
async fn editing_an_unknown_profile_names_the_ones_that_exist() {
    let (_daemon, agent) = desk().await;
    let error = agent
        .try_call("edit_profile", json!({"name": "nope"}))
        .await
        .unwrap_err();
    assert!(error.contains("main") && error.contains("quiet"), "{error}");
}

#[tokio::test(flavor = "multi_thread")]
async fn set_config_replaces_the_config_and_keeps_redacted_secrets() {
    let (daemon, agent) = desk().await;
    let before = daemon.host.config();

    let mut config = agent.call_json("get_config", json!({})).await;
    config["tick_interval_ms"] = json!(500);
    agent.call("set_config", json!({"config": config})).await;

    let mut expected = before;
    expected.tick_interval_ms = 500;
    assert_eq!(daemon.host.config(), expected);
}

#[tokio::test(flavor = "multi_thread")]
async fn profiles_can_be_created_copied_activated_and_deleted() {
    let (daemon, agent) = desk().await;

    agent.call("create_profile", json!({"name": "blank"})).await;
    assert!(daemon.host.config().profiles["blank"].curves.is_empty());

    agent
        .call(
            "create_profile",
            json!({"name": "main two", "copy_from": "main"}),
        )
        .await;
    let config = daemon.host.config();
    assert_eq!(
        config.profiles["main two"].curves,
        config.profiles["main"].curves
    );
    assert_eq!(
        config.profiles["main two"].assignments,
        config.profiles["main"].assignments
    );
    assert_eq!(config.ui.graph["main two"], config.ui.graph["main"]);

    let error = agent
        .try_call(
            "create_profile",
            json!({"name": "quiet", "copy_from": "main"}),
        )
        .await
        .unwrap_err();
    assert!(error.contains("already exists"), "{error}");

    agent
        .call("activate_profile", json!({"name": "main two"}))
        .await;
    assert_eq!(daemon.host.config().active_profile, "main two");

    agent.call("delete_profile", json!({"name": "blank"})).await;
    assert!(!daemon.host.config().profiles.contains_key("blank"));
}

#[tokio::test(flavor = "multi_thread")]
async fn copying_an_unknown_profile_leaves_no_empty_one_behind() {
    let (daemon, agent) = desk().await;
    agent
        .try_call(
            "create_profile",
            json!({"name": "new", "copy_from": "nope"}),
        )
        .await
        .unwrap_err();
    assert!(!daemon.host.config().profiles.contains_key("new"));
}

#[tokio::test(flavor = "multi_thread")]
async fn labels_limits_presets_and_dashboard_round_trip() {
    let (daemon, agent) = desk().await;

    agent
        .call("set_label", json!({"id": "desk/pwm1", "label": "Front"}))
        .await;
    agent
        .call(
            "set_fan_limits",
            json!({"id": "desk/pwm1", "min_duty": 20.0, "max_duty": 80.0}),
        )
        .await;
    agent
        .call(
            "save_preset",
            json!({"name": "soft", "preset": {"type": "flat", "duty": 30.0}}),
        )
        .await;
    agent
        .call("set_dashboard_hidden", json!({"ids": ["desk/fan1"]}))
        .await;

    let config = daemon.host.config();
    assert_eq!(config.labels["desk/pwm1"], "Front");
    assert_eq!(config.controls["desk/pwm1"].min_duty, Some(20.0));
    assert_eq!(config.controls["desk/pwm1"].max_duty, Some(80.0));
    assert_eq!(config.ui.dashboard.hidden, ["desk/fan1"]);
    let presets = agent.call_json("get_presets", json!({})).await;
    assert_eq!(presets["user"]["soft"]["duty"], 30.0);

    agent.call("clear_label", json!({"id": "desk/pwm1"})).await;
    agent
        .call("clear_fan_limits", json!({"id": "desk/pwm1"}))
        .await;
    agent.call("delete_preset", json!({"name": "soft"})).await;

    let config = daemon.host.config();
    assert!(config.labels.is_empty());
    assert!(config.controls.is_empty());
    assert!(config.presets.is_empty());
}

#[tokio::test(flavor = "multi_thread")]
async fn calibration_can_be_started_followed_and_cancelled() {
    let (_daemon, agent) = desk().await;
    let fan = json!({"id": "desk/pwm1"});

    agent.call("start_calibration", fan.clone()).await;
    let progress = agent.call_json("get_calibration", fan.clone()).await;
    assert_eq!(progress["state"], "running");
    agent.call("cancel_calibration", fan).await;
}

#[tokio::test(flavor = "multi_thread")]
async fn webhook_sensors_can_be_addressed_by_name() {
    let (daemon, agent) = desk().await;

    let url = agent
        .call_json("get_webhook_url", json!({"name": "room"}))
        .await;
    assert_eq!(url["url"], format!("{}/api/webhook/room-token", daemon.url));

    agent
        .call("send_webhook_value", json!({"name": "room", "value": 21.5}))
        .await;
    daemon.host.tick(1.0).await;
    let status = agent.call_json("get_status", json!({})).await;
    assert_eq!(status["sensors"]["virtual/room"], 21.5);
}
