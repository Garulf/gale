use gale_core::config::GaleConfig;
use gale_hw::{Backend, ControlInfo, HwError, Id, Inventory, SensorInfo, SensorKind};
use galed::api::{router, ApiContext};
use galed::backend_handle::BackendHandle;
use galed::backend_pool::BackendPool;
use galed::calibration::Calibrator;
use galed::config_store::ConfigStore;
use galed::engine_host::EngineHost;
use rmcp::model::{CallToolRequestParams, Tool};
use rmcp::service::RunningService;
use rmcp::transport::TokioChildProcess;
use rmcp::{RoleClient, ServiceExt};
use serde_json::Value;
use std::collections::HashMap;
use std::sync::{Arc, RwLock};

struct DeskFans;

impl Backend for DeskFans {
    fn name(&self) -> &str {
        "desk"
    }
    fn enumerate(&mut self) -> Result<Inventory, HwError> {
        Ok(desk_inventory())
    }
    fn read_all(&mut self) -> HashMap<Id, Option<f64>> {
        [
            ("desk/temp1".to_string(), Some(40.0)),
            ("desk/fan1".to_string(), Some(900.0)),
        ]
        .into()
    }
    fn set_duty(&mut self, _id: &str, _pct: f64) -> Result<(), HwError> {
        Ok(())
    }
    fn release(&mut self, _id: &str) -> Result<(), HwError> {
        Ok(())
    }
}

fn desk_inventory() -> Inventory {
    let sensor = |id: &str, kind| SensorInfo {
        id: id.into(),
        label: id.into(),
        kind,
    };
    Inventory {
        sensors: vec![
            sensor("desk/temp1", SensorKind::Temp),
            sensor("desk/fan1", SensorKind::Rpm),
        ],
        controls: vec![ControlInfo {
            id: "desk/pwm1".into(),
            label: "desk/pwm1".into(),
        }],
    }
}

pub struct Daemon {
    pub host: Arc<EngineHost>,
    pub url: String,
    _state: tempfile::TempDir,
}

impl Daemon {
    pub async fn start(config: &str, api_key: Option<&str>) -> Self {
        let state = tempfile::tempdir().unwrap();
        let pool = BackendPool::new(vec![BackendHandle::spawn(Box::new(DeskFans))]);
        let host = EngineHost::new(GaleConfig::from_toml(config).unwrap(), pool).unwrap();
        host.tick(1.0).await;
        let app = router(ApiContext {
            host: host.clone(),
            store: Arc::new(ConfigStore::new(state.path().join("config.toml"))),
            inventory: Arc::new(RwLock::new(desk_inventory())),
            api_key: api_key.map(str::to_string),
            calibrator: Arc::new(Calibrator::new()),
        });
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let url = format!("http://{}", listener.local_addr().unwrap());
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
        Self {
            host,
            url,
            _state: state,
        }
    }
}

pub struct Agent {
    client: RunningService<RoleClient, ()>,
}

impl Agent {
    pub async fn connect(url: &str, api_key: Option<&str>) -> Self {
        let mut command = tokio::process::Command::new(env!("CARGO_BIN_EXE_gale"));
        command
            .args(["mcp", "--url", url])
            .env_remove("GALE_API_KEY");
        if let Some(key) = api_key {
            command.env("GALE_API_KEY", key);
        }
        let transport = TokioChildProcess::new(command).unwrap();
        let client = ().serve(transport).await.expect("gale mcp speaks MCP");
        Self { client }
    }

    pub async fn tools(&self) -> Vec<Tool> {
        self.client.list_all_tools().await.unwrap()
    }

    pub fn instructions(&self) -> String {
        self.client
            .peer_info()
            .and_then(|info| info.instructions.clone())
            .unwrap_or_default()
    }

    /// Ok carries the text of a successful call, Err the text of a failed one.
    pub async fn try_call(&self, tool: &'static str, arguments: Value) -> Result<String, String> {
        let mut params = CallToolRequestParams::new(tool);
        params.arguments = arguments.as_object().cloned();
        let result = match self.client.call_tool(params).await {
            Ok(result) => result,
            Err(error) => return Err(error.to_string()),
        };
        let text = result
            .content
            .iter()
            .filter_map(|block| block.as_text().map(|text| text.text.as_str()))
            .collect::<String>();
        if result.is_error == Some(true) {
            Err(text)
        } else {
            Ok(text)
        }
    }

    pub async fn call(&self, tool: &'static str, arguments: Value) -> String {
        self.try_call(tool, arguments)
            .await
            .unwrap_or_else(|error| panic!("{tool} failed: {error}"))
    }

    pub async fn call_json(&self, tool: &'static str, arguments: Value) -> Value {
        serde_json::from_str(&self.call(tool, arguments).await).unwrap()
    }
}
