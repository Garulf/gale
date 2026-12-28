use super::params::ProfileEdit;
use crate::client::{encode_segment, GaleClient};
use serde::Serialize;
use serde_json::{Map, Value};
use std::collections::BTreeMap;

const LAYOUT_SECTIONS: [&str; 4] = ["graph", "hidden", "compact", "groups"];

pub fn profile_path(name: &str) -> String {
    format!("/api/profiles/{}", encode_segment(name))
}

pub fn read(client: &GaleClient, name: &str) -> Result<Value, String> {
    let mut config = client.get("/api/config")?;
    Ok(find(&mut config, name)?.take())
}

pub fn edit(client: &GaleClient, edit: ProfileEdit) -> Result<Option<Value>, String> {
    let mut config = client.get("/api/config")?;
    let profile = find(&mut config, &edit.name)?;
    update(
        section(profile, "sensors")?,
        &edit.remove_sensors,
        &edit.set_sensors,
    )?;
    update(
        section(profile, "curves")?,
        &edit.remove_curves,
        &edit.set_curves,
    )?;
    update(
        section(profile, "assignments")?,
        &edit.remove_assignments,
        &edit.set_assignments,
    )?;
    client.send("PUT", "/api/config", Some(config))
}

pub fn create(
    client: &GaleClient,
    name: &str,
    copy_from: Option<&str>,
) -> Result<Option<Value>, String> {
    let name = name.trim();
    let Some(source) = copy_from else {
        return client.send("PUT", &profile_path(name), None);
    };
    read(client, source)?;
    client.send("PUT", &profile_path(name), None)?;
    let mut config = client.get("/api/config")?;
    let copy = find(&mut config, source)?.clone();
    *find(&mut config, name)? = copy;
    copy_layout(&mut config, source, name);
    client.send("PUT", "/api/config", Some(config))
}

fn copy_layout(config: &mut Value, source: &str, target: &str) {
    for name in LAYOUT_SECTIONS {
        let Some(layouts) = config["ui"][name].as_object_mut() else {
            continue;
        };
        if let Some(layout) = layouts.get(source).cloned() {
            layouts.insert(target.to_string(), layout);
        }
    }
}

fn find<'a>(config: &'a mut Value, name: &str) -> Result<&'a mut Value, String> {
    let profiles = section(config, "profiles")?;
    let known = profiles.keys().cloned().collect::<Vec<_>>().join(", ");
    profiles
        .get_mut(name)
        .ok_or_else(|| format!("no profile '{name}', the profiles are: {known}"))
}

fn section<'a>(parent: &'a mut Value, name: &str) -> Result<&'a mut Map<String, Value>, String> {
    parent[name]
        .as_object_mut()
        .ok_or_else(|| format!("the daemon's config has no '{name}' section"))
}

fn update<T: Serialize>(
    entries: &mut Map<String, Value>,
    remove: &[String],
    set: &BTreeMap<String, T>,
) -> Result<(), String> {
    for name in remove {
        if entries.remove(name).is_none() {
            return Err(format!(
                "cannot remove '{name}', the profile does not have it"
            ));
        }
    }
    for (name, entry) in set {
        let value = serde_json::to_value(entry).map_err(|error| error.to_string())?;
        entries.insert(name.clone(), value);
    }
    Ok(())
}
