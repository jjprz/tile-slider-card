// src/tile-slider-card.ts
var VERSION = "1.0.1";
console.info(
  `%c TILE-SLIDER-CARD %c ${VERSION} `,
  "color: pink; background: purple; font-weight: 700;",
  "color: purple; background: pink; font-weight: 700;"
);
var HOLD_DELAY = 500;
var DOUBLE_TAP_DELAY = 250;
var DRAG_THRESHOLD = 6;
var PENDING_TIMEOUT = 5e3;
var KEYBOARD_COMMIT_DELAY = 600;
var OPTIONAL_ACTION_KEYS = ["hold_action", "icon_hold_action", "double_tap_action", "icon_double_tap_action"];
var DOMAINS_TOGGLE = /* @__PURE__ */ new Set(["fan", "input_boolean", "light", "switch", "group", "automation", "humidifier", "valve"]);
var TIMESTAMP_STATE_DOMAINS = /* @__PURE__ */ new Set([
  "ai_task",
  "button",
  "conversation",
  "event",
  "image",
  "infrared",
  "input_button",
  "notify",
  "radio_frequency",
  "scene",
  "stt",
  "tag",
  "tts",
  "wake_word",
  "datetime"
]);
var TIMESTAMP_CONTENTS = ["last_updated", "last_changed", "last_triggered"];
var UNAVAILABLE_STATES = ["unavailable", "unknown"];
var domainOf = (entityId) => (entityId || "").split(".")[0];
function defaultIconAction(entityId) {
  if (!entityId) return "more-info";
  const domain = domainOf(entityId);
  return DOMAINS_TOGGLE.has(domain) || ["button", "input_button", "scene"].includes(domain) ? "toggle" : "none";
}
var EDITOR = "ui.panel.lovelace.editor.card";
var HA_KEYS = {
  entity: `${EDITOR}.generic.entity`,
  name: `${EDITOR}.generic.name`,
  icon: `${EDITOR}.generic.icon`,
  color: `${EDITOR}.tile.color`,
  color_helper: `${EDITOR}.tile.color_helper`,
  show_entity_picture: `${EDITOR}.tile.show_entity_picture`,
  hide_state: `${EDITOR}.tile.hide_state`,
  state_content: `${EDITOR}.tile.state_content`,
  time_format: `${EDITOR}.generic.time_format`,
  content_layout: `${EDITOR}.tile.content_layout`,
  horizontal: `${EDITOR}.tile.content_layout_options.horizontal`,
  vertical: `${EDITOR}.tile.content_layout_options.vertical`,
  tap_action: `${EDITOR}.generic.tap_action`,
  hold_action: `${EDITOR}.generic.hold_action`,
  double_tap_action: `${EDITOR}.generic.double_tap_action`,
  icon_tap_action: `${EDITOR}.tile.icon_tap_action`,
  icon_hold_action: `${EDITOR}.tile.icon_hold_action`,
  icon_double_tap_action: `${EDITOR}.tile.icon_double_tap_action`,
  content: `${EDITOR}.generic.content`,
  interactions: `${EDITOR}.generic.interactions`,
  state: `${EDITOR}.generic.state`,
  min: `${EDITOR}.generic.minimum`,
  max: `${EDITOR}.generic.maximum`
};
var STRINGS = {
  en: {
    slider: "Slider",
    controllable: "Allow sliding",
    controllable_helper: "Change the value by dragging across the card. Sensors are always read-only.",
    value_source: "Slider value",
    attribute_source: "Attribute",
    attribute: "Slider attribute",
    step: "Step",
    service: "Custom action",
    service_helper: "Optional, as domain.action. It receives the value instead of the default action.",
    service_data: "Action data",
    service_data_helper: "Optional. You can use {{ value }} and {{ entity_id }}.",
    hide_state_when_off: "Hide state when off",
    hide_slider_when_off: "No slider color when off",
    entity_required: "Select an entity",
    icon_action: "icon"
  },
  es: {
    slider: "Deslizador",
    controllable: "Permitir deslizar",
    controllable_helper: "Cambia el valor arrastrando sobre la tarjeta. Los sensores son siempre de solo lectura.",
    value_source: "Valor del deslizador",
    attribute_source: "Atributo",
    attribute: "Atributo del deslizador",
    step: "Paso",
    service: "Acci\xF3n personalizada",
    service_helper: "Opcional, como dominio.acci\xF3n. Recibe el valor en lugar de la acci\xF3n predeterminada.",
    service_data: "Datos de la acci\xF3n",
    service_data_helper: "Opcional. Puedes usar {{ value }} y {{ entity_id }}.",
    hide_state_when_off: "Ocultar estado si est\xE1 apagado",
    hide_slider_when_off: "Sin color en el deslizador si est\xE1 apagado",
    entity_required: "Selecciona una entidad",
    icon_action: "icono"
  },
  ca: {
    slider: "Control lliscant",
    controllable: "Permet lliscar",
    controllable_helper: "Canvia el valor arrossegant sobre la targeta. Els sensors s\xF3n sempre de nom\xE9s lectura.",
    value_source: "Valor del control lliscant",
    attribute_source: "Atribut",
    attribute: "Atribut del control lliscant",
    step: "Pas",
    service: "Acci\xF3 personalitzada",
    service_helper: "Opcional, com a domini.acci\xF3. Rep el valor en lloc de l'acci\xF3 predeterminada.",
    service_data: "Dades de l'acci\xF3",
    service_data_helper: "Opcional. Pots fer servir {{ value }} i {{ entity_id }}.",
    hide_state_when_off: "Amaga l'estat si est\xE0 apagat",
    hide_slider_when_off: "Sense color al control si est\xE0 apagat",
    entity_required: "Selecciona una entitat",
    icon_action: "icona"
  },
  fr: {
    slider: "Curseur",
    controllable: "Autoriser le glissement",
    controllable_helper: "Modifiez la valeur en glissant sur la carte. Les capteurs sont toujours en lecture seule.",
    value_source: "Valeur du curseur",
    attribute_source: "Attribut",
    attribute: "Attribut du curseur",
    step: "Pas",
    service: "Action personnalis\xE9e",
    service_helper: "Facultatif, sous la forme domaine.action. Elle re\xE7oit la valeur \xE0 la place de l'action par d\xE9faut.",
    service_data: "Donn\xE9es de l'action",
    service_data_helper: "Facultatif. Vous pouvez utiliser {{ value }} et {{ entity_id }}.",
    hide_state_when_off: "Masquer l'\xE9tat si \xE9teint",
    hide_slider_when_off: "Curseur sans couleur si \xE9teint",
    entity_required: "S\xE9lectionnez une entit\xE9",
    icon_action: "ic\xF4ne"
  },
  de: {
    slider: "Schieberegler",
    controllable: "Schieben erlauben",
    controllable_helper: "Wert durch Ziehen \xFCber die Karte \xE4ndern. Sensoren sind immer schreibgesch\xFCtzt.",
    value_source: "Wert des Schiebereglers",
    attribute_source: "Attribut",
    attribute: "Attribut des Schiebereglers",
    step: "Schrittweite",
    service: "Eigene Aktion",
    service_helper: "Optional, als domain.aktion. Sie erh\xE4lt den Wert anstelle der Standardaktion.",
    service_data: "Aktionsdaten",
    service_data_helper: "Optional. Du kannst {{ value }} und {{ entity_id }} verwenden.",
    hide_state_when_off: "Status ausblenden, wenn aus",
    hide_slider_when_off: "Schieberegler ohne Farbe, wenn aus",
    entity_required: "W\xE4hle eine Entit\xE4t",
    icon_action: "Symbol"
  },
  it: {
    slider: "Cursore",
    controllable: "Consenti scorrimento",
    controllable_helper: "Cambia il valore trascinando sulla scheda. I sensori sono sempre di sola lettura.",
    value_source: "Valore del cursore",
    attribute_source: "Attributo",
    attribute: "Attributo del cursore",
    step: "Passo",
    service: "Azione personalizzata",
    service_helper: "Facoltativo, come dominio.azione. Riceve il valore al posto dell'azione predefinita.",
    service_data: "Dati dell'azione",
    service_data_helper: "Facoltativo. Puoi usare {{ value }} e {{ entity_id }}.",
    hide_state_when_off: "Nascondi stato se spento",
    hide_slider_when_off: "Cursore senza colore se spento",
    entity_required: "Seleziona un'entit\xE0",
    icon_action: "icona"
  },
  pt: {
    slider: "Controlo deslizante",
    controllable: "Permitir deslizar",
    controllable_helper: "Altere o valor arrastando sobre o cart\xE3o. Os sensores s\xE3o sempre s\xF3 de leitura.",
    value_source: "Valor do controlo deslizante",
    attribute_source: "Atributo",
    attribute: "Atributo do controlo deslizante",
    step: "Passo",
    service: "A\xE7\xE3o personalizada",
    service_helper: "Opcional, como dom\xEDnio.a\xE7\xE3o. Recebe o valor em vez da a\xE7\xE3o predefinida.",
    service_data: "Dados da a\xE7\xE3o",
    service_data_helper: "Opcional. Pode usar {{ value }} e {{ entity_id }}.",
    hide_state_when_off: "Ocultar estado se desligado",
    hide_slider_when_off: "Controlo sem cor se desligado",
    entity_required: "Selecione uma entidade",
    icon_action: "\xEDcone"
  },
  nl: {
    slider: "Schuifregelaar",
    controllable: "Schuiven toestaan",
    controllable_helper: "Wijzig de waarde door over de kaart te slepen. Sensoren zijn altijd alleen-lezen.",
    value_source: "Waarde van de schuifregelaar",
    attribute_source: "Attribuut",
    attribute: "Attribuut van de schuifregelaar",
    step: "Stap",
    service: "Aangepaste actie",
    service_helper: "Optioneel, als domein.actie. Krijgt de waarde in plaats van de standaardactie.",
    service_data: "Actiegegevens",
    service_data_helper: "Optioneel. Je kunt {{ value }} en {{ entity_id }} gebruiken.",
    hide_state_when_off: "Status verbergen als uit",
    hide_slider_when_off: "Schuifregelaar zonder kleur als uit",
    entity_required: "Selecteer een entiteit",
    icon_action: "pictogram"
  }
};
function languageOf(hass) {
  return String(hass?.locale?.language || hass?.language || (typeof navigator !== "undefined" ? navigator.language : "en") || "en");
}
function ownString(hass, key) {
  const full = languageOf(hass).toLowerCase();
  const base = full.split("-")[0];
  return STRINGS[full]?.[key] ?? STRINGS[base]?.[key] ?? STRINGS.en[key];
}
function t(hass, key) {
  const haKey = HA_KEYS[key];
  if (haKey && hass?.localize) {
    const text = hass.localize(haKey);
    if (text && text !== haKey) return text;
  }
  return ownString(hass, key) ?? key;
}
var num = (value, fallback) => {
  if (value === null || value === void 0 || value === "" || typeof value === "boolean" || Array.isArray(value)) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};
function isMeasurementSensor(entity) {
  if (domainOf(entity.entity_id) !== "sensor" || num(entity.state) === void 0) return false;
  const attrs = entity.attributes || {};
  return Boolean(attrs.unit_of_measurement || attrs.state_class === "measurement");
}
function defaultSliderAttribute(entity) {
  if (!entity) return void 0;
  switch (domainOf(entity.entity_id)) {
    case "light":
      return "brightness";
    case "cover":
    case "valve":
      return "current_position";
    case "climate":
    case "water_heater":
      return "temperature";
    case "fan":
      return "percentage";
    case "humidifier":
      return "humidity";
    case "media_player":
      return "volume_level";
    case "input_number":
    case "number":
      return "state";
    case "sensor":
      return isMeasurementSensor(entity) ? "state" : void 0;
    default:
      return void 0;
  }
}
function sliderValueSourceFromConfig(config, entity) {
  const slider = config?.slider;
  if (slider?.value_source) return slider.value_source;
  if (slider?.attribute === "state") return "state";
  if (!slider?.attribute && defaultSliderAttribute(entity) === "state") return "state";
  return "attribute";
}
function sliderAttribute(config, entity) {
  const cfg = config?.slider || {};
  if (cfg.enabled === false) return void 0;
  if (cfg.value_source === "state") return "state";
  const fallback = defaultSliderAttribute(entity);
  if (cfg.value_source === "attribute") {
    if (cfg.attribute && cfg.attribute !== "state") return cfg.attribute;
    return fallback === "state" ? void 0 : fallback;
  }
  return cfg.attribute || fallback;
}
function defaultSensorMax(value) {
  const abs = Math.abs(value);
  if (abs <= 1) return 1;
  if (abs <= 100) return 100;
  const magnitude = 10 ** Math.floor(Math.log10(abs));
  return Math.ceil(abs / magnitude) * magnitude;
}
function defaultRange(entity, attribute, value) {
  const attrs = entity?.attributes || {};
  const domain = domainOf(entity?.entity_id);
  if (!entity || !attribute) return { min: 0, max: 100, step: 1 };
  if (attribute === "state") {
    if (domain === "input_number" || domain === "number") {
      return { min: num(attrs.min, 0), max: num(attrs.max, 100), step: num(attrs.step, 1) };
    }
    return { min: 0, max: defaultSensorMax(value ?? num(entity.state, 0)), step: 1 };
  }
  switch (attribute) {
    case "brightness":
      return { min: 0, max: 255, step: 1 };
    case "color_temp_kelvin":
      return { min: num(attrs.min_color_temp_kelvin, 2e3), max: num(attrs.max_color_temp_kelvin, 6500), step: 50 };
    case "percentage":
      return { min: 0, max: 100, step: num(attrs.percentage_step, 1) };
    case "volume_level":
      return { min: 0, max: 1, step: 0.01 };
    case "humidity":
      return { min: num(attrs.min_humidity, 0), max: num(attrs.max_humidity, 100), step: 1 };
    case "temperature":
    case "target_temp_low":
    case "target_temp_high":
    case "current_temperature": {
      const fahrenheit = String(attrs.unit_of_measurement || "").includes("F");
      return {
        min: num(attrs.min_temp, fahrenheit ? 45 : 7),
        max: num(attrs.max_temp, fahrenheit ? 95 : 35),
        step: num(attrs.target_temp_step, fahrenheit ? 1 : 0.5)
      };
    }
    default:
      return { min: 0, max: 100, step: 1 };
  }
}
var VALUE_SERVICES = {
  brightness: (d, v) => d === "light" ? ["light", "turn_on", { brightness: Math.round(v) }] : void 0,
  color_temp_kelvin: (d, v) => d === "light" ? ["light", "turn_on", { color_temp_kelvin: Math.round(v) }] : void 0,
  current_position: (d, v) => d === "cover" ? ["cover", "set_cover_position", { position: Math.round(v) }] : d === "valve" ? ["valve", "set_valve_position", { position: Math.round(v) }] : void 0,
  current_tilt_position: (d, v) => d === "cover" ? ["cover", "set_cover_tilt_position", { tilt_position: Math.round(v) }] : void 0,
  temperature: (d, v) => d === "climate" || d === "water_heater" ? [d, "set_temperature", { temperature: v }] : void 0,
  humidity: (d, v) => d === "humidifier" || d === "climate" ? [d, "set_humidity", { humidity: Math.round(v) }] : void 0,
  percentage: (d, v) => d === "fan" ? ["fan", "set_percentage", { percentage: Math.round(v) }] : void 0,
  volume_level: (d, v) => d === "media_player" ? ["media_player", "volume_set", { volume_level: v }] : void 0,
  state: (d, v) => d === "input_number" || d === "number" ? [d, "set_value", { value: v }] : void 0
};
var EMPTY_WHEN_OFF = /* @__PURE__ */ new Set(["brightness", "percentage", "color_temp_kelvin", "volume_level"]);
function readSliderInfo(config, entity) {
  const attribute = sliderAttribute(config, entity);
  if (!attribute) return null;
  const range = defaultRange(entity, attribute, num(attribute === "state" ? entity.state : entity.attributes?.[attribute]));
  const cfg = config?.slider || {};
  const min = num(cfg.min, range.min);
  const max = num(cfg.max, range.max);
  const step = num(cfg.step, 0) > 0 ? num(cfg.step) : range.step > 0 ? range.step : 1;
  if (!(max > min)) return null;
  let value = attribute === "state" ? num(entity.state) : num(entity.attributes?.[attribute]);
  if (value === void 0) {
    if (EMPTY_WHEN_OFF.has(attribute) && ["off", "idle", "standby"].includes(entity.state)) value = min;
    else return null;
  }
  return { attribute, value, min, max, step };
}
function stepPrecision(step) {
  const text = String(step);
  if (text.includes("e-")) return Number(text.split("e-")[1]);
  return text.includes(".") ? text.split(".")[1].length : 0;
}
function snap(value, slider) {
  const clamped = Math.min(slider.max, Math.max(slider.min, value));
  const snapped = slider.min + Math.round((clamped - slider.min) / slider.step) * slider.step;
  return Number(Math.min(slider.max, snapped).toFixed(stepPrecision(slider.step)));
}
function templateData(data, value, entity) {
  if (typeof data === "string") {
    if (/^\s*\{\{\s*value\s*\}\}\s*$/.test(data)) return value;
    return data.replace(/\{\{\s*value\s*\}\}/g, String(value)).replace(/\{\{\s*entity_id\s*\}\}/g, entity.entity_id);
  }
  if (Array.isArray(data)) return data.map((item) => templateData(item, value, entity));
  if (data && typeof data === "object") {
    return Object.fromEntries(Object.entries(data).map(([k, v]) => [k, templateData(v, value, entity)]));
  }
  return data;
}
function stateContentHasTimestamp(entity, content) {
  const items = content === void 0 || content === null ? [] : Array.isArray(content) ? content : [content];
  if (items.some((item) => TIMESTAMP_CONTENTS.includes(item))) return true;
  if (!entity) return false;
  if (!items.length || items.includes("state")) {
    if (TIMESTAMP_STATE_DOMAINS.has(domainOf(entity.entity_id))) return true;
    if (domainOf(entity.entity_id) === "sensor" && ["timestamp", "uptime"].includes(entity.attributes?.device_class)) return true;
  }
  return false;
}
var THEME_COLORS = /* @__PURE__ */ new Set([
  "primary",
  "accent",
  "red",
  "pink",
  "purple",
  "deep-purple",
  "indigo",
  "blue",
  "light-blue",
  "cyan",
  "teal",
  "green",
  "light-green",
  "lime",
  "yellow",
  "amber",
  "orange",
  "deep-orange",
  "brown",
  "light-grey",
  "grey",
  "dark-grey",
  "blue-grey",
  "black",
  "white",
  "primary-text",
  "secondary-text",
  "disabled"
]);
var STATE_COLORED_DOMAIN = /* @__PURE__ */ new Set([
  "alarm_control_panel",
  "alert",
  "automation",
  "binary_sensor",
  "calendar",
  "camera",
  "climate",
  "cover",
  "device_tracker",
  "fan",
  "group",
  "humidifier",
  "input_boolean",
  "lawn_mower",
  "light",
  "lock",
  "media_player",
  "person",
  "plant",
  "remote",
  "schedule",
  "script",
  "siren",
  "sun",
  "switch",
  "timer",
  "timer_list",
  "update",
  "vacuum",
  "valve",
  "water_heater",
  "weather"
]);
var cssVariable = (props) => props.reduceRight((acc, v) => acc ? `var(${v}, ${acc})` : `var(${v})`, void 0);
function stateColorCss(entity, active) {
  const state = entity.state;
  if (state === "unavailable") return "var(--state-unavailable-color)";
  let domain = domainOf(entity.entity_id);
  const deviceClass = entity.attributes?.device_class;
  if (domain === "sensor" && deviceClass === "battery") {
    const value = Number(state);
    if (!isNaN(value)) {
      return `var(--state-sensor-battery-${value >= 70 ? "high" : value >= 30 ? "medium" : "low"}-color)`;
    }
  }
  if (domain === "group") {
    const members = entity.attributes?.entity_id || [];
    const groupDomain = members.length && members.every((id) => domainOf(id) === domainOf(members[0])) ? domainOf(members[0]) : void 0;
    if (!groupDomain || !STATE_COLORED_DOMAIN.has(groupDomain)) return void 0;
    domain = groupDomain;
  } else if (!STATE_COLORED_DOMAIN.has(domain)) {
    return void 0;
  }
  const stateKey = state.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const activeKey = active ? "active" : "inactive";
  const props = [
    ...deviceClass ? [`--state-${domain}-${deviceClass}-${stateKey}-color`] : [],
    `--state-${domain}-${stateKey}-color`,
    `--state-${domain}-${activeKey}-color`,
    `--state-${activeKey}-color`
  ];
  return cssVariable(props);
}
function rgb2hsv([r, g, b]) {
  const v = Math.max(r, g, b);
  const c = v - Math.min(r, g, b);
  const h = c && (v === r ? (g - b) / c : v === g ? 2 + (b - r) / c : 4 + (r - g) / c);
  return [60 * (h < 0 ? h + 6 : h), v && c / v, v];
}
function hsv2rgb([h, s, v]) {
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(Math.min(k, 4 - k, 1), 0);
  };
  return [f(5), f(3), f(1)];
}
var ICON_TEXT = "M4,9H20V11H4V9M4,13H14V15H4V13Z";
var ICON_GESTURE = "M10,9A1,1 0 0,1 11,8A1,1 0 0,1 12,9V13.47L13.21,13.6L18.15,15.79C18.68,16.03 19,16.56 19,17.14V21.5C18.97,22.32 18.32,22.97 17.5,23H11C10.62,23 10.26,22.85 10,22.57L5.1,18.37L5.84,17.6C6.03,17.39 6.3,17.28 6.58,17.28H6.8L10,19V9M11,5A4,4 0 0,1 15,9C15,10.5 14.2,11.77 13,12.46V11.24C13.61,10.69 14,9.89 14,9A3,3 0 0,0 11,6A3,3 0 0,0 8,9C8,9.89 8.39,10.69 9,11.24V12.46C7.8,11.77 7,10.5 7,9A4,4 0 0,1 11,5Z";
var ICON_SLIDER = "M3,17V19H9V17H3M3,5V7H13V5H3M13,21V19H21V17H13V15H11V21H13M7,9V11H3V13H7V15H9V9H7M21,13V11H11V13H21M15,9H17V7H21V5H17V3H15V9Z";
function attributeLabel(hass, entity, attribute) {
  if (attribute === "state") return t(hass, "state");
  return hass?.formatEntityAttributeName?.(entity, attribute) || attribute.replace(/_/g, " ");
}
function sliderAttributeOptions(hass, entity) {
  if (!entity) return [];
  const fallback = defaultSliderAttribute(entity);
  const attrs = Object.keys(entity.attributes || {}).filter((attr) => typeof entity.attributes[attr] === "number" && Number.isFinite(entity.attributes[attr])).sort((a, b) => a.localeCompare(b));
  const list = fallback && fallback !== "state" ? [fallback, ...attrs.filter((a) => a !== fallback)] : attrs;
  return list.map((attr) => ({ value: attr, label: attributeLabel(hass, entity, attr) }));
}
function editorSchema(hass, entity, data) {
  const valueSource = data.slider?.value_source || sliderValueSourceFromConfig(data, entity);
  const showTimeFormat = stateContentHasTimestamp(entity, data.state_content);
  return [
    { name: "entity", selector: { entity: {} } },
    {
      name: "content",
      type: "expandable",
      flatten: true,
      iconPath: ICON_TEXT,
      schema: [
        { name: "name", selector: { entity_name: {} }, context: { entity: "entity" } },
        {
          name: "",
          type: "grid",
          schema: [
            { name: "icon", selector: { icon: {} }, context: { icon_entity: "entity" } },
            { name: "color", selector: { ui_color: { default_color: "state", include_state: true } } },
            { name: "show_entity_picture", selector: { boolean: {} } },
            { name: "hide_state", selector: { boolean: {} } }
          ]
        },
        {
          name: "state_content",
          selector: { ui_state_content: { allow_context: true } },
          context: { filter_entity: "entity" }
        },
        ...showTimeFormat ? [{ name: "time_format", selector: { ui_time_format: {} } }] : [],
        {
          name: "",
          type: "grid",
          schema: [
            ...data.hide_state ? [] : [{ name: "hide_state_when_off", selector: { boolean: {} } }],
            { name: "hide_slider_when_off", selector: { boolean: {} } }
          ]
        },
        {
          name: "content_layout",
          required: true,
          selector: {
            select: {
              mode: "box",
              options: ["horizontal", "vertical"].map((value) => ({
                label: t(hass, value),
                value,
                image: {
                  src: `/static/images/form/tile_content_layout_${value}.svg`,
                  src_dark: `/static/images/form/tile_content_layout_${value}_dark.svg`,
                  flip_rtl: true
                }
              }))
            }
          }
        }
      ]
    },
    {
      name: "interactions",
      type: "expandable",
      flatten: true,
      iconPath: ICON_GESTURE,
      schema: [
        { name: "tap_action", selector: { ui_action: { default_action: "more-info" } }, context: { entity_id: "entity" } },
        { name: "", type: "divider" },
        {
          name: "icon_tap_action",
          selector: { ui_action: { default_action: defaultIconAction(data.entity) } },
          context: { entity_id: "entity" }
        },
        {
          name: "",
          type: "optional_actions",
          flatten: true,
          schema: OPTIONAL_ACTION_KEYS.map((name) => ({
            name,
            selector: { ui_action: { default_action: "none" } },
            context: { entity_id: "entity" }
          }))
        }
      ]
    },
    {
      name: "slider",
      type: "expandable",
      iconPath: ICON_SLIDER,
      schema: [
        { name: "controllable", default: true, selector: { boolean: {} } },
        {
          name: "value_source",
          required: true,
          selector: {
            select: {
              mode: "box",
              options: [
                { value: "attribute", label: t(hass, "attribute_source") },
                { value: "state", label: t(hass, "state") }
              ]
            }
          }
        },
        ...valueSource === "attribute" ? [{ name: "attribute", selector: { select: { mode: "dropdown", options: sliderAttributeOptions(hass, entity) } } }] : [],
        {
          name: "",
          type: "grid",
          column_min_width: "100px",
          schema: [
            { name: "min", selector: { number: { mode: "box", step: "any" } } },
            { name: "max", selector: { number: { mode: "box", step: "any" } } },
            { name: "step", selector: { number: { mode: "box", step: "any", min: 0 } } }
          ]
        },
        { name: "service", selector: { text: {} } },
        ...data.slider?.service ? [{ name: "service_data", selector: { object: {} } }] : []
      ]
    }
  ];
}
var TileSliderCardEditor = class extends HTMLElement {
  constructor() {
    super(...arguments);
    this._range = { min: 0, max: 100, step: 1 };
  }
  set hass(hass) {
    this._hass = hass;
    this.update();
  }
  setConfig(config) {
    this._config = { ...config };
    this.update();
  }
  entityFor(entityId) {
    return entityId && this._hass ? this._hass.states[entityId] : void 0;
  }
  editorData(config) {
    const entity = this.entityFor(config.entity);
    const slider = { ...config.slider || {} };
    slider.value_source = sliderValueSourceFromConfig(config, entity);
    if (slider.value_source === "state" || slider.attribute === "state") delete slider.attribute;
    if (slider.value_source === "attribute" && !slider.attribute) {
      const fallback = defaultSliderAttribute(entity);
      if (fallback && fallback !== "state") slider.attribute = fallback;
    }
    const data = { ...config, slider, content_layout: config.vertical ? "vertical" : "horizontal" };
    if (config.state?.show === false && data.hide_state === void 0) data.hide_state = true;
    if (!data.icon_tap_action && config.icon_action) data.icon_tap_action = config.icon_action;
    return data;
  }
  configFromEditorData(data) {
    const { content_layout: layout, ...config } = { ...data };
    const entity = this.entityFor(config.entity);
    if (layout === "vertical") config.vertical = true;
    else delete config.vertical;
    delete config.state;
    delete config.icon_action;
    delete config.features_position;
    if (!config.state_content || Array.isArray(config.state_content) && !config.state_content.length) {
      delete config.state_content;
    }
    if (config.hide_state) delete config.hide_state_when_off;
    if (!stateContentHasTimestamp(entity, config.state_content)) delete config.time_format;
    for (const key of ["show_entity_picture", "hide_state", "hide_state_when_off", "hide_slider_when_off"]) {
      if (!config[key]) delete config[key];
    }
    for (const key of OPTIONAL_ACTION_KEYS) {
      if (!config[key]?.action) delete config[key];
    }
    const slider = { ...config.slider || {} };
    const fallback = defaultSliderAttribute(entity);
    if (slider.value_source === "state") delete slider.attribute;
    else if (slider.attribute === "state" || slider.attribute === fallback) delete slider.attribute;
    if (slider.value_source === sliderValueSourceFromConfig({ slider: { attribute: slider.attribute } }, entity)) {
      delete slider.value_source;
    }
    if (slider.controllable !== false) delete slider.controllable;
    if (!slider.service) {
      delete slider.service;
      delete slider.service_data;
    }
    for (const key of ["min", "max", "step"]) {
      if (num(slider[key]) === void 0) delete slider[key];
    }
    if (Object.keys(slider).length) config.slider = slider;
    else delete config.slider;
    return config;
  }
  update() {
    if (!this._config || !this._hass) return;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (schema) => this.computeLabel(schema);
      this._form.computeHelper = (schema) => this.computeHelper(schema);
      this._form.addEventListener("value-changed", (ev) => this.valueChanged(ev));
      this.appendChild(this._form);
    }
    const data = this.editorData(this._config);
    const entity = this.entityFor(data.entity);
    const schemaKey = JSON.stringify([
      languageOf(this._hass),
      data.entity,
      entity ? Object.keys(entity.attributes).sort() : null,
      data.hide_state,
      data.slider?.value_source,
      data.slider?.attribute,
      !!data.slider?.service,
      stateContentHasTimestamp(entity, data.state_content)
    ]);
    const attribute = data.slider?.value_source === "state" ? "state" : data.slider?.attribute || defaultSliderAttribute(entity);
    this._range = defaultRange(entity, attribute);
    this._form.hass = this._hass;
    if (schemaKey !== this._schemaKey) {
      this._schemaKey = schemaKey;
      this._form.schema = editorSchema(this._hass, entity, data);
    }
    this._form.data = data;
  }
  valueChanged(ev) {
    ev.stopPropagation();
    const value = ev.detail.value;
    if (value.entity !== this._config?.entity && value.slider) {
      delete value.slider.attribute;
      delete value.slider.value_source;
    }
    const config = this.configFromEditorData(value);
    this._config = config;
    this.update();
    this.dispatchEvent(new CustomEvent("config-changed", { bubbles: true, composed: true, detail: { config } }));
  }
  computeLabel(schema) {
    const name = schema.name || "";
    const label = t(this._hass, name);
    if (name === "min" || name === "max" || name === "step") return `${label} (${this._range[name]})`;
    return label;
  }
  computeHelper(schema) {
    switch (schema.name) {
      case "color":
        return t(this._hass, "color_helper");
      case "controllable":
      case "service":
      case "service_data":
        return ownString(this._hass, `${schema.name}_helper`);
      default:
        return void 0;
    }
  }
};
var tileElementsPromise;
function loadTileElements() {
  if (customElements.get("ha-tile-icon") && customElements.get("ha-tile-info")) return Promise.resolve();
  tileElementsPromise ?? (tileElementsPromise = (async () => {
    try {
      const helpers = await window.loadCardHelpers?.();
      helpers?.createCardElement?.({ type: "tile", entity: "sun.sun" });
      await Promise.race([
        Promise.all([customElements.whenDefined("ha-tile-icon"), customElements.whenDefined("ha-tile-info")]),
        new Promise((resolve) => setTimeout(resolve, 5e3))
      ]);
    } catch (_err) {
    }
  })());
  return tileElementsPromise;
}
var TileSliderCard = class extends HTMLElement {
  constructor() {
    super();
    this._renderQueued = false;
    this._root = this.attachShadow({ mode: "open" });
  }
  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states || {});
    const entity = ["light.", "cover.", "fan.", "climate.", "media_player.", "input_number.", "number."].map((prefix) => ids.find((id) => id.startsWith(prefix))).find(Boolean);
    return { type: "custom:tile-slider-card", ...entity ? { entity } : {} };
  }
  static async getConfigElement() {
    await loadTileElements();
    return document.createElement("tile-slider-card-editor");
  }
  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    this._config = { ...config };
    this._structure = void 0;
    this._pending = void 0;
    this.requestRender();
  }
  get layout() {
    return this._layout;
  }
  set layout(layout) {
    this._layout = layout;
    this.requestRender();
  }
  set hass(hass) {
    const previous = this._hass;
    this._hass = hass;
    const entity = this._config?.entity ? hass.states[this._config.entity] : void 0;
    if (!previous || entity !== this._lastEntity || languageOf(hass) !== this._lastLanguage || previous.entities !== hass.entities || previous.devices !== hass.devices || previous.areas !== hass.areas || previous.localize !== hass.localize) {
      this.requestRender();
    }
  }
  connectedCallback() {
    loadTileElements().then(() => {
      this._structure = void 0;
      this.requestRender();
    });
  }
  disconnectedCallback() {
    this.endGesture();
    window.clearTimeout(this._tapTimer);
    window.clearTimeout(this._keyTimer);
    window.clearTimeout(this._pendingTimer);
  }
  getCardSize() {
    return this._config?.vertical ? 2 : 1;
  }
  getGridOptions() {
    const vertical = this._config?.vertical === true;
    const rows = vertical ? 2 : 1;
    return { columns: 6, rows, min_columns: vertical ? 3 : 6, min_rows: rows };
  }
  requestRender() {
    if (this._renderQueued) return;
    this._renderQueued = true;
    requestAnimationFrame(() => {
      this._renderQueued = false;
      this.render();
    });
  }
  /* ---------------------------- rendering ---------------------------- */
  get entity() {
    return this._config?.entity && this._hass ? this._hass.states[this._config.entity] : void 0;
  }
  render() {
    if (!this._config || !this._hass) return;
    const entity = this.entity;
    this._lastEntity = entity;
    this._lastLanguage = languageOf(this._hass);
    if (!this._config.entity || !entity) {
      this.renderWarning();
      return;
    }
    const slider = readSliderInfo(this._config, entity);
    const picture = this._config.show_entity_picture ? this.entityPicture(entity) : void 0;
    const structure = JSON.stringify([entity.entity_id, !!picture]);
    if (structure !== this._structure) this.build(structure, !!picture);
    this.update(entity, slider, picture);
  }
  renderWarning() {
    this._structure = void 0;
    const hass = this._hass;
    const text = this._config?.entity ? hass?.localize?.("ui.panel.lovelace.warning.entity_not_found", { entity: this._config.entity }) || `Entity not available: ${this._config.entity}` : ownString(hass, "entity_required");
    this._root.innerHTML = `<style>${STYLES}</style><ha-card class="warning"><ha-icon icon="mdi:alert-outline"></ha-icon><span></span></ha-card>`;
    this._root.querySelector("span").textContent = text;
  }
  build(structure, hasPicture) {
    this._structure = structure;
    this._root.innerHTML = `
      <style>${STYLES}</style>
      <ha-card>
        <div class="fill"></div>
        <div class="background" tabindex="0" aria-labelledby="name"></div>
        <div class="container">
          <ha-tile-icon>${hasPicture ? "" : '<ha-state-icon slot="icon"></ha-state-icon>'}</ha-tile-icon>
          <ha-tile-info>
            <span slot="primary" class="primary" id="name"></span>
            <span slot="secondary" class="secondary"><state-display></state-display><span class="slider-value" hidden></span></span>
          </ha-tile-info>
        </div>
      </ha-card>
    `;
    const background = this._root.querySelector(".background");
    const icon = this._root.querySelector("ha-tile-icon");
    this.bindGestures(background, "tile");
    this.bindGestures(icon, "icon");
    background.addEventListener("keydown", (ev) => this.onKeyDown(ev));
    icon.addEventListener("keydown", (ev) => {
      if ((ev.key === "Enter" || ev.key === " ") && this.hasIconAction()) {
        ev.preventDefault();
        ev.stopPropagation();
        if (!ev.repeat) this.fireAction("icon", "tap");
      }
    });
  }
  update(entity, slider, picture) {
    const hass = this._hass;
    const config = this._config;
    const card = this._root.querySelector("ha-card");
    const background = this._root.querySelector(".background");
    const icon = this._root.querySelector("ha-tile-icon");
    const stateIcon = this._root.querySelector("ha-state-icon");
    const stateDisplay = this._root.querySelector("state-display");
    const name = this.entityName(entity);
    const active = this.isActive(entity);
    const controllable = this.sliderControllable(entity, slider);
    const iconInteractive = this.hasIconAction();
    card.classList.toggle("active", active);
    card.classList.toggle("vertical", config.vertical === true);
    card.classList.toggle("fixed-info-height", this.layout === "grid" && config.grid_options?.rows !== "auto");
    card.classList.toggle("has-slider", !!slider);
    card.classList.toggle("controllable", controllable);
    card.classList.toggle("no-slider-color", config.hide_slider_when_off === true && entity.state === "off");
    const color = this.color(entity);
    if (color) card.style.setProperty("--tile-color", color);
    else card.style.removeProperty("--tile-color");
    icon.interactive = iconInteractive;
    icon.toggleAttribute("interactive", iconInteractive);
    icon.accessibleLabel = `${name}: ${ownString(hass, "icon_action")}`;
    icon.imageUrl = picture;
    icon.classList.toggle("image", !!picture);
    icon.dataset.domain = domainOf(entity.entity_id);
    icon.dataset.state = entity.state;
    if (stateIcon) {
      stateIcon.hass = hass;
      stateIcon.stateObj = entity;
      stateIcon.icon = config.icon;
    }
    this.updateBadge(icon, entity);
    this._root.querySelector(".primary").textContent = name;
    stateDisplay.hass = hass;
    stateDisplay.stateObj = entity;
    stateDisplay.content = this.visibleContent(entity);
    stateDisplay.timeFormat = config.time_format;
    stateDisplay.name = name;
    if (controllable) {
      background.setAttribute("role", "slider");
      background.setAttribute("aria-valuemin", String(slider.min));
      background.setAttribute("aria-valuemax", String(slider.max));
    } else {
      background.setAttribute("role", "button");
      for (const attr of ["aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-valuetext"]) background.removeAttribute(attr);
    }
    if (this._dragValue === void 0) this.showValue(this.displayValue(slider), slider, entity);
  }
  updateBadge(icon, entity) {
    let badge = icon.querySelector("ha-tile-badge");
    const unavailable = entity.state === "unavailable";
    if (unavailable && !badge) {
      badge = document.createElement("ha-tile-badge");
      badge.innerHTML = '<ha-icon icon="mdi:exclamation-thick"></ha-icon>';
      icon.appendChild(badge);
    } else if (!unavailable && badge) {
      badge.remove();
    }
  }
  /** Value the slider shows: the one being dragged, the one just sent, or the entity's. */
  displayValue(slider) {
    if (!slider) return void 0;
    if (this._dragValue !== void 0) return this._dragValue;
    if (this._pending) {
      const reached = Math.abs(slider.value - this._pending.value) <= slider.step / 2 + 1e-9;
      if (!reached && Date.now() < this._pending.until) return this._pending.value;
      this._pending = void 0;
    }
    return slider.value;
  }
  showValue(value, slider, entity) {
    const fill = this._root.querySelector(".fill");
    const background = this._root.querySelector(".background");
    const label = this._root.querySelector(".slider-value");
    const stateDisplay = this._root.querySelector("state-display");
    const secondary = this._root.querySelector(".secondary");
    if (!fill || !background || !label || !stateDisplay || !secondary) return;
    const editing = this._dragValue !== void 0;
    const ratio = slider && value !== void 0 ? Math.min(1, Math.max(0, (value - slider.min) / (slider.max - slider.min))) : 0;
    fill.style.setProperty("--slider-value", String(ratio));
    const text = slider && value !== void 0 ? this.formatSliderValue(entity, slider.attribute, value) : "";
    if (background.getAttribute("role") === "slider" && value !== void 0) {
      background.setAttribute("aria-valuenow", String(value));
      background.setAttribute("aria-valuetext", text);
    }
    label.textContent = editing ? text : "";
    label.hidden = !editing;
    stateDisplay.hidden = editing;
    secondary.hidden = !editing && this.visibleContent(entity).length === 0;
  }
  /* ----------------------------- helpers ----------------------------- */
  entityName(entity) {
    const configured = this._config?.name;
    if (this._hass?.formatEntityName) return this._hass.formatEntityName(entity, configured);
    if (typeof configured === "string") return configured;
    return entity.attributes.friendly_name || entity.entity_id;
  }
  stateContent() {
    const content = this._config?.state_content;
    if (content && !(Array.isArray(content) && !content.length)) return content;
    const config = this._config;
    const attrs = Array.isArray(config.attributes) ? config.attributes : config.attributes ? [config.attributes] : [];
    const legacy = [config.display_attribute, config.display_attribute_2, config.display_attribute_3, ...attrs].map((item) => typeof item === "string" ? item : item?.attribute).filter(Boolean);
    return legacy.length ? ["state", ...legacy] : void 0;
  }
  /** Content of the state line. Hiding the state only removes the state itself, not the attributes chosen. */
  visibleContent(entity) {
    const content = this.stateContent();
    const items = content === void 0 ? ["state"] : Array.isArray(content) ? content : [content];
    return this.showState(entity) ? items : items.filter((item) => item !== "state");
  }
  showState(entity) {
    const config = this._config;
    if (config.hide_state || config.state?.show === false) return false;
    return !(config.hide_state_when_off && entity.state === "off");
  }
  /** Same rules as Home Assistant's stateActive(). */
  isActive(entity) {
    const domain = domainOf(entity.entity_id);
    const state = entity.state;
    if (TIMESTAMP_STATE_DOMAINS.has(domain)) return state !== "unavailable";
    if (UNAVAILABLE_STATES.includes(state)) return false;
    if (state === "off" && domain !== "alert") return false;
    switch (domain) {
      case "alarm_control_panel":
        return state !== "disarmed";
      case "alert":
        return state !== "idle";
      case "cover":
      case "valve":
        return state !== "closed";
      case "device_tracker":
      case "person":
        return state !== "not_home";
      case "lawn_mower":
        return !["docked", "paused", "idle"].includes(state);
      case "lock":
        return state !== "locked";
      case "media_player":
        return state !== "standby";
      case "vacuum":
        return !["idle", "docked", "paused"].includes(state);
      case "plant":
        return state === "problem";
      case "group":
        return ["on", "home", "open", "locked", "problem"].includes(state);
      case "timer":
        return state === "active";
      case "timer_list":
        return state !== "0";
      case "camera":
        return ["streaming", "recording"].includes(state);
      default:
        return true;
    }
  }
  /** Same color as the built-in tile card (hui-tile-card _computeStateColor). Undefined: theme default. */
  color(entity) {
    const color = this._config?.color;
    const domain = domainOf(entity.entity_id);
    if (color && color !== "state") {
      if (!this.isActive(entity)) return void 0;
      return THEME_COLORS.has(color) ? `var(--${color}-color)` : color;
    }
    if (domain === "person" || domain === "device_tracker") return void 0;
    const rgb = entity.attributes?.rgb_color;
    if (domain === "light" && Array.isArray(rgb) && rgb.length >= 3) {
      const hsv = rgb2hsv(rgb);
      if (hsv[1] < 0.4) {
        if (hsv[1] < 0.1) hsv[2] = 225;
        else hsv[1] = 0.4;
      }
      return `rgb(${hsv2rgb(hsv).map((v) => Math.round(v)).join(", ")})`;
    }
    return stateColorCss(entity, this.isActive(entity));
  }
  entityPicture(entity) {
    const raw = entity.attributes?.entity_picture;
    if (typeof raw !== "string" || !raw) return void 0;
    if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
    return this._hass?.hassUrl ? this._hass.hassUrl(raw) : raw;
  }
  sliderControllable(entity, slider) {
    if (!slider || this._config?.slider?.controllable === false) return false;
    if (domainOf(entity.entity_id) === "sensor" || UNAVAILABLE_STATES.includes(entity.state)) return false;
    if (this._config?.slider?.service) return true;
    return !!VALUE_SERVICES[slider.attribute]?.(domainOf(entity.entity_id), 0);
  }
  formatSliderValue(entity, attribute, value) {
    const hass = this._hass;
    const language = languageOf(hass);
    const percent = (ratio) => {
      try {
        return new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 0 }).format(ratio);
      } catch (_err) {
        return `${Math.round(ratio * 100)}%`;
      }
    };
    if (attribute === "brightness") return percent(value / 255);
    if (attribute === "volume_level") return percent(value);
    const rounded = Number(value.toFixed(stepPrecision(readSliderInfo(this._config, entity)?.step ?? 1)));
    try {
      if (attribute === "state" && hass?.formatEntityState) return hass.formatEntityState(entity, String(rounded));
      if (attribute !== "state" && hass?.formatEntityAttributeValue) return hass.formatEntityAttributeValue(entity, attribute, rounded);
    } catch (_err) {
    }
    return String(rounded);
  }
  /* ----------------------------- actions ----------------------------- */
  hasAction(action) {
    return !!action?.action && action.action !== "none";
  }
  iconTapAction() {
    const config = this._config;
    return config.icon_tap_action || config.icon_action || { action: defaultIconAction(config.entity) };
  }
  hasIconAction() {
    const config = this._config;
    return this.hasAction(this.iconTapAction()) || this.hasAction(config.icon_hold_action) || this.hasAction(config.icon_double_tap_action);
  }
  actions(surface) {
    const config = this._config;
    return surface === "icon" ? { tap: this.iconTapAction(), hold: config.icon_hold_action, double_tap: config.icon_double_tap_action } : { tap: config.tap_action || { action: "more-info" }, hold: config.hold_action, double_tap: config.double_tap_action };
  }
  normalizeAction(action) {
    if (!action || action.action !== "call-service") return action;
    const { service, service_data, ...rest } = action;
    return { ...rest, action: "perform-action", perform_action: action.perform_action || service, data: action.data || service_data };
  }
  fireAction(surface, action) {
    const actions = this.actions(surface);
    if (!this.hasAction(actions[action])) return;
    if (action === "hold") navigator.vibrate?.(50);
    this.dispatchEvent(
      new CustomEvent("hass-action", {
        bubbles: true,
        composed: true,
        detail: {
          config: {
            entity: this._config?.entity,
            tap_action: this.normalizeAction(actions.tap),
            hold_action: this.normalizeAction(actions.hold),
            double_tap_action: this.normalizeAction(actions.double_tap)
          },
          action
        }
      })
    );
  }
  /* ----------------------------- gestures ---------------------------- */
  bindGestures(element, surface) {
    element.addEventListener("pointerdown", (ev) => this.onPointerDown(ev, surface, element));
    element.addEventListener("pointermove", (ev) => this.onPointerMove(ev, element));
    element.addEventListener("pointerup", (ev) => this.onPointerUp(ev, element));
    element.addEventListener("pointercancel", (ev) => this.onPointerCancel(ev));
    element.addEventListener("contextmenu", (ev) => {
      if (this._gesture || this.hasAction(this.actions(surface).hold)) ev.preventDefault();
    });
  }
  onPointerDown(ev, surface, element) {
    if (ev.button !== 0 || this._gesture) return;
    if (surface === "icon") {
      if (!this.hasIconAction()) return;
      ev.stopPropagation();
    }
    const entity = this.entity;
    const slider = entity ? readSliderInfo(this._config, entity) : null;
    const canSlide = surface === "tile" && !!entity && this.sliderControllable(entity, slider);
    const gesture = {
      pointerId: ev.pointerId,
      surface,
      startX: ev.clientX,
      startY: ev.clientY,
      width: this.getBoundingClientRect().width || 1,
      dragging: false,
      held: false,
      startValue: canSlide ? this.displayValue(slider) : void 0
    };
    if (ev.pointerType !== "touch") element.setPointerCapture?.(ev.pointerId);
    if (this.hasAction(this.actions(surface).hold)) {
      gesture.holdTimer = window.setTimeout(() => {
        if (this._gesture !== gesture || gesture.dragging) return;
        gesture.held = true;
        this.fireAction(surface, "hold");
      }, HOLD_DELAY);
    }
    this._gesture = gesture;
    this.toggleAttribute("pressed", true);
  }
  onPointerMove(ev, element) {
    const gesture = this._gesture;
    if (!gesture || gesture.pointerId !== ev.pointerId || gesture.held) return;
    const dx = ev.clientX - gesture.startX;
    const dy = ev.clientY - gesture.startY;
    if (!gesture.dragging) {
      if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
      if (gesture.startValue === void 0 || Math.abs(dy) > Math.abs(dx)) {
        element.releasePointerCapture?.(ev.pointerId);
        this.endGesture();
        return;
      }
      gesture.dragging = true;
      window.clearTimeout(gesture.holdTimer);
      element.setPointerCapture?.(ev.pointerId);
      this._root.querySelector("ha-card")?.classList.add("dragging");
    }
    ev.preventDefault();
    const entity = this.entity;
    const slider = entity ? readSliderInfo(this._config, entity) : null;
    if (!entity || !slider) return;
    const rtl = getComputedStyle(this).direction === "rtl";
    const delta = (rtl ? -dx : dx) / gesture.width * (slider.max - slider.min);
    this._dragValue = snap(gesture.startValue + delta, slider);
    this.showValue(this._dragValue, slider, entity);
  }
  onPointerUp(ev, element) {
    const gesture = this._gesture;
    if (!gesture || gesture.pointerId !== ev.pointerId) return;
    if (gesture.surface === "icon") ev.stopPropagation();
    element.releasePointerCapture?.(ev.pointerId);
    const value = this._dragValue;
    this.endGesture();
    if (gesture.dragging) {
      if (value !== void 0) this.commit(value);
    } else if (!gesture.held) {
      this.handleTap(gesture.surface);
    }
  }
  onPointerCancel(ev) {
    if (this._gesture?.pointerId !== ev.pointerId) return;
    this.endGesture();
    this.render();
  }
  endGesture() {
    if (this._gesture) window.clearTimeout(this._gesture.holdTimer);
    this._gesture = void 0;
    this._dragValue = void 0;
    this.toggleAttribute("pressed", false);
    this._root.querySelector("ha-card")?.classList.remove("dragging");
  }
  handleTap(surface) {
    if (!this.hasAction(this.actions(surface).double_tap)) {
      this.fireAction(surface, "tap");
      return;
    }
    if (this._tapTimer !== void 0 && this._tapSurface === surface) {
      window.clearTimeout(this._tapTimer);
      this._tapTimer = void 0;
      this.fireAction(surface, "double_tap");
      return;
    }
    window.clearTimeout(this._tapTimer);
    this._tapSurface = surface;
    this._tapTimer = window.setTimeout(() => {
      this._tapTimer = void 0;
      this.fireAction(surface, "tap");
    }, DOUBLE_TAP_DELAY);
  }
  onKeyDown(ev) {
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      if (!ev.repeat) this.fireAction("tile", "tap");
      return;
    }
    const entity = this.entity;
    const slider = entity ? readSliderInfo(this._config, entity) : null;
    if (!entity || !slider || !this.sliderControllable(entity, slider)) return;
    const current = this._dragValue ?? this.displayValue(slider) ?? slider.min;
    const big = Math.max(slider.step, (slider.max - slider.min) / 10);
    const rtl = getComputedStyle(this).direction === "rtl";
    const deltas = {
      ArrowUp: slider.step,
      ArrowDown: -slider.step,
      ArrowRight: rtl ? -slider.step : slider.step,
      ArrowLeft: rtl ? slider.step : -slider.step,
      PageUp: big,
      PageDown: -big
    };
    let next;
    if (ev.key in deltas) next = current + deltas[ev.key];
    else if (ev.key === "Home") next = slider.min;
    else if (ev.key === "End") next = slider.max;
    if (next === void 0) return;
    ev.preventDefault();
    this._dragValue = snap(next, slider);
    this.showValue(this._dragValue, slider, entity);
    window.clearTimeout(this._keyTimer);
    this._keyTimer = window.setTimeout(() => {
      const value = this._dragValue;
      this._dragValue = void 0;
      if (value !== void 0) this.commit(value);
    }, KEYBOARD_COMMIT_DELAY);
  }
  commit(value) {
    const entity = this.entity;
    const slider = entity ? readSliderInfo(this._config, entity) : null;
    if (!entity || !slider || !this._hass) return;
    if (value === slider.value) {
      this._pending = void 0;
      this.showValue(value, slider, entity);
      return;
    }
    this._pending = { value, until: Date.now() + PENDING_TIMEOUT };
    window.clearTimeout(this._pendingTimer);
    this._pendingTimer = window.setTimeout(() => this.requestRender(), PENDING_TIMEOUT + 50);
    this.showValue(value, slider, entity);
    this.callValueService(entity, slider.attribute, value).catch((err) => {
      this._pending = void 0;
      this.requestRender();
      this.dispatchEvent(
        new CustomEvent("hass-notification", { bubbles: true, composed: true, detail: { message: err?.message || String(err) } })
      );
    });
  }
  async callValueService(entity, attribute, value) {
    const hass = this._hass;
    const cfg = this._config?.slider || {};
    if (cfg.service) {
      const [domain, service] = cfg.service.split(".");
      const data = templateData(cfg.service_data || {}, value, entity);
      const hasTarget = ["entity_id", "device_id", "area_id", "floor_id", "label_id"].some((key) => key in data);
      await hass.callService(domain, service, hasTarget ? data : { entity_id: entity.entity_id, ...data });
      return;
    }
    const call = VALUE_SERVICES[attribute]?.(domainOf(entity.entity_id), value);
    if (call) await hass.callService(call[0], call[1], { entity_id: entity.entity_id, ...call[2] });
  }
};
var STYLES = `
  :host {
    display: block;
    height: 100%;
    -webkit-tap-highlight-color: transparent;
  }
  ha-card {
    --tile-color: var(--state-inactive-color);
    -webkit-tap-highlight-color: transparent;
    position: relative;
    height: 100%;
    min-height: var(--row-height, 56px);
    overflow: hidden;
    box-sizing: border-box;
  }
  ha-card.active {
    --tile-color: var(--state-icon-color);
  }
  ha-card.vertical {
    min-height: calc(var(--row-height, 56px) * 2 + var(--row-gap, 8px));
  }
  .fill {
    position: absolute;
    inset: 0;
    background-color: var(--tile-color);
    opacity: var(--tile-slider-fill-opacity, 0.2);
    transform-origin: left center;
    transform: scaleX(var(--slider-value, 0));
    transition: transform 300ms ease-in-out, background-color 180ms ease-in-out;
    pointer-events: none;
  }
  :host(:dir(rtl)) .fill {
    transform-origin: right center;
  }
  ha-card:not(.has-slider) .fill,
  ha-card.no-slider-color .fill {
    display: none;
  }
  ha-card.dragging .fill {
    transition: none;
  }
  .background {
    position: absolute;
    inset: 0;
    cursor: pointer;
    outline: none;
    user-select: none;
  }
  ha-card.controllable .background {
    touch-action: pan-y;
  }
  .background::after {
    content: "";
    position: absolute;
    inset: 0;
    background-color: var(--tile-color);
    opacity: 0;
    transition: opacity 180ms ease-in-out;
    pointer-events: none;
  }
  @media (hover: hover) {
    .background:hover::after {
      opacity: 0.04;
    }
  }
  :host([pressed]) .background::after {
    opacity: 0.12;
  }
  .background:focus-visible {
    box-shadow: inset 0 0 0 2px var(--tile-color);
    border-radius: inherit;
  }
  .container {
    position: relative;
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 10px;
    height: calc(100% + 2 * var(--ha-card-border-width, 1px));
    margin: calc(-1 * var(--ha-card-border-width, 1px));
    padding: 0 10px;
    box-sizing: border-box;
    pointer-events: none;
  }
  ha-card.vertical .container {
    flex-direction: column;
    justify-content: center;
    text-align: center;
    padding: 10px var(--ha-space-2, 8px);
  }
  /* Same fixed info height as the built-in tile card in a sections grid */
  ha-card.vertical.fixed-info-height .container {
    gap: 2px;
    --_tile-info-fixed-gap: 2px;
    --_tile-info-fixed-primary-min-height: var(--ha-space-8);
    --_tile-info-fixed-min-height: var(--ha-space-12);
  }
  ha-tile-icon {
    --tile-icon-color: var(--tile-color);
    position: relative;
    flex: none;
    padding: 6px;
    margin: -6px;
  }
  ha-tile-icon[interactive] {
    pointer-events: auto;
    touch-action: manipulation;
  }
  ha-tile-icon.image {
    --tile-icon-border-radius: var(--ha-tile-icon-border-radius, var(--ha-picture-border-radius));
  }
  ha-tile-icon.image[data-domain="update"] {
    --tile-icon-border-radius: var(--ha-border-radius-square);
  }
  ha-tile-icon.image[data-domain="media_player"] {
    --tile-icon-border-radius: min(var(--ha-tile-icon-border-radius, var(--ha-border-radius-sm)), var(--ha-border-radius-sm));
  }
  ha-tile-icon[data-domain="alarm_control_panel"][data-state="pending"],
  ha-tile-icon[data-domain="alarm_control_panel"][data-state="arming"],
  ha-tile-icon[data-domain="alarm_control_panel"][data-state="triggered"],
  ha-tile-icon[data-domain="lock"][data-state="jammed"] {
    animation: pulse 1s infinite;
  }
  @keyframes pulse {
    0% { opacity: 1; }
    50% { opacity: 0; }
    100% { opacity: 1; }
  }
  ha-tile-icon:not(:defined) {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    color: var(--tile-color);
  }
  ha-tile-badge {
    position: absolute;
    top: 3px;
    right: 3px;
    inset-inline-end: 3px;
    inset-inline-start: initial;
    --tile-badge-background-color: var(--orange-color);
  }
  ha-tile-info {
    flex: 1;
    min-width: 0;
  }
  ha-card.vertical ha-tile-info {
    width: 100%;
    flex: none;
  }
  ha-tile-info:not(:defined) {
    display: flex;
    flex-direction: column;
  }
  .primary,
  .secondary {
    display: block;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  ha-tile-info:not(:defined) .primary {
    font-size: var(--ha-font-size-m, 14px);
    font-weight: var(--ha-font-weight-medium, 500);
    line-height: var(--ha-line-height-normal, 20px);
    color: var(--primary-text-color);
  }
  ha-tile-info:not(:defined) .secondary {
    font-size: var(--ha-font-size-s, 12px);
    line-height: var(--ha-line-height-condensed, 16px);
    color: var(--primary-text-color);
  }
  .slider-value {
    font-variant-numeric: tabular-nums;
  }
  [hidden] {
    display: none !important;
  }
  ha-card.warning {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 16px;
    color: var(--primary-text-color);
  }
  ha-card.warning ha-icon {
    color: var(--warning-color);
  }
  @media (prefers-reduced-motion: reduce) {
    .fill,
    .background::after {
      transition: none;
    }
  }
`;
if (!customElements.get("tile-slider-card-editor")) {
  customElements.define("tile-slider-card-editor", TileSliderCardEditor);
}
if (!customElements.get("tile-slider-card")) {
  customElements.define("tile-slider-card", TileSliderCard);
}
window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === "tile-slider-card")) {
  window.customCards.push({
    type: "tile-slider-card",
    name: "Tile Slider Card",
    description: "A tile card that is also a slider: lights, covers, fans, climate, media players and more.",
    preview: true,
    documentationURL: "https://github.com/jjprz/tile-slider-card"
  });
}
