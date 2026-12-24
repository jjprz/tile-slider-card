import { OPTIONAL_ACTION_KEYS, STATE_COLOR_PREFIX, defaultIconAction, domainOf } from './const';
import { EditorRange, SliderEditorData, editorRange, isAttributeLimit } from './editor-config';
import { coverKind } from './covers';
import { t } from './i18n';
import { defaultSliderAttribute, num, stateContentHasTimestamp } from './model';
import { HassEntity, HomeAssistant, TileSliderCardEditorData } from './types';

const ICON_TEXT = 'M4,9H20V11H4V9M4,13H14V15H4V13Z';
const ICON_GESTURE =
  'M10,9A1,1 0 0,1 11,8A1,1 0 0,1 12,9V13.47L13.21,13.6L18.15,15.79C18.68,16.03 19,16.56 19,17.14V21.5C18.97,22.32 18.32,22.97 17.5,23H11C10.62,23 10.26,22.85 10,22.57L5.1,18.37L5.84,17.6C6.03,17.39 6.3,17.28 6.58,17.28H6.8L10,19V9M11,5A4,4 0 0,1 15,9C15,10.5 14.2,11.77 13,12.46V11.24C13.61,10.69 14,9.89 14,9A3,3 0 0,0 11,6A3,3 0 0,0 8,9C8,9.89 8.39,10.69 9,11.24V12.46C7.8,11.77 7,10.5 7,9A4,4 0 0,1 11,5Z';
export const ICON_FEATURES = 'M19,5V19H5V5H19M21,3H3V21H21V3M17,17H7V15H17V17M17,13H7V11H17V13M17,9H7V7H17V9Z';
const ICON_SLIDER =
  'M3,17V19H9V17H3M3,5V7H13V5H3M13,21V19H21V17H13V15H11V21H13M7,9V11H3V13H7V15H9V9H7M21,13V11H11V13H21M15,9H17V7H21V5H17V3H15V9Z';

function attributeLabel(hass: HomeAssistant | undefined, entity: HassEntity, attribute: string) {
  if (attribute === 'state') return t(hass, 'state');
  return hass?.formatEntityAttributeName?.(entity, attribute) || attribute.replace(/_/g, ' ');
}

/** Values the slider can use: the default one first, then the state and the numeric attributes. */
// Numeric attributes that are not values to show: feature flags, limits and steps of other values.
const NOT_VALUES = new Set([
  'supported_features', 'min', 'max', 'step', 'min_temp', 'max_temp', 'target_temp_step', 'min_humidity', 'max_humidity',
  'min_color_temp_kelvin', 'max_color_temp_kelvin', 'min_mireds', 'max_mireds', 'percentage_step', 'speed_count',
  'volume_step', 'brightness_step', 'precision',
]);

function sliderValueOptions(hass: HomeAssistant | undefined, entity?: HassEntity) {
  if (!entity) return [];
  const fallback = defaultSliderAttribute(entity);
  const domain = domainOf(entity.entity_id);
  const list: string[] = [];
  if (fallback) list.push(fallback);
  if (num(entity.state) !== undefined || ['number', 'input_number'].includes(domain)) list.push('state');
  Object.keys(entity.attributes || {})
    .filter((attr) => !NOT_VALUES.has(attr) && typeof entity.attributes[attr] === 'number' && Number.isFinite(entity.attributes[attr]))
    .sort((a, b) => a.localeCompare(b))
    .forEach((attr) => list.push(attr));
  return [...new Set(list)].map((value) => ({ value, label: attributeLabel(hass, entity, value) }));
}

/** Actions that exist in this Home Assistant, with their translated names. */
function serviceOptions(hass: HomeAssistant | undefined) {
  const services = (hass as any)?.services || {};
  const options: { value: string; label: string }[] = [];
  for (const [domain, list] of Object.entries<Record<string, any>>(services)) {
    for (const service of Object.keys(list || {})) {
      const value = `${domain}.${service}`;
      const key = `component.${domain}.services.${service}.name`;
      const name = hass?.localize?.(key);
      options.push({ value, label: name && name !== key ? `${name} (${value})` : value });
    }
  }
  return options.sort((a, b) => a.value.localeCompare(b.value));
}

function numberField(range: EditorRange, min: number | undefined, max: number | undefined) {
  return {
    mode: 'box' as const,
    step: 'any' as const,
    ...(range.unit ? { unit_of_measurement: range.unit } : {}),
    ...(min !== undefined ? { min } : {}),
    ...(max !== undefined ? { max } : {}),
  };
}

/** Possible states of the entity that picks the color, when they are known. */
export function knownStates(entity: HassEntity | undefined): string[] | undefined {
  if (!entity) return undefined;
  const options = entity.attributes?.options;
  if (Array.isArray(options) && options.length) return options.map(String);
  const domain = domainOf(entity.entity_id);
  if (['binary_sensor', 'input_boolean', 'switch', 'light', 'fan'].includes(domain)) return ['on', 'off'];
  if (domain === 'climate' && Array.isArray(entity.attributes?.hvac_modes)) return entity.attributes.hvac_modes;
  return undefined;
}

function stateColorFields(hass: HomeAssistant | undefined, data: TileSliderCardEditorData) {
  if (!data.color_entity) return [];
  const reference = hass?.states?.[data.color_entity];
  const states = knownStates(reference);
  if (!states) return [{ name: 'state_colors', label_key: 'state_colors', selector: { object: {} } }];
  return [
    {
      name: '',
      type: 'grid',
      schema: states.map((state) => ({
        name: `${STATE_COLOR_PREFIX}${state}`,
        // Home Assistant's own name for that state, in the user's language
        label_text: (reference && hass?.formatEntityState?.(reference, state)) || state,
        selector: { ui_color: {} },
      })),
    },
  ];
}

export function editorSchema(
  hass: HomeAssistant | undefined,
  entity: HassEntity | undefined,
  data: TileSliderCardEditorData,
  valueEntity: HassEntity | undefined = entity,
  range: EditorRange = editorRange(valueEntity, (data.slider as SliderEditorData | undefined)?.value)
) {
  const ui = (data.slider || {}) as SliderEditorData;
  // Sensors are read-only; anything else can slide (with a custom action if needed).
  const slidable = !!valueEntity && domainOf(valueEntity.entity_id) !== 'sensor';
  // The drawing replaces the fill and sets the direction, so their options are hidden.
  const drawn = !!coverKind({ ...data, slider: ui.value ? { attribute: ui.value } : {} }, valueEntity);
  const showTimeFormat = stateContentHasTimestamp(entity, data.state_content);

  return [
    { name: 'entity', selector: { entity: {} } },
    {
      name: 'content',
      type: 'expandable',
      flatten: true,
      iconPath: ICON_TEXT,
      schema: [
        { name: 'name', selector: { entity_name: {} }, context: { entity: 'entity' } },
        {
          name: '',
          type: 'grid',
          schema: [
            { name: 'icon', selector: { icon: {} }, context: { icon_entity: 'entity' } },
            { name: 'icon_off', label_key: 'icon_off', selector: { icon: {} } },
            { name: 'color', selector: { ui_color: { default_color: 'state', include_state: true } } },
            { name: 'show_entity_picture', selector: { boolean: {} } },
            { name: 'hide_state', selector: { boolean: {} } },
            // Next to "Hide state"; it has no use when the state is always hidden.
            ...(data.hide_state ? [] : [{ name: 'hide_state_when_off', selector: { boolean: {} } }]),
          ],
        },
        ...(domainOf(valueEntity?.entity_id) === 'cover' ? [{ name: 'cover_drawing', label_key: 'cover_drawing', selector: { boolean: {} } }] : []),
        // Color by the state of another entity: one color for each of its states.
        { name: 'color_entity', label_key: 'color_entity', selector: { entity: {} } },
        ...stateColorFields(hass, data),
        {
          name: '',
          type: 'grid',
          schema: [
            ...(data.hide_badge ? [] : [{ name: 'badge_entity', label_key: 'badge_entity', selector: { entity: {} } }]),
            { name: 'hide_badge', label_key: 'hide_badge', selector: { boolean: {} } },
          ],
        },
        // As in the built-in tile card editor: no state content when the state is hidden.
        ...(data.hide_state
          ? []
          : [
              {
                name: 'state_content',
                selector: { ui_state_content: { allow_context: true } },
                context: { filter_entity: 'entity' },
              },
            ]),
        // Minutes typed in YAML keep a number field; otherwise an entity with the length (e.g. an input_number).
        typeof data.countdown_duration === 'number'
          ? { name: 'countdown_duration', label_key: 'countdown_duration', selector: { number: { min: 0, mode: 'box', unit_of_measurement: 'min' } } }
          : { name: 'countdown_duration', label_key: 'countdown_duration', selector: { entity: { domain: ['input_number', 'number', 'sensor'] } } },
        ...(showTimeFormat ? [{ name: 'time_format', selector: { ui_time_format: {} } }] : []),
        {
          name: 'content_layout',
          required: true,
          selector: {
            select: {
              mode: 'box',
              options: ['horizontal', 'vertical'].map((value) => ({
                label: t(hass, value),
                value,
                image: {
                  src: `/static/images/form/tile_content_layout_${value}.svg`,
                  src_dark: `/static/images/form/tile_content_layout_${value}_dark.svg`,
                  flip_rtl: true,
                },
              })),
            },
          },
        },
      ],
    },
    {
      name: 'interactions',
      type: 'expandable',
      flatten: true,
      iconPath: ICON_GESTURE,
      schema: [
        { name: 'tap_action', selector: { ui_action: { default_action: 'more-info' } }, context: { entity_id: 'entity' } },
        { name: '', type: 'divider' },
        {
          name: 'icon_tap_action',
          selector: { ui_action: { default_action: defaultIconAction(data.entity) } },
          context: { entity_id: 'entity' },
        },
        {
          name: '',
          type: 'optional_actions',
          flatten: true,
          schema: OPTIONAL_ACTION_KEYS.map((name) => ({
            name,
            selector: { ui_action: { default_action: 'none' } },
            context: { entity_id: 'entity' },
          })),
        },
      ],
    },
    {
      name: 'slider',
      type: 'expandable',
      iconPath: ICON_SLIDER,
      schema: [
        {
          name: 'mode',
          label_key: 'slider_mode',
          selector: {
            select: {
              mode: 'dropdown',
              options: (slidable ? ['slide', 'show', 'hidden'] : ['show', 'hidden']).map((value) => ({
                value,
                label: t(hass, `mode_${value}`),
              })),
            },
          },
        },
        ...(ui.mode === 'hidden'
          ? []
          : [
              { name: 'entity', label_key: 'value_entity', selector: { entity: {} } },
              { name: 'value', label_key: 'value_source', selector: { select: { mode: 'dropdown', options: sliderValueOptions(hass, valueEntity) } } },
              {
                name: '',
                type: 'grid',
                column_min_width: '100px',
                schema: [
                  // Empty fields show the entity's own value in grey; the device's limits apply.
                  // A limit set to an attribute in YAML keeps an attribute picker.
                  ...(['min', 'max'] as const).map((name) =>
                    isAttributeLimit(ui[name]) && valueEntity
                      ? { name, selector: { attribute: { entity_id: valueEntity.entity_id } } }
                      : { name, default: range[name], selector: { number: numberField(range, range.lower, range.upper) } }
                  ),
                  ...(ui.mode === 'slide'
                    ? [
                        { name: 'step', default: range.step, selector: { number: { ...numberField(range, undefined, undefined), min: 0 } } },
                        { name: 'sensitivity', default: 1, selector: { number: { min: 0.1, max: 3, step: 0.1, mode: 'box' } } },
                      ]
                    : []),
                ],
              },
              ...(drawn || ['sensor', 'number', 'input_number'].includes(domainOf(entity?.entity_id))
                ? []
                : [{ name: 'hide_when_off', label_key: 'hide_slider_when_off', selector: { boolean: {} } }]),
              ...(drawn ? [] : [{ name: 'show_handle', label_key: 'show_handle', selector: { boolean: {} } }]),
              ...(ui.mode === 'slide' && !drawn
                ? [{ name: 'vertical', label_key: 'vertical_slider', selector: { boolean: {} } }]
                : []),
              ...(ui.mode === 'slide'
                ? [
                    { name: 'service', selector: { select: { mode: 'dropdown', custom_value: true, options: serviceOptions(hass) } } },
                    ...(ui.service ? [{ name: 'service_data', selector: { object: {} } }] : []),
                  ]
                : []),
            ]),
      ],
    },
  ];
}
