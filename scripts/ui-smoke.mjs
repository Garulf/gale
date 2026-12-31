import { deepStrictEqual } from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(scriptDir, "..");
const require = createRequire(path.join(repoRoot, "ui", "package.json"));
const puppeteer = require("puppeteer-core");

const BASE_URL = process.env.GALE_UI_SMOKE_BASE_URL || "http://127.0.0.1:5250";
const CHROME_PATH = process.env.GALE_UI_SMOKE_CHROME;
const SENSOR_LABEL = "CPUTIN";
const SENSOR_VALUE_TEXT = "45.0";
const CONTROL_LABEL = "it8792 pwm1";
const SENSOR_NODE = "sensor:hwmon/it8792";
const TEMP1 = "hwmon/it8792/temp1";
const TEMP2 = "hwmon/it8792/temp2";
const CONTROL_NODE = "control:hwmon/it8792";
const TEMP3 = "hwmon/it8792/temp3";
const TEMP5 = "hwmon/it8792/temp5";
const PWM3 = "hwmon/it8792/pwm3";
const PWM5 = "hwmon/it8792/pwm5";
const CONTROL_EDGE_ID =
  "curve:cpu:out->control:hwmon/it8792:hwmon/it8792/pwm1";
const LATE_SENSOR_EDGE_ID = `${SENSOR_NODE}:${TEMP5}->curve:late:sensor`;
const LATE_CONTROL_EDGE_ID = `curve:late:out->${CONTROL_NODE}:${PWM5}`;
const NEW_SENSOR_NAME = "gpu_hot";
const WEBHOOK_SENSOR_NAME = "remote_temp";
const WEBHOOK_NODE = `virtual:${WEBHOOK_SENSOR_NAME}`;
const WEBHOOK_STATUS_ID = `virtual/${WEBHOOK_SENSOR_NAME}`;
const WEBHOOK_VALUE = 51.5;
const WEBHOOK_VALUE_TEXT = "51.5°C";
const NO_VALUE_TEXT = "—°C";
const WEBHOOK_TIMEOUT_S = 0.5;
const UNKNOWN_TOKEN = "f".repeat(64);
const INPUTS_STRIP_PREFIX = "port:in:";
const DECLARED_CURVE = "curve:curve_1";
const CLOCK_CURVE = "clock";
const CLOCK_SENSOR = "cpu/clock";
const CLOCK_CURVE_NODE = `curve:${CLOCK_CURVE}`;
const CLOCK_AXIS_MAX = 20000;
const CLOCK_AXIS_LABEL = `${CLOCK_AXIS_MAX} MHz`;
const PLOT_LEFT = 44;
const PLOT_RIGHT = 544;

if (!CHROME_PATH) {
  console.error("GALE_UI_SMOKE_CHROME is not set");
  process.exit(1);
}

const results = [];

function record(name, fn) {
  return fn()
    .then(() => {
      results.push({ name, ok: true });
      console.log(`PASS ${name}`);
    })
    .catch((error) => {
      results.push({ name, ok: false, error });
      console.log(`FAIL ${name}: ${error.message}`);
    });
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function waitForSensorRow(page, label, expected, timeout) {
  await page.waitForFunction(
    (label, expected) => {
      const cards = Array.from(document.querySelectorAll(".temp-card"));
      return cards.some((card) => {
        const l = card.querySelector(".label");
        const v = card.querySelector(".value");
        return (
          l &&
          v &&
          l.textContent.trim() === label &&
          v.textContent.includes(expected)
        );
      });
    },
    { timeout },
    label,
    expected,
  );
}

async function findControlCard(page, label) {
  const handle = await page.evaluateHandle((label) => {
    const cards = Array.from(document.querySelectorAll(".card.control"));
    return (
      cards.find((card) => {
        const el = card.querySelector(".control-head .label");
        return el && el.textContent.trim() === label;
      }) || null
    );
  }, label);
  const element = handle.asElement();
  if (!element) {
    throw new Error(`control card for "${label}" not found`);
  }
  return element;
}

async function countCurvePoints(page) {
  return page.$$eval(
    "svg.graph circle.curve-point",
    (circles) => circles.length,
  );
}

function handleSelector(nodeId, handleId) {
  return `[data-node-id="${nodeId}"] [data-handleid="${handleId}"]`;
}

async function selectNode(page, selector) {
  await page.waitForSelector(selector, { timeout: 5000 });
  await page.evaluate((sel) => {
    document
      .querySelector(sel)
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
  }, selector);
}

async function centerOf(page, selector) {
  const element = await page.$(selector);
  assert(element, `${selector} not found`);
  const box = await element.boundingBox();
  assert(box, `${selector} has no bounding box`);
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const exposed = await element.evaluate(
    (el, point) => el.contains(document.elementFromPoint(point.x, point.y)),
    center,
  );
  const covering = await element.evaluate((el, point) => {
    const hit = document.elementFromPoint(point.x, point.y);
    return hit && !el.contains(hit)
      ? `${hit.tagName}.${hit.getAttribute("class") || ""}`
      : "";
  }, center);
  assert(
    exposed,
    `${selector} is covered at its center by ${covering || "nothing hittable"}`,
  );
  return center;
}

async function fitView(page) {
  await page.evaluate(() => {
    Array.from(document.querySelectorAll(".gale-toolbar button"))
      .find((b) => b.textContent.trim() === "Fit view")
      .click();
  });
}

async function dragConnection(page, sourceSelector, targetSelector) {
  const from = await centerOf(page, sourceSelector);
  const to = await centerOf(page, targetSelector);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
}

function portRowCount(page) {
  return page.$$eval(
    `[data-node-id^="${INPUTS_STRIP_PREFIX}"] .rows .row`,
    (els) => els.length,
  );
}

function countEdgeLabels(page) {
  return page.$$eval(".elabel", (els) => els.length);
}

async function saveGraph(page) {
  const [response] = await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().endsWith("/api/config") && res.request().method() === "PUT",
      { timeout: 5000 },
    ),
    page.evaluate(() => {
      document.querySelector('[data-testid="graph-save"]').click();
    }),
  ]);
  assert(response.status() === 204, `expected 204, got ${response.status()}`);
  await page.waitForFunction(
    () => !document.querySelector('[data-testid="graph-save"]').disabled,
    { timeout: 5000 },
  );
}

async function fetchConfig() {
  const response = await fetch(`${BASE_URL}/api/config`);
  assert(response.ok, `GET /api/config returned ${response.status}`);
  return response.json();
}

async function virtualNodeIds(page) {
  return page.$$eval('[data-node-id^="virtual:"]', (nodes) =>
    nodes.map((node) => node.getAttribute("data-node-id")),
  );
}

async function fetchStatus() {
  const response = await fetch(`${BASE_URL}/api/status`);
  assert(response.ok, `GET /api/status returned ${response.status}`);
  return response.json();
}

async function waitForStatusSensor(id, predicate, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    const status = await fetchStatus();
    last = status.sensors[id];
    if (predicate(last)) return last;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(
    `status sensor ${id} never satisfied the predicate, last value ${JSON.stringify(last)}`,
  );
}

async function postWebhook(token, value) {
  return fetch(`${BASE_URL}/api/webhook/${token}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ value }),
  });
}

async function fetchWebhookUrl(name) {
  const response = await fetch(
    `${BASE_URL}/api/webhook-url/${encodeURIComponent(name)}`,
  );
  assert(
    response.ok,
    `GET /api/webhook-url/${name} returned ${response.status}`,
  );
  const { url } = await response.json();
  return url;
}

async function setPanelInput(page, testId, value) {
  await page.evaluate(
    (testId, value) => {
      const input = document.querySelector(`[data-testid="${testId}"]`);
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    },
    testId,
    value,
  );
}

async function addVirtualNode(page) {
  const before = await virtualNodeIds(page);
  await page.evaluate(() => {
    document.querySelector(".gale-toolbar .add-node-menu > button").click();
  });
  await page.waitForSelector('[data-testid="add-node-virtual-max"]', {
    timeout: 5000,
  });
  await page.evaluate(() => {
    document.querySelector('[data-testid="add-node-virtual-max"]').click();
  });
  await page.waitForFunction(
    (n) => document.querySelectorAll('[data-node-id^="virtual:"]').length > n,
    { timeout: 5000 },
    before.length,
  );
  const added = (await virtualNodeIds(page)).filter(
    (id) => !before.includes(id),
  );
  assert(
    added.length === 1,
    `expected exactly one new virtual node, got ${added.join(", ")}`,
  );
  await page.waitForSelector('[data-testid="virtual-sensor-name"]', {
    timeout: 5000,
  });
  return added[0];
}

async function renameSelectedVirtualNode(page, name) {
  await setPanelInput(page, "virtual-sensor-name", name);
  await page.evaluate(() =>
    document.querySelector('[data-testid="virtual-sensor-name"]').blur(),
  );
  await page.waitForSelector(`[data-node-id="virtual:${name}"]`, {
    timeout: 5000,
  });
}

function nodeOutputSelector(nodeId) {
  return `[data-node-id="${nodeId}"] .row.out .val`;
}

async function webhookPanelState(page) {
  return page.evaluate(() => {
    const url = document.querySelector('[data-testid="webhook-url"]');
    const copy = document.querySelector('[data-testid="webhook-copy"]');
    const error = document.querySelector(".panel p.error, p.error");
    return {
      url: url ? url.value : null,
      copy: copy ? copy.textContent.trim() : null,
      error: error ? error.textContent.trim() : null,
    };
  });
}

async function waitForWebhookPanel(page, predicate, description) {
  const deadline = Date.now() + 5000;
  let state;
  while (Date.now() < deadline) {
    state = await webhookPanelState(page);
    if (predicate(state)) return state;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`${description}, panel state ${JSON.stringify(state)}`);
}

async function waitForNodeOutput(page, nodeId, text) {
  await page.waitForFunction(
    (selector, text) => {
      const el = document.querySelector(selector);
      return !!el && el.textContent.trim() === text;
    },
    { timeout: 5000 },
    nodeOutputSelector(nodeId),
    text,
  );
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
  });

  let dialogMessage = null;
  try {
    const page = await browser.newPage();
    await browser
      .defaultBrowserContext()
      .overridePermissions(BASE_URL, [
        "clipboard-read",
        "clipboard-sanitized-write",
      ]);
    await page.setViewport({ width: 1600, height: 1000 });
    page.on("dialog", async (dialog) => {
      dialogMessage = dialog.message();
      await dialog.dismiss();
    });

    await record("dashboard loads", async () => {
      await page.goto(BASE_URL, { waitUntil: "networkidle0" });
      await page.waitForSelector("h2", { timeout: 5000 });
    });

    await record("websocket connects (live indicator)", async () => {
      await page.waitForSelector(".dot.live", { timeout: 5000 });
    });

    await record("the sidebar shows the daemon's version", async () => {
      const response = await fetch(`${BASE_URL}/api/version`);
      assert(response.ok, `GET /api/version returned ${response.status}`);
      const { version } = await response.json();
      await page.waitForFunction(
        (expected) =>
          document.querySelector(".brand .version")?.textContent.trim() ===
          expected,
        { timeout: 5000 },
        `v${version}`,
      );
    });

    await record("dashboard renders sensor value 45.0", async () => {
      await waitForSensorRow(page, SENSOR_LABEL, SENSOR_VALUE_TEXT, 5000);
    });

    await record("sensor history shows the current reading and restores focus on Escape", async () => {
      const sensor = `[data-card-id="${TEMP1}"] button.label`;
      await page.click(sensor);
      await page.waitForSelector("dialog[open]", { timeout: 3000 });
      assert(await page.$eval("dialog dd", (el) => el.textContent === "45.0°C"), "incorrect current temperature");
      await page.keyboard.press("Escape");
      await page.waitForSelector("dialog", { hidden: true, timeout: 3000 });
      assert(await page.$eval(sensor, (el) => el === document.activeElement), "history did not restore focus");
    });

    await record("dashboard search and section filters keep the system overview stable", async () => {
      const overview = await page.$eval(".stats", (el) => el.innerText);
      const search = 'input[aria-label="Search dashboard"]';
      await page.type(search, "cputin");
      deepStrictEqual(
        await page.$$eval("[data-card-id]", (cards) => cards.map((card) => card.dataset.cardId)),
        [TEMP1],
      );
      deepStrictEqual(await page.$eval(".stats", (el) => el.innerText), overview);
      await page.click(".filters button:nth-child(3)");
      await page.waitForSelector(".empty-results", { timeout: 3000 });
      await page.click(".empty-results button");
      await page.waitForSelector(".card.control", { timeout: 3000 });
      assert(await page.$eval(search, (el) => el === document.activeElement && !el.value), "reset did not return focus to the empty search field");
    });

    await record("phone layout can isolate fans and return to all readings", async () => {
      try {
        await page.setViewport({ width: 360, height: 780 });
        const card = `[data-card-id="${TEMP1}"]`;
        await page.waitForSelector(`${card} .spark`, { timeout: 10000 });
        assert(
          await page.$eval(card, (el) => {
            const unit = el.querySelector(".unit").getBoundingClientRect();
            const value = el.querySelector(".value").getBoundingClientRect();
            return unit.bottom <= value.bottom && unit.left >= value.right;
          }),
          "temperature unit wrapped after history appeared",
        );
        await page.click(".filters button:nth-child(3)");
        await page.waitForSelector(".card.control", { timeout: 3000 });
        assert(!(await page.$(".temp-card")), "sensor cards remained in Fans");
        assert(await page.$eval(".dashboard", (el) => el.scrollWidth <= el.clientWidth), "dashboard overflows on mobile");
      } finally {
        await page.setViewport({ width: 1600, height: 1000 });
        await page.click(".filters button:first-child");
      }
    });

    await record(
      "dashboard edit mode hides a sensor card and Show brings it back",
      async () => {
        await page.click('[data-testid="dashboard-edit"]');
        const cardSelector = `[data-card-id="${TEMP1}"]`;
        await page.waitForSelector(
          `${cardSelector} [data-testid="card-hide"]`,
          { timeout: 5000 },
        );
        await page.click(`${cardSelector} [data-testid="card-hide"]`);
        await page.waitForFunction(
          (sel) => document.querySelector(sel).classList.contains("dimmed"),
          { timeout: 5000 },
          cardSelector,
        );
        const config = await fetchConfig();
        assert(
          config.ui.dashboard.hidden.includes(TEMP1),
          "hidden list did not persist",
        );
        await page.click('[data-testid="dashboard-edit"]');
        await page.waitForFunction(
          (sel) => !document.querySelector(sel),
          { timeout: 5000 },
          cardSelector,
        );
        await page.click('[data-testid="dashboard-edit"]');
        await page.waitForSelector(
          `${cardSelector} [data-testid="card-hide"]`,
          { timeout: 5000 },
        );
        await page.click(`${cardSelector} [data-testid="card-hide"]`);
        await page.waitForFunction(
          (sel) => !document.querySelector(sel).classList.contains("dimmed"),
          { timeout: 5000 },
          cardSelector,
        );
        await page.click('[data-testid="dashboard-edit"]');
        await page.waitForSelector(cardSelector, { timeout: 5000 });
      },
    );

    await record(
      "manual override badge appears within 3s of Manual, and the slider then sets the duty",
      async () => {
        const card = await findControlCard(page, CONTROL_LABEL);
        assert(
          !(await card.$('input[type="range"]')),
          "the slider must stay hidden while the fan follows its curve",
        );
        const manualButton = await card.$('[data-testid="fan-manual"]');
        await manualButton.click();
        await card.waitForSelector('input[type="range"]', { timeout: 3000 });
        const rangeInput = await card.$('input[type="range"]');
        await rangeInput.evaluate((el) => {
          el.value = "77";
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
        });
        const controlId = await card.evaluate((el) =>
          el.getAttribute("data-card-id"),
        );
        const deadline = Date.now() + 5000;
        let applied = null;
        while (Date.now() < deadline) {
          const status = await fetchStatus();
          applied = controlId
            ? status.manual[controlId]
            : Object.values(status.manual)[0];
          if (applied === 77) break;
          await new Promise((resolve) => setTimeout(resolve, 200));
        }
        assert(
          applied === 77,
          `slider change did not apply 77 %, manual is ${JSON.stringify(applied)}`,
        );
        await page.waitForFunction(
          (label) => {
            const cards = Array.from(
              document.querySelectorAll(".card.control"),
            );
            const card = cards.find((c) => {
              const el = c.querySelector(".control-head .label");
              return el && el.textContent.trim() === label;
            });
            return !!card && !!card.querySelector(".badge");
          },
          { timeout: 3000 },
          CONTROL_LABEL,
        );
      },
    );

    let pointsBeforeDrag = 0;
    await record("navigate to Graph page", async () => {
      const clicked = await page.evaluate(() => {
        const button = Array.from(document.querySelectorAll("nav button")).find(
          (b) => b.textContent.trim() === "Graph",
        );
        if (!button) return false;
        button.click();
        return true;
      });
      assert(clicked, "Graph nav button not found");
      await page.waitForSelector(".svelte-flow", { timeout: 5000 });
    });

    await record(
      "canvas renders the example device, virtual and curve nodes",
      async () => {
        await page.waitForFunction(
          () =>
            document.querySelector('[data-node-id="sensor:hwmon/it8792"]') &&
            document.querySelector('[data-node-id="control:hwmon/it8792"]') &&
            document.querySelector('[data-node-id="virtual:combined"]') &&
            document.querySelector('[data-node-id="curve:cpu"]'),
          { timeout: 5000 },
        );
      },
    );

    await record(
      "control node shows an override badge for the manually overridden control",
      async () => {
        await page.waitForSelector(
          `[data-node-id="${CONTROL_NODE}"] .row [data-node-override]`,
          { timeout: 5000 },
        );
      },
    );

    await record(
      "clean config shows live rows ungreyed and no node warning badges",
      async () => {
        await page.waitForFunction(
          (nodeId, label) => {
            const rows = Array.from(
              document.querySelectorAll(`[data-node-id="${nodeId}"] .row`),
            );
            const row = rows.find((el) => el.textContent.includes(label));
            return !!row && !row.classList.contains("missing");
          },
          { timeout: 5000 },
          SENSOR_NODE,
          SENSOR_LABEL,
        );
        const badges = await page.$$eval("[data-node-warning]", (els) =>
          els.map((el) => el.getAttribute("title")),
        );
        assert(
          badges.length === 0,
          `unexpected node warning badges on a clean config: ${badges.join(" | ")}`,
        );
      },
    );

    let savedEdgeLabels = 0;
    await record(
      "saved connections show live value labels on load",
      async () => {
        await page.waitForFunction(
          () => document.querySelectorAll(".elabel").length > 0,
          { timeout: 5000 },
        );
        savedEdgeLabels = await countEdgeLabels(page);
      },
    );

    await record(
      "device rows wired past the fold render their edges on load",
      async () => {
        await page.waitForSelector(
          `g.svelte-flow__edge[data-id="${LATE_SENSOR_EDGE_ID}"] path`,
          { timeout: 5000 },
        );
        await page.waitForSelector(
          `g.svelte-flow__edge[data-id="${LATE_CONTROL_EDGE_ID}"] path`,
          { timeout: 5000 },
        );
        assert(
          await page.$(handleSelector(SENSOR_NODE, TEMP5)),
          "wired temp5 handle should be visible without expanding",
        );
        assert(
          await page.$(handleSelector(CONTROL_NODE, PWM5)),
          "wired pwm5 handle should be visible without expanding",
        );
        assert(
          !(await page.$(handleSelector(SENSOR_NODE, TEMP3))),
          "unwired temp3 should still be folded",
        );
        assert(
          !(await page.$(handleSelector(CONTROL_NODE, PWM3))),
          "unwired pwm3 should still be folded",
        );
      },
    );

    await record(
      "expanding the sensor node shows fan1 as an RPM value",
      async () => {
        await page.evaluate((nodeId) => {
          document
            .querySelector(`[data-node-id="${nodeId}"] button.fold`)
            .click();
        }, SENSOR_NODE);
        await page.waitForSelector(handleSelector(SENSOR_NODE, TEMP3), {
          timeout: 5000,
        });
        const fanText = await page.evaluate((nodeId) => {
          const rows = Array.from(
            document.querySelectorAll(`[data-node-id="${nodeId}"] .row`),
          );
          const row = rows.find((el) => el.textContent.includes("fan1"));
          return row ? row.textContent : null;
        }, SENSOR_NODE);
        assert(fanText !== null, "fan1 row not found");
        assert(
          fanText.includes("1200rpm"),
          `fan1 row should read as RPM, got: ${fanText}`,
        );
        assert(
          !fanText.includes("°C"),
          `fan1 row is still formatted as a temperature: ${fanText}`,
        );
      },
    );

    await record(
      "renaming a sensor channel updates the node, the inventory and the config, and clearing restores it",
      async () => {
        await page.evaluate((nodeId) => {
          document
            .querySelector(`[data-node-id="${nodeId}"]`)
            .dispatchEvent(new MouseEvent("click", { bubbles: true }));
        }, SENSOR_NODE);
        const labelSelector = `[data-testid="row-label"][data-handle="${TEMP1}"]`;
        await page.waitForSelector(labelSelector, { timeout: 5000 });
        await page.evaluate((selector) => {
          const input = document.querySelector(selector);
          input.value = "CPU die";
          input.dispatchEvent(new Event("change", { bubbles: true }));
        }, labelSelector);
        await page.waitForFunction(
          (nodeId) =>
            Array.from(
              document.querySelectorAll(`[data-node-id="${nodeId}"] .row`),
            ).some((el) => el.textContent.includes("CPU die")),
          { timeout: 5000 },
          SENSOR_NODE,
        );
        const inventory = await (
          await fetch(`${BASE_URL}/api/inventory`)
        ).json();
        assert(
          inventory.sensors.find((sensor) => sensor.id === TEMP1).label ===
            "CPU die",
          "inventory did not pick up the label",
        );
        const config = await fetchConfig();
        assert(
          config.labels[TEMP1] === "CPU die",
          "config.labels did not store the label",
        );
        await page.evaluate((selector) => {
          const input = document.querySelector(selector);
          input.value = "";
          input.dispatchEvent(new Event("change", { bubbles: true }));
        }, labelSelector);
        await page.waitForFunction(
          (nodeId, label) =>
            Array.from(
              document.querySelectorAll(`[data-node-id="${nodeId}"] .row`),
            ).some((el) => el.textContent.includes(label)),
          { timeout: 5000 },
          SENSOR_NODE,
          SENSOR_LABEL,
        );
        await page.evaluate(() => {
          document
            .querySelector('[data-node-id="curve:cpu"]')
            .dispatchEvent(new MouseEvent("click", { bubbles: true }));
        });
      },
    );

    await record(
      "the eye toggle hides a channel from the canvas and saves with the profile",
      async () => {
        await page.evaluate((nodeId) => {
          document
            .querySelector(`[data-node-id="${nodeId}"]`)
            .dispatchEvent(new MouseEvent("click", { bubbles: true }));
        }, SENSOR_NODE);
        const eye = `[data-testid="row-visibility"][data-handle="${TEMP3}"]`;
        await page.waitForSelector(eye, { timeout: 5000 });
        await page.click(eye);
        await page.waitForFunction(
          (nodeId) => {
            const node = document.querySelector(`[data-node-id="${nodeId}"]`);
            const fold = node.querySelector("button.fold");
            if (fold) fold.click();
            return true;
          },
          { timeout: 5000 },
          SENSOR_NODE,
        );
        await page.waitForFunction(
          (sel) => !document.querySelector(sel),
          { timeout: 5000 },
          handleSelector(SENSOR_NODE, TEMP3),
        );
        await saveGraph(page);
        const config = await fetchConfig();
        assert(
          config.ui.hidden.default.includes(TEMP3),
          "hidden channel id was not saved",
        );
        await page.click(eye);
        await page.waitForSelector(handleSelector(SENSOR_NODE, TEMP3), {
          timeout: 5000,
        });
        await saveGraph(page);
        const after = await fetchConfig();
        assert(
          !(after.ui.hidden.default || []).includes(TEMP3),
          "hidden channel id was not cleared",
        );
        await page.evaluate(() => {
          document
            .querySelector('[data-node-id="curve:cpu"]')
            .dispatchEvent(new MouseEvent("click", { bubbles: true }));
        });
      },
    );

    await record(
      "control limits save from the device panel and clear back out",
      async () => {
        await page.evaluate((nodeId) => {
          document
            .querySelector(`[data-node-id="${nodeId}"]`)
            .dispatchEvent(new MouseEvent("click", { bubbles: true }));
        }, CONTROL_NODE);
        const selector =
          '[data-testid="control-min_duty"][data-handle="hwmon/it8792/pwm1"]';
        await page.waitForSelector(selector, { timeout: 5000 });
        await page.evaluate((sel) => {
          const input = document.querySelector(sel);
          input.value = "20";
          input.dispatchEvent(new Event("change", { bubbles: true }));
        }, selector);
        await page.waitForFunction(
          async () => {
            const config = await (await fetch("/api/config")).json();
            return (
              config.controls &&
              config.controls["hwmon/it8792/pwm1"] &&
              config.controls["hwmon/it8792/pwm1"].min_duty === 20
            );
          },
          { timeout: 5000 },
        );
        await page.evaluate((sel) => {
          const input = document.querySelector(sel);
          input.value = "";
          input.dispatchEvent(new Event("change", { bubbles: true }));
        }, selector);
        await page.waitForFunction(
          async () => {
            const config = await (await fetch("/api/config")).json();
            return !config.controls || !config.controls["hwmon/it8792/pwm1"];
          },
          { timeout: 5000 },
        );
        await page.evaluate(() => {
          document
            .querySelector('[data-node-id="curve:cpu"]')
            .dispatchEvent(new MouseEvent("click", { bubbles: true }));
        });
      },
    );

    await record(
      "virtual node exposes one more input handle than it has connections",
      async () => {
        await page.waitForSelector(handleSelector("virtual:combined", "in-2"), {
          timeout: 5000,
        });
        const handles = await page.$$eval(
          '[data-node-id="virtual:combined"] [data-handleid^="in-"]',
          (els) => els.map((el) => el.getAttribute("data-handleid")),
        );
        deepStrictEqual(handles, ["in-0", "in-1", "in-2"]);
      },
    );

    await record(
      "the right panel can be resized by dragging its edge and remembers the width",
      async () => {
        const before = await page.$eval(
          ".gale-panel",
          (el) => el.getBoundingClientRect().width,
        );
        const handle = await page.$('[data-testid="panel-resize"]');
        const box = await handle.boundingBox();
        const x = box.x + box.width / 2;
        const y = box.y + 100;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x - 120, y, { steps: 6 });
        await page.mouse.up();
        const after = await page.$eval(
          ".gale-panel",
          (el) => el.getBoundingClientRect().width,
        );
        assert(
          after > before + 80,
          `panel did not grow: ${before} -> ${after}`,
        );
        const stored = await page.evaluate(() =>
          localStorage.getItem("gale.graph.panelWidth"),
        );
        assert(
          Number(stored) === Math.round(after),
          `stored width ${stored} does not match ${after}`,
        );
      },
    );

    await record(
      "selecting the curve node opens its point editor in the panel",
      async () => {
        const clicked = await page.evaluate(() => {
          const node = document.querySelector('[data-node-id="curve:cpu"]');
          if (!node) return false;
          node.dispatchEvent(new MouseEvent("click", { bubbles: true }));
          return true;
        });
        assert(clicked, "curve:cpu node not found");
        await page.waitForSelector("svg.graph", { timeout: 5000 });
        pointsBeforeDrag = await countCurvePoints(page);
        assert(
          pointsBeforeDrag >= 2,
          "expected at least 2 curve points to start",
        );
      },
    );

    await record(
      "point drag via mouse events adds no stray point",
      async () => {
        const circle = await page.$("svg.graph circle.curve-point");
        assert(circle, "no curve point circle found");
        const box = await circle.boundingBox();
        assert(box, "curve point has no bounding box");
        const startX = box.x + box.width / 2;
        const startY = box.y + box.height / 2;
        await page.mouse.move(startX, startY);
        await page.mouse.down();
        await page.mouse.move(startX + 30, startY - 15, { steps: 10 });
        await page.mouse.up();
        const pointsAfterDrag = await countCurvePoints(page);
        assert(
          pointsAfterDrag === pointsBeforeDrag,
          `point count changed from ${pointsBeforeDrag} to ${pointsAfterDrag}`,
        );
      },
    );

    await record(
      "unsaved-edits guard: cancel keeps edits and stays on Graph",
      async () => {
        dialogMessage = null;
        const pointsBeforeNav = await countCurvePoints(page);
        const clicked = await page.evaluate(() => {
          const button = Array.from(
            document.querySelectorAll("nav button"),
          ).find((b) => b.textContent.trim() === "Dashboard");
          if (!button) return false;
          button.click();
          return true;
        });
        assert(clicked, "Dashboard nav button not found");
        assert(dialogMessage !== null, "expected a confirm() dialog to fire");
        assert(
          dialogMessage.toLowerCase().includes("unsaved"),
          `unexpected dialog text: ${dialogMessage}`,
        );
        const stillOnGraph = await page.$(".svelte-flow");
        assert(
          stillOnGraph,
          "expected to remain on Graph after cancelling navigation",
        );
        const pointsAfterNav = await countCurvePoints(page);
        assert(
          pointsAfterNav === pointsBeforeNav,
          `edits were lost across the cancelled navigation: ${pointsBeforeNav} -> ${pointsAfterNav}`,
        );
      },
    );

    await record(
      "loading the Quiet preset onto the cpu curve saves its points",
      async () => {
        await page.waitForSelector(
          '[data-testid="curve-preset"] option[value="Quiet"]',
          { timeout: 5000 },
        );
        await setPanelInput(page, "curve-preset", "Quiet");
        await page.waitForFunction(
          () =>
            document.querySelector('[data-testid="curve-preset"]').value ===
            "Quiet",
          { timeout: 5000 },
        );
        await saveGraph(page);
        const config = await fetchConfig();
        deepStrictEqual(config.profiles.default.curves.cpu.points, [
          [30, 20],
          [50, 30],
          [65, 50],
          [75, 80],
          [85, 100],
        ]);
      },
    );

    await record(
      "saving the cpu curve as a preset lists it under user presets and in the TOML",
      async () => {
        await page.evaluate(() => {
          window.prompt = () => "smoke_preset";
        });
        await page.click('[data-testid="preset-save"]');
        await page.waitForFunction(
          () =>
            document.querySelector('[data-testid="curve-preset"]').value ===
            "smoke_preset",
          { timeout: 5000 },
        );
        const presets = await (await fetch(`${BASE_URL}/api/presets`)).json();
        assert(
          presets.user.smoke_preset &&
            presets.user.smoke_preset.type === "point",
          "smoke_preset missing from GET /api/presets",
        );
        const toml = await (await fetch(`${BASE_URL}/api/config.toml`)).text();
        assert(
          toml.includes("[presets.smoke_preset]"),
          "TOML does not contain the saved preset",
        );
        await page.waitForSelector('[data-testid="preset-delete"]', {
          timeout: 5000,
        });
      },
    );

    await record(
      "retyping the cpu curve to linear keeps its wiring and saves the new fields",
      async () => {
        await setPanelInput(page, "node-type", "linear");
        await page.waitForSelector('[data-node-id="curve:cpu"] .chart', {
          timeout: 5000,
        });
        await saveGraph(page);
        const config = await fetchConfig();
        deepStrictEqual(config.profiles.default.curves.cpu, {
          type: "linear",
          sensor: "hwmon/it8792/temp1",
          min_temp: 40,
          max_temp: 80,
          min_duty: 20,
          max_duty: 100,
          hysteresis: null,
          response: null,
        });
        await setPanelInput(page, "node-type", "point");
        await saveGraph(page);
      },
    );

    await record(
      "duplicating the cpu curve adds an unwired copy and pasting with the keyboard adds another",
      async () => {
        await page.click('[data-testid="node-duplicate"]');
        await page.waitForSelector('[data-node-id="curve:cpu_copy"]', {
          timeout: 5000,
        });
        assert(
          !(await page.$('g.svelte-flow__edge[data-id*="curve:cpu_copy"]')),
          "the copy should have no edges",
        );
        await page.evaluate(() => {
          document
            .querySelector('[data-node-id="curve:cpu"]')
            .dispatchEvent(new MouseEvent("click", { bubbles: true }));
          document.activeElement && document.activeElement.blur();
        });
        await page.keyboard.down("Control");
        await page.keyboard.press("c");
        await page.keyboard.press("v");
        await page.keyboard.up("Control");
        await page.waitForSelector('[data-node-id="curve:cpu_copy_2"]', {
          timeout: 5000,
        });
        for (const id of ["curve:cpu_copy_2", "curve:cpu_copy"]) {
          await page.evaluate((nodeId) => {
            document
              .querySelector(`[data-node-id="${nodeId}"]`)
              .dispatchEvent(new MouseEvent("click", { bubbles: true }));
          }, id);
          await page.click(".gale-panel .delete");
          await page.waitForFunction(
            (nodeId) => !document.querySelector(`[data-node-id="${nodeId}"]`),
            { timeout: 5000 },
            id,
          );
        }
      },
    );

    await record(
      "backspace on a device node deletes nothing, keeping its connections",
      async () => {
        await fitView(page);
        const before = await page.$$eval(
          ".svelte-flow__edge",
          (els) => els.length,
        );
        assert(before > 0, "expected at least one edge on the canvas");
        const control = await centerOf(
          page,
          `[data-node-id="${CONTROL_NODE}"] h4`,
        );
        await page.mouse.click(control.x, control.y);
        await page.evaluate(
          () => document.activeElement && document.activeElement.blur(),
        );
        await page.keyboard.press("Backspace");
        await new Promise((resolve) => setTimeout(resolve, 300));
        const after = await page.$$eval(
          ".svelte-flow__edge",
          (els) => els.length,
        );
        assert(
          after === before,
          `backspace on a device node changed the edge count from ${before} to ${after}`,
        );
        assert(
          await page.$(`[data-node-id="${CONTROL_NODE}"]`),
          "the device node should still be on the canvas",
        );
      },
    );

    await record(
      "grouping two selected nodes folds them into one group node",
      async () => {
        await fitView(page);
        const ids = await page.$$eval('[data-node-id^="curve:"]', (els) =>
          els.map((el) => el.getAttribute("data-node-id")).slice(0, 2),
        );
        assert(ids.length === 2, "need two curve nodes to group");
        const first = await centerOf(page, `[data-node-id="${ids[0]}"] h4`);
        const second = await centerOf(page, `[data-node-id="${ids[1]}"] h4`);
        await page.mouse.click(first.x, first.y);
        await page.keyboard.down("Control");
        await page.mouse.click(second.x, second.y);
        await page.keyboard.up("Control");
        await page.waitForFunction(
          () => !document.querySelector('[data-testid="graph-group"]').disabled,
          { timeout: 5000 },
        );
        await page.click('[data-testid="graph-group"]');
        await page.waitForSelector('[data-node-id^="group:"]', {
          timeout: 5000,
        });
        for (const id of ids)
          assert(
            !(await page.$(`[data-node-id="${id}"]`)),
            `${id} should be hidden inside the group`,
          );
      },
    );

    await record(
      "opening the group shows its members, at least one port and a breadcrumb; the breadcrumb returns",
      async () => {
        await page.click('[data-testid="group-enter"]');
        await page.waitForSelector('[data-testid="graph-scope-name"]', {
          timeout: 5000,
        });
        await page.waitForSelector('[data-node-id^="curve:"]', {
          timeout: 5000,
        });
        await page.waitForFunction(
          () =>
            document.querySelectorAll(
              '[data-node-id^="port:out:"] .rows .row:not(.new)',
            ).length >= 1,
          { timeout: 5000 },
        );
        await page.click('[data-testid="graph-scope-root"]');
        await page.waitForSelector('[data-node-id^="group:"]', {
          timeout: 5000,
        });
        assert(
          !(await page.$('[data-testid="graph-scope-name"]')),
          "breadcrumb should be gone at the root",
        );
      },
    );

    await record("the group survives save and reload", async () => {
      await saveGraph(page);
      const cfg = await fetchConfig();
      const stored =
        cfg.ui && cfg.ui.groups && cfg.ui.groups[cfg.active_profile];
      assert(
        stored && Object.keys(stored).length === 1,
        "ui.groups should hold one group",
      );
      await page.reload({ waitUntil: "networkidle0" });
      await page.waitForSelector("h2", { timeout: 5000 });
      const clickedGraph = await page.evaluate(() => {
        const button = Array.from(document.querySelectorAll("nav button")).find(
          (b) => b.textContent.trim() === "Graph",
        );
        if (!button) return false;
        button.click();
        return true;
      });
      assert(clickedGraph, "Graph nav button not found after reload");
      await page.waitForSelector(".svelte-flow", { timeout: 5000 });
      await page.waitForSelector('[data-node-id^="group:"]', {
        timeout: 10000,
      });
    });

    await record(
      "dragging from the Inputs strip connect-to-add row declares a port on a member",
      async () => {
        await selectNode(page, '[data-node-id^="group:"]');
        await page.waitForSelector('[data-testid="group-enter"]', {
          timeout: 5000,
        });
        await page.click('[data-testid="group-enter"]');
        await page.waitForSelector('[data-testid="graph-scope-name"]', {
          timeout: 5000,
        });
        await page.waitForSelector(`[data-node-id^="${INPUTS_STRIP_PREFIX}"]`, {
          timeout: 5000,
        });
        const rowsBefore = await portRowCount(page);
        await page.evaluate(() => {
          document
            .querySelector(".gale-toolbar .add-node-menu > button")
            .click();
        });
        await page.waitForSelector('[data-testid="add-node-curve-point"]', {
          timeout: 5000,
        });
        await page.evaluate(() => {
          document
            .querySelector('[data-testid="add-node-curve-point"]')
            .click();
        });
        await page.waitForSelector(`[data-node-id="${DECLARED_CURVE}"]`, {
          timeout: 5000,
        });
        await fitView(page);
        await dragConnection(
          page,
          `[data-node-id^="${INPUTS_STRIP_PREFIX}"] [data-handleid="new"]`,
          handleSelector(DECLARED_CURVE, "sensor"),
        );
        await page.waitForSelector(
          `g.svelte-flow__edge[data-id="decl:in:${DECLARED_CURVE}|sensor"]`,
          { timeout: 5000 },
        );
        await page.waitForFunction(
          (prefix, before) =>
            document.querySelectorAll(`[data-node-id^="${prefix}"] .rows .row`)
              .length ===
            before + 1,
          { timeout: 5000 },
          INPUTS_STRIP_PREFIX,
          rowsBefore,
        );
      },
    );

    await record(
      "a temperature output dropped on a duty-wired Outputs row is refused",
      async () => {
        const virtualId = await addVirtualNode(page);
        await fitView(page);
        const rowHandle =
          '[data-node-id^="port:out:"] .rows .row:not(.new) [data-handleid]';
        const before = await page.$$eval(".svelte-flow__edge", (els) =>
          els.map((el) => el.getAttribute("data-id")).sort(),
        );
        await dragConnection(page, handleSelector(virtualId, "out"), rowHandle);
        await new Promise((resolve) => setTimeout(resolve, 400));
        const after = await page.$$eval(".svelte-flow__edge", (els) =>
          els.map((el) => el.getAttribute("data-id")).sort(),
        );
        deepStrictEqual(
          after,
          before,
          "a temperature source must not take over a duty boundary edge",
        );
        await page.evaluate((nodeId) => {
          document
            .querySelector(`[data-node-id="${nodeId}"]`)
            .dispatchEvent(new MouseEvent("click", { bubbles: true }));
        }, virtualId);
        await page.click(".gale-panel .delete");
        await page.waitForFunction(
          (nodeId) => !document.querySelector(`[data-node-id="${nodeId}"]`),
          { timeout: 5000 },
          virtualId,
        );
      },
    );

    await record(
      "back at the root the group node shows the declared input as an unwired handle",
      async () => {
        await page.click('[data-testid="graph-scope-root"]');
        await page.waitForSelector('[data-node-id^="group:"]', {
          timeout: 5000,
        });
        await page.waitForSelector(
          `[data-node-id^="group:"] [data-handleid="${DECLARED_CURVE}|sensor"].hollow`,
          { timeout: 5000 },
        );
      },
    );

    await record(
      "wiring a device sensor into the declared group handle adds a flat edge",
      async () => {
        await fitView(page);
        const groupId = await page.$eval('[data-node-id^="group:"]', (el) =>
          el.getAttribute("data-node-id"),
        );
        const before = await page.$$eval(
          ".svelte-flow__edge",
          (els) => els.length,
        );
        await dragConnection(
          page,
          handleSelector(SENSOR_NODE, TEMP2),
          handleSelector(groupId, `${DECLARED_CURVE}|sensor`),
        );
        await page.waitForFunction(
          (count) =>
            document.querySelectorAll(".svelte-flow__edge").length ===
            count + 1,
          { timeout: 5000 },
          before,
        );
        await page.waitForSelector(
          `[data-node-id^="group:"] [data-handleid="${DECLARED_CURVE}|sensor"]:not(.hollow)`,
          { timeout: 5000 },
        );
      },
    );

    await record("the declared input survives save and reload", async () => {
      await saveGraph(page);
      const cfg = await fetchConfig();
      const stored = cfg.ui.groups[cfg.active_profile];
      const group = Object.values(stored)[0];
      assert(
        (group.inputs || []).some(
          (port) => port.node === DECLARED_CURVE && port.handle === "sensor",
        ),
        `declared input missing from config: ${JSON.stringify(group.inputs)}`,
      );
      await page.reload({ waitUntil: "networkidle0" });
      await page.waitForSelector("h2", { timeout: 5000 });
      await page.evaluate(() => {
        Array.from(document.querySelectorAll("nav button"))
          .find((b) => b.textContent.trim() === "Graph")
          .click();
      });
      await page.waitForSelector(".svelte-flow", { timeout: 5000 });
      await page.waitForSelector(
        `[data-node-id^="group:"] [data-handleid="${DECLARED_CURVE}|sensor"]:not(.hollow)`,
        { timeout: 10000 },
      );
    });

    await record(
      "deleting the declared member drops its port and its boundary edge",
      async () => {
        await selectNode(page, '[data-node-id^="group:"]');
        await page.waitForSelector('[data-testid="group-enter"]', {
          timeout: 5000,
        });
        await page.click('[data-testid="group-enter"]');
        await page.waitForSelector(`[data-node-id="${DECLARED_CURVE}"]`, {
          timeout: 5000,
        });
        await page.evaluate((nodeId) => {
          document
            .querySelector(`[data-node-id="${nodeId}"]`)
            .dispatchEvent(new MouseEvent("click", { bubbles: true }));
        }, DECLARED_CURVE);
        await page.click(".gale-panel .delete");
        await page.waitForFunction(
          (nodeId) => !document.querySelector(`[data-node-id="${nodeId}"]`),
          { timeout: 5000 },
          DECLARED_CURVE,
        );
        await page.click('[data-testid="graph-scope-root"]');
        await page.waitForSelector('[data-node-id^="group:"]', {
          timeout: 5000,
        });
        await saveGraph(page);
        const cfg = await fetchConfig();
        const group = Object.values(cfg.ui.groups[cfg.active_profile])[0];
        assert(
          (group.inputs || []).length === 0,
          `port list should be empty, got ${JSON.stringify(group.inputs)}`,
        );
        assert(
          !group.members.includes(DECLARED_CURVE),
          `${DECLARED_CURVE} should be gone from the members`,
        );
        const profile = JSON.stringify(cfg.profiles[cfg.active_profile]);
        assert(
          !profile.includes("curve_1"),
          `the boundary edge into the deleted curve should be gone: ${profile}`,
        );
      },
    );

    await record("ungroup restores the members", async () => {
      await selectNode(page, '[data-node-id^="group:"]');
      await page.waitForSelector('[data-testid="group-ungroup"]', {
        timeout: 5000,
      });
      await page.click('[data-testid="group-ungroup"]');
      await page.waitForFunction(
        () => !document.querySelector('[data-node-id^="group:"]'),
        { timeout: 5000 },
      );
      await saveGraph(page);
    });

    await record(
      "the palette adds a duty offset node under the combine id namespace",
      async () => {
        await page.evaluate(() => {
          document
            .querySelector(".gale-toolbar .add-node-menu > button")
            .click();
        });
        await page.waitForSelector('[data-testid="add-node-combine-offset"]', {
          timeout: 5000,
        });
        await page.evaluate(() => {
          document
            .querySelector('[data-testid="add-node-combine-offset"]')
            .click();
        });
        await page.waitForSelector('[data-node-id="combine:combine_1"]', {
          timeout: 5000,
        });
        const title = await page.$eval(
          '[data-node-id="combine:combine_1"] h4',
          (el) => el.textContent,
        );
        assert(
          title.includes("duty · offset"),
          `unexpected node title: ${title}`,
        );
        await page.click(".gale-panel .delete");
        await page.waitForFunction(
          () => !document.querySelector('[data-node-id="combine:combine_1"]'),
          { timeout: 5000 },
        );
        await page.evaluate(() => {
          document
            .querySelector('[data-node-id="curve:cpu"]')
            .dispatchEvent(new MouseEvent("click", { bubbles: true }));
        });
      },
    );

    await record(
      "a new blank profile can be created from the sidebar, becomes active, and can be deleted once switched away",
      async () => {
        await page.evaluate(() => {
          window.prompt = () => "smoke_profile";
          window.confirm = () => true;
        });
        const step = async (name, fn) => {
          try {
            await fn();
          } catch (error) {
            throw new Error(`${name}: ${error.message}`);
          }
        };
        const openSidebarMenu = async () => {
          await page.click(".sidebar .profile-switcher .current");
          await page.waitForSelector(".sidebar .profile-switcher .menu", {
            timeout: 5000,
          });
        };
        await step("open menu", openSidebarMenu);
        await step("click new", () =>
          page.click('.sidebar [data-testid="profile-new"]'),
        );
        await step("profile becomes active", () =>
          page.waitForFunction(
            async () =>
              (await (await fetch("/api/config")).json()).active_profile ===
              "smoke_profile",
            { timeout: 8000 },
          ),
        );
        await step("graph offers to switch or reloads", () =>
          page.waitForFunction(
            () =>
              !document.querySelector('[data-node-id="curve:cpu"]') ||
              document.querySelector('[data-testid="graph-reload-profile"]'),
            { timeout: 8000 },
          ),
        );
        await step("discard and switch when asked", async () => {
          const button = await page.$('[data-testid="graph-reload-profile"]');
          if (button) await button.click();
          await page.waitForFunction(
            () => !document.querySelector('[data-node-id="curve:cpu"]'),
            { timeout: 8000 },
          );
        });
        await step("open menu again", openSidebarMenu);
        await step("switch back to default", async () => {
          await page.evaluate(() => {
            const option = Array.from(
              document.querySelectorAll(
                '.sidebar .profile-switcher .menu [role="option"]',
              ),
            ).find((el) => el.textContent.trim().startsWith("default"));
            if (!option) throw new Error("default option missing");
            option.click();
          });
          await page.waitForSelector('[data-node-id="curve:cpu"]', {
            timeout: 8000,
          });
        });
        await step("open menu for delete", openSidebarMenu);
        await step("delete smoke_profile", async () => {
          await page.click('.sidebar [data-testid="profile-manage"]');
          await page.click(
            '.sidebar [data-testid="profile-delete-smoke_profile"]',
          );
          await page.waitForFunction(
            async () => {
              const config = await (await fetch("/api/config")).json();
              return (
                !config.profiles.smoke_profile &&
                config.active_profile === "default"
              );
            },
            { timeout: 8000 },
          );
        });
        await page.evaluate(() => {
          if (document.querySelector(".sidebar .profile-switcher .menu"))
            document.body.click();
        });
        await page.evaluate(() => {
          document
            .querySelector('[data-node-id="curve:cpu"]')
            .dispatchEvent(new MouseEvent("click", { bubbles: true }));
        });
      },
    );

    await record(
      "a flat curve shows a slider on the node and in the panel, and the panel toggle hides it",
      async () => {
        await setPanelInput(page, "node-type", "flat");
        await page.waitForSelector(
          '[data-node-id="curve:cpu"] [data-testid="node-flat-slider"] input',
          { timeout: 5000 },
        );
        await page.evaluate(() => {
          const slider = document.querySelector(
            '[data-node-id="curve:cpu"] [data-testid="node-flat-slider"] input',
          );
          slider.value = "63";
          slider.dispatchEvent(new Event("input", { bubbles: true }));
        });
        await page.waitForFunction(
          () =>
            document.querySelector('[data-testid="flat-duty"]').value === "63",
          { timeout: 5000 },
        );
        await setPanelInput(page, "flat-slider", "71");
        await page.waitForFunction(
          () =>
            document.querySelector(
              '[data-node-id="curve:cpu"] [data-testid="node-flat-slider"] input',
            ).value === "71",
          { timeout: 5000 },
        );
        await page.click('[data-testid="node-controls-toggle"]');
        await page.waitForFunction(
          () =>
            !document.querySelector(
              '[data-node-id="curve:cpu"] [data-testid="node-flat-slider"]',
            ),
          { timeout: 5000 },
        );
        await saveGraph(page);
        const config = await fetchConfig();
        assert(
          config.profiles.default.curves.cpu.duty === 71,
          `duty did not save: ${JSON.stringify(config.profiles.default.curves.cpu)}`,
        );
        assert(
          config.ui.compact.default.includes("curve:cpu"),
          "compact flag did not save",
        );
        await page.click('[data-testid="node-controls-toggle"]');
        await setPanelInput(page, "node-type", "point");
        await fitView(page);
        await dragConnection(
          page,
          handleSelector(SENSOR_NODE, TEMP1),
          handleSelector("curve:cpu", "sensor"),
        );
        await page.waitForSelector(
          `g.svelte-flow__edge[data-id="${SENSOR_NODE}:${TEMP1}->curve:cpu:sensor"]`,
          { timeout: 5000 },
        );
        await saveGraph(page);
        await page.evaluate(() => {
          document
            .querySelector('[data-node-id="curve:cpu"]')
            .dispatchEvent(new MouseEvent("click", { bubbles: true }));
        });
      },
    );

    await record(
      "adding a max node wired from two sensors saves the expected TOML",
      async () => {
        const addedId = await addVirtualNode(page);
        await renameSelectedVirtualNode(page, NEW_SENSOR_NAME);
        const newNodeId = `virtual:${NEW_SENSOR_NAME}`;
        assert(
          !(await page.$(`[data-node-id="${addedId}"]`)),
          `renamed node still present under its old id ${addedId}`,
        );

        await page.waitForSelector(handleSelector(newNodeId, "in-0"), {
          timeout: 5000,
        });
        await page.waitForSelector(
          `[data-node-id="${newNodeId}"] [data-node-warning]`,
          { timeout: 5000 },
        );
        await fitView(page);
        assert(
          !(await page.$(handleSelector(newNodeId, "in-1"))),
          "in-1 should not exist before the first connection",
        );
        await dragConnection(
          page,
          handleSelector(SENSOR_NODE, TEMP1),
          handleSelector(newNodeId, "in-0"),
        );
        await page.waitForSelector(handleSelector(newNodeId, "in-1"), {
          timeout: 5000,
        });
        await dragConnection(
          page,
          handleSelector(SENSOR_NODE, TEMP2),
          handleSelector(newNodeId, "in-1"),
        );
        await page.waitForSelector(handleSelector(newNodeId, "in-2"), {
          timeout: 5000,
        });

        const labelsBeforeSave = await countEdgeLabels(page);
        assert(
          labelsBeforeSave === savedEdgeLabels,
          `unsaved connections should show no value label: ${savedEdgeLabels} -> ${labelsBeforeSave}`,
        );

        await saveGraph(page);
        await page.waitForFunction(
          (before) => document.querySelectorAll(".elabel").length > before,
          { timeout: 5000 },
          savedEdgeLabels,
        );
        const config = await fetchConfig();
        deepStrictEqual(config.profiles.default.sensors[NEW_SENSOR_NAME], {
          type: "max",
          inputs: [TEMP1, TEMP2],
        });
      },
    );

    await record(
      "wiring the new virtual node clears its warning badge",
      async () => {
        await page.waitForFunction(
          (nodeId) =>
            !document.querySelector(
              `[data-node-id="${nodeId}"] [data-node-warning]`,
            ),
          { timeout: 5000 },
          `virtual:${NEW_SENSOR_NAME}`,
        );
      },
    );

    await record(
      "deleting the control edge removes the assignment",
      async () => {
        const edgeSelector = `g.svelte-flow__edge[data-id="${CONTROL_EDGE_ID}"]`;
        await page.waitForSelector(edgeSelector, { timeout: 5000 });
        await page.evaluate((selector) => {
          if (document.activeElement) document.activeElement.blur();
          document
            .querySelector(selector)
            .dispatchEvent(new MouseEvent("click", { bubbles: true }));
        }, edgeSelector);
        await page.waitForSelector(`${edgeSelector}.selected`, {
          timeout: 5000,
        });
        await page.keyboard.press("Backspace");
        await page.waitForFunction(
          (selector) => !document.querySelector(selector),
          { timeout: 5000 },
          edgeSelector,
        );

        await saveGraph(page);
        const config = await fetchConfig();
        deepStrictEqual(config.profiles.default.assignments, {
          [PWM5]: "late",
        });
      },
    );

    let webhookToken = "";
    await record(
      "adding a webhook node saves with a daemon-generated token and no inputs",
      async () => {
        await addVirtualNode(page);
        await renameSelectedVirtualNode(page, WEBHOOK_SENSOR_NAME);
        await setPanelInput(page, "node-type", "webhook");
        await page.waitForFunction(
          (nodeId) =>
            document.querySelectorAll(
              `[data-node-id="${nodeId}"] [data-handleid^="in"]`,
            ).length === 0 &&
            !document.querySelector(
              `[data-node-id="${nodeId}"] [data-node-warning]`,
            ),
          { timeout: 5000 },
          WEBHOOK_NODE,
        );
        await page.waitForSelector('[data-testid="webhook-expires"]', {
          timeout: 5000,
        });
        await waitForNodeOutput(page, WEBHOOK_NODE, NO_VALUE_TEXT);

        await saveGraph(page);
        const config = await fetchConfig();
        const sensor = config.profiles.default.sensors[WEBHOOK_SENSOR_NAME];
        assert(
          sensor && sensor.type === "webhook",
          `expected a webhook sensor, got ${JSON.stringify(sensor)}`,
        );
        assert(
          sensor.token === "",
          `GET /api/config should redact the webhook token, got ${JSON.stringify(sensor.token)}`,
        );
        assert(
          !("timeout_s" in sensor),
          `timeout_s should be absent, got ${JSON.stringify(sensor)}`,
        );
        assert(
          !("inputs" in sensor) && !("input" in sensor),
          `webhook sensor should carry no inputs: ${JSON.stringify(sensor)}`,
        );

        const url = await fetchWebhookUrl(WEBHOOK_SENSOR_NAME);
        const match = /\/api\/webhook\/([0-9a-f]{64})$/.exec(url);
        assert(match, `webhook URL is not shaped as expected: ${url}`);
        webhookToken = match[1];
      },
    );

    await record(
      "the panel shows the saved webhook URL and the copy button puts it on the clipboard",
      async () => {
        const expected = `${BASE_URL}/api/webhook/${webhookToken}`;
        const masked = await waitForWebhookPanel(
          page,
          (state) => state.url && state.url.length > 0,
          "panel never showed a URL",
        );
        assert(
          !masked.url.includes(expected.slice(-64)),
          "the token must be masked until revealed",
        );
        await page.click('[data-testid="webhook-reveal"]');
        await waitForWebhookPanel(
          page,
          (state) => state.url === expected,
          `panel never revealed ${expected}`,
        );
        await page.evaluate(() =>
          document.querySelector('[data-testid="webhook-copy"]').click(),
        );
        await waitForWebhookPanel(
          page,
          (state) => state.copy === "Copied",
          "copy button never read Copied",
        );
        const clipboard = await page.evaluate(() =>
          navigator.clipboard.readText(),
        );
        assert(
          clipboard === expected,
          `clipboard holds ${clipboard}, expected ${expected}`,
        );

        await saveGraph(page);
        const config = await fetchConfig();
        assert(
          config.profiles.default.sensors[WEBHOOK_SENSOR_NAME].token === "",
          "GET /api/config should redact the webhook token",
        );

        const response = await postWebhook(webhookToken, WEBHOOK_VALUE);
        assert(
          response.status === 204,
          `posting to the original token after a second save should still work (no rotation), got ${response.status}`,
        );
      },
    );

    await record(
      "reloading the page after a save still shows the working webhook URL",
      async () => {
        const expected = `${BASE_URL}/api/webhook/${webhookToken}`;
        await page.reload({ waitUntil: "networkidle0" });
        await page.waitForSelector("h2", { timeout: 5000 });

        const clicked = await page.evaluate(() => {
          const button = Array.from(
            document.querySelectorAll("nav button"),
          ).find((b) => b.textContent.trim() === "Graph");
          if (!button) return false;
          button.click();
          return true;
        });
        assert(clicked, "Graph nav button not found");
        await page.waitForSelector(".svelte-flow", { timeout: 5000 });

        await page.waitForSelector(`[data-node-id="${WEBHOOK_NODE}"]`, {
          timeout: 5000,
        });
        const nodeClicked = await page.evaluate((nodeId) => {
          const node = document.querySelector(`[data-node-id="${nodeId}"]`);
          if (!node) return false;
          node.dispatchEvent(new MouseEvent("click", { bubbles: true }));
          return true;
        }, WEBHOOK_NODE);
        assert(nodeClicked, `${WEBHOOK_NODE} not found after reload`);

        await waitForWebhookPanel(
          page,
          (state) =>
            state.url && state.url.startsWith(`${BASE_URL}/api/webhook/`),
          "panel never showed a masked URL after reload",
        );
        await page.click('[data-testid="webhook-reveal"]');
        await waitForWebhookPanel(
          page,
          (state) => state.url === expected,
          `panel never revealed ${expected} after reload`,
        );
      },
    );

    await record(
      "POSTing a value to the webhook URL shows on the node and in status",
      async () => {
        const response = await postWebhook(webhookToken, WEBHOOK_VALUE);
        assert(
          response.status === 204,
          `expected 204 from the webhook, got ${response.status}`,
        );
        await waitForStatusSensor(
          WEBHOOK_STATUS_ID,
          (v) => v === WEBHOOK_VALUE,
          5000,
        );
        await waitForNodeOutput(page, WEBHOOK_NODE, WEBHOOK_VALUE_TEXT);
        const wrongToken = await postWebhook(UNKNOWN_TOKEN, 1);
        assert(
          wrongToken.status === 404,
          `unknown token should be 404, got ${wrongToken.status}`,
        );
      },
    );

    await record(
      "a webhook value expires after timeout_s and the node reads n/a again",
      async () => {
        await page.evaluate(() =>
          document.querySelector('[data-testid="webhook-expires"]').click(),
        );
        await page.waitForSelector('[data-testid="webhook-timeout"]', {
          timeout: 5000,
        });
        await setPanelInput(page, "webhook-timeout", String(WEBHOOK_TIMEOUT_S));
        await saveGraph(page);
        const config = await fetchConfig();
        assert(
          config.profiles.default.sensors[WEBHOOK_SENSOR_NAME].timeout_s ===
            WEBHOOK_TIMEOUT_S,
          `timeout_s did not save: ${JSON.stringify(config.profiles.default.sensors[WEBHOOK_SENSOR_NAME])}`,
        );

        const response = await postWebhook(webhookToken, WEBHOOK_VALUE);
        assert(
          response.status === 204,
          `expected 204 from the webhook, got ${response.status}`,
        );
        await waitForStatusSensor(
          WEBHOOK_STATUS_ID,
          (v) => v === WEBHOOK_VALUE,
          5000,
        );
        await waitForStatusSensor(WEBHOOK_STATUS_ID, (v) => v === null, 5000);
        await waitForNodeOutput(page, WEBHOOK_NODE, NO_VALUE_TEXT);
      },
    );

    await record("Save round-trips 204", async () => {
      await saveGraph(page);
    });

    await record(
      "a clock curve grows its axis to fit a 15000 MHz point",
      async () => {
        const original = await fetchConfig();
        const config = structuredClone(original);
        const status = await fetchStatus();
        assert(
          status.sensors[CLOCK_SENSOR] !== undefined,
          `${CLOCK_SENSOR} is missing from the inventory`,
        );
        try {
          config.profiles[config.active_profile].curves[CLOCK_CURVE] = {
            type: "point",
            sensor: CLOCK_SENSOR,
            points: [
              [1000, 20],
              [15000, 100],
            ],
          };
          const stored = await fetch(`${BASE_URL}/api/config`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(config),
          });
          assert(
            stored.status === 204,
            `expected 204 storing the clock curve, got ${stored.status}`,
          );
          await page.reload({ waitUntil: "networkidle0" });
          await page.waitForSelector("h2", { timeout: 5000 });
          const clickedGraph = await page.evaluate(() => {
            const button = Array.from(
              document.querySelectorAll("nav button"),
            ).find((b) => b.textContent.trim() === "Graph");
            if (!button) return false;
            button.click();
            return true;
          });
          assert(clickedGraph, "Graph nav button not found");
          await page.waitForSelector(`[data-node-id="${CLOCK_CURVE_NODE}"]`, {
            timeout: 10000,
          });
          await page.evaluate((nodeId) => {
            document
              .querySelector(`[data-node-id="${nodeId}"]`)
              .dispatchEvent(new MouseEvent("click", { bubbles: true }));
          }, CLOCK_CURVE_NODE);
          await page.waitForSelector("svg.graph circle.curve-point", {
            timeout: 5000,
          });
          await page.waitForFunction(
            (label) =>
              Array.from(
                document.querySelectorAll("svg.graph text.axis-label"),
              ).some((el) => el.textContent.trim() === label),
            { timeout: 5000 },
            CLOCK_AXIS_LABEL,
          );
          const xs = await page.$$eval(
            "svg.graph circle.curve-point",
            (circles) =>
              circles.map((circle) => Number(circle.getAttribute("cx"))),
          );
          assert(
            xs.length === 2,
            `expected the two clock curve points, got ${xs.length}`,
          );
          const expected = [1000, 15000].map(
            (mhz) =>
              PLOT_LEFT + ((PLOT_RIGHT - PLOT_LEFT) * mhz) / CLOCK_AXIS_MAX,
          );
          xs.sort((a, b) => a - b).forEach((x, i) => {
            assert(
              Math.abs(x - expected[i]) < 2,
              `clock point ${i} at ${x}px, expected ${expected[i]}px on a ${CLOCK_AXIS_MAX} MHz axis`,
            );
          });
        } finally {
          const restored = await fetch(`${BASE_URL}/api/config`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(original),
          });
          assert(
            restored.status === 204,
            `expected 204 restoring the config, got ${restored.status}`,
          );
        }
      },
    );
  } finally {
    await browser.close();
  }
}

main()
  .catch((error) => {
    results.push({ name: "fatal", ok: false, error });
    console.error(`FATAL ${error.stack || error.message}`);
  })
  .finally(() => {
    const failures = results.filter((r) => !r.ok);
    console.log(
      `${results.length - failures.length}/${results.length} checks passed`,
    );
    process.exit(failures.length > 0 ? 1 : 0);
  });
