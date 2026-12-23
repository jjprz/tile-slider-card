# Tile Slider Card

[English](README.md) · [Cambios (en inglés)](CHANGELOG.md)

Una tarjeta para Home Assistant que se ve y funciona como la tarjeta **Tile** de serie, pero toda ella es además un deslizador. Arrastra sobre ella para regular una luz, mover una persiana, fijar una temperatura o cambiar el volumen, sin gastar una fila más en un control deslizante.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="img/example-dark.png">
  <img alt="Tile Slider Card con los temas claro y oscuro de serie" src="img/example-light.png">
</picture>

## Qué ofrece

- **Aspecto de serie.** Usa las piezas de la tarjeta Tile de Home Assistant (`ha-tile-icon`, `ha-tile-info`, `state-display`), así que iconos, colores, avisos, letras y márgenes son los mismos y siguen tu tema.
- **Tu idioma.** Los textos que ya existen en Home Assistant se toman de Home Assistant, así que el editor sale en todos sus idiomas. Los pocos textos propios de la tarjeta están traducidos a todos los idiomas de Home Assistant (65). Los valores se escriben con el formato y las unidades de tu idioma.
- **El mismo editor que la tarjeta Tile**, incluidas las **funciones** (botones, selectores de modo… debajo de la tarjeta): nombre, icono, color, imagen, contenido del estado, formato de hora, diseño vertical y las seis acciones de tocar, mantener y doble toque de la tarjeta y del icono. La acción por defecto del icono es la de la tarjeta Tile (encender y apagar luces, ventiladores, interruptores…; nada en el resto).
- **Un deslizador mejor:**
  - Sigue al dedo: el valor se mueve desde donde estaba, nunca salta al punto que tocaste.
  - Deslizar en vertical desplaza la página como siempre; solo el arrastre horizontal mueve el deslizador.
  - Mientras arrastras, la línea de estado muestra el valor nuevo. La barra sigue al dedo de forma suave; con un paso (p. ej. 5 %), el texto y el valor enviado van por pasos y al soltar la barra se ajusta al paso.
  - Al soltar, la barra y el texto mantienen el valor nuevo hasta que el aparato lo confirma, para que no vuelvan unos segundos al anterior.
  - Tocar, mantener y doble toque siguen funcionando en toda la tarjeta. Arrastrar empezando en el icono también mueve el deslizador.
  - Se puede usar con el teclado (flechas, Re Pág/Av Pág, Inicio/Fin) y con lectores de pantalla (`role="slider"`).
  - Funciona con idiomas de derecha a izquierda.
  - Puede deslizarse de arriba abajo (`slider.vertical`), con cualquier diseño: la barra se llena desde abajo. Útil para persianas.
  - Climatizador en modo calor/frío: el deslizador muestra el rango y arrastras cualquiera de sus extremos.
- **Solo lo que el aparato acepta.** Como Home Assistant, la tarjeta mira las funciones que declara cada entidad: una luz que solo enciende y apaga, un ventilador sin velocidad o una persiana sin posición no tienen deslizador (o lo tienen de solo lectura).
- Las luces y ventiladores apagados se encienden deslizando.
- **Valor de otra entidad**, por ejemplo una tarjeta de enchufe que muestra la potencia de su sensor mientras está encendido.
- Los sensores numéricos se muestran como barras de solo lectura.
- **Ligera:** solo escribe lo que cambia, todas las tarjetas comparten una hoja de estilos y el archivo va minificado (unos 20 KB comprimido).

## Instalación

### Marketplace (HACS)

[![Abrir en el Marketplace de tu Home Assistant](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=jjprz&repository=tile-slider-card&category=plugin)

Busca **Tile Slider Card**, instálala y recarga el navegador.

Mientras no esté en el catálogo, añade `https://github.com/jjprz/tile-slider-card` como repositorio personalizado de tipo **Dashboard**.

### Manual

1. Descarga `tile-slider-card.js` de la [última versión](https://github.com/jjprz/tile-slider-card/releases/latest) y cópialo en `/config/www/`.
2. Añádelo en **Ajustes → Paneles → ⋮ → Recursos** como `/local/tile-slider-card.js` (módulo de JavaScript).

Necesita Home Assistant 2025.11 o posterior.

## Uso

Añádela desde el selector de tarjetas (**Tile Slider Card**) o en YAML:

```yaml
type: custom:tile-slider-card
entity: light.salon
```

La tarjeta elige qué deslizar según la entidad:

| Dominio | Valor | Rango | Acción |
| --- | --- | --- | --- |
| `light` (regulable) | `brightness` | 0–100 % (0 la apaga) | `light.turn_on` |
| `cover` (con posición) | `current_position` | 0–100 % | `cover.set_cover_position` |
| `valve` (con posición) | `current_position` | 0–100 % | `valve.set_valve_position` |
| `fan` (con velocidad) | `percentage` | 0–100 %, en los pasos del ventilador | `fan.set_percentage` |
| `climate`, `water_heater` | `temperature` | `min_temp`–`max_temp`, paso `target_temp_step` (0,5 °C o 1 °F si no lo indica) | `set_temperature` |
| `climate` en calor/frío | `target_temp_low` y `target_temp_high` | igual | `climate.set_temperature` |
| `humidifier` | `humidity` | `min_humidity`–`max_humidity` | `humidifier.set_humidity` |
| `media_player` (encendido) | `volume_level` | 0–100 % | `media_player.volume_set` |
| `input_number`, `number` | estado | `min`, `max` y `step` de la entidad | `set_value` |
| `sensor` numérico | estado | de 0 a un número redondo por encima del valor | solo lectura |

También puedes elegir otro atributo numérico, por ejemplo `current_tilt_position` de una persiana o `color_temp_kelvin` de una luz.

## Editor

Es el editor de la tarjeta Tile, con los mismos grupos **Contenido**, **Interacciones** y **Funcionalidades**, y además un grupo **Deslizador**:

| Campo | Qué hace |
| --- | --- |
| Modo | **Se puede deslizar**, **Solo mostrar** (barra de solo lectura) u **Oculto**. Con un sensor solo salen las dos últimas. |
| Entidad del valor | Opcional. Toma el valor de otra entidad (ver `slider.entity`). |
| Valor | El estado o uno de los atributos numéricos. El de por defecto sale primero. |
| Mínimo, Máximo, Paso | Con la unidad dentro del campo (%, °C, W…). Vacío es el valor de la propia entidad, que se ve en gris. Los valores se limitan a los del aparato, y sale un aviso si el máximo no es mayor que el mínimo. El paso solo aparece si se puede deslizar. El brillo y el volumen van en %. |
| Sin color en el deslizador si está apagado | Oculta la barra mientras la entidad está apagada. |
| Mostrar marca del valor | Rayita opcional al final del relleno (`slider.show_handle`). |
| Deslizar de arriba abajo | Se llena desde abajo; útil para persianas. |
| Acción personalizada | Se elige de las acciones de tu Home Assistant; al elegir una aparece **Datos de la acción**. |

Lo que no aplica no se muestra, y el YAML queda tan limpio como el de la tarjeta Tile: los valores por defecto no se escriben.

## Opciones

Admite todas las opciones de la [tarjeta Tile](https://www.home-assistant.io/dashboards/tile/): `name`, `icon`, `color`, `show_entity_picture`, `hide_state`, `state_content`, `time_format`, `vertical`, `features` y `features_position` (`inline` pone la primera funcionalidad a la derecha de la fila y el deslizador ocupa el resto), `tap_action`, `hold_action`, `double_tap_action`, `icon_tap_action`, `icon_hold_action` e `icon_double_tap_action`.

Opciones propias:

| Opción | Por defecto | Qué hace |
| --- | --- | --- |
| `color_entity` | – | Entidad cuyo estado elige el color de `state_colors` (la de la tarjeta si no se pone). |
| `state_colors` | – | Un color para cada estado, por ejemplo `heating: red`. El editor muestra un selector por estado cuando la entidad tiene una lista de estados conocida. Los estados sin color mantienen el normal, y la tarjeta sigue gris mientras su entidad está apagada. |
| `badge_entity` | – | Insignia pequeña sobre el icono con el icono del estado de esta entidad, por ejemplo qué está haciendo un termo. Solo se ve si la entidad de la tarjeta está encendida, con el color de la tarjeta. Sustituye a la insignia automática. |
| `hide_badge` | `false` | Sin insignia, ni siquiera la automática (acción del clima, del humidificador o zona de la persona). |
| `countdown_duration` | – | Cuenta atrás con la entidad encendida: una entidad con la duración (por ejemplo, un `input_number` en minutos; segundos u horas si esa es su unidad) o un número de minutos. La línea de estado muestra el tiempo que queda (`Abierto · 3:42`), contado desde que se encendió. Si la tarjeta no tiene deslizador propio, también se ve como una barra de solo lectura que se va vaciando. |
| `icon_off` | – | Icono mientras la entidad está apagada (cerrada, en reposo…), por ejemplo `mdi:hvac-off`. |
| `hide_state_when_off` | `false` | Oculta toda la línea del estado (estado y atributos) mientras la entidad está apagada. |
| `hide_slider_when_off` | `false` | Oculta la barra mientras la entidad está apagada. |
| `slider.enabled` | `true` | `false` quita el deslizador (editor: Modo → Oculto). |
| `slider.controllable` | `true` | `false` muestra el valor sin dejar cambiarlo (editor: Modo → Solo mostrar). |
| `slider.show_handle` | `false` | Mientras deslizas, una rayita al final del relleno con el color de la tarjeta, como en las barras de Home Assistant. |
| `cover_drawing` | `false` | Solo para cubiertas. Dibuja la persiana, el toldo, la cortina, el garaje… según su tipo, como Home Assistant, en lugar del relleno liso. El deslizador sigue el movimiento de cada una (se ignora `slider.vertical`). |
| `slider.vertical` | `false` | Desliza de arriba abajo, con cualquier diseño. Arrastrar sobre la tarjeta deja de desplazar la página en horizontal. |
| `slider.value_source` | automático | `state` o `attribute`. |
| `slider.attribute` | automático | Atributo numérico que se muestra y cambia. |
| `slider.entity` | la entidad de la tarjeta | Toma el valor de otra entidad, por ejemplo el sensor de potencia de un enchufe. La tarjeta mantiene el estado, el icono y las acciones de su entidad, y muestra el valor mientras está encendida. |
| `slider.min` / `slider.max` / `slider.step` | de la entidad | Rango del deslizador, en la unidad de la entidad (brillo 0–255, volumen 0–1). El editor muestra brillo y volumen en %. `step` va en la misma unidad: 5 % de brillo es `12.75` y 5 % de volumen, `0.05`. `min` y `max` también pueden ser un atributo de la entidad (YAML), por ejemplo `max: temperature` para que la temperatura actual de un termo se llene hasta la objetivo. |
| `slider.service` | – | Acción que se llama en lugar de la predeterminada, como `dominio.acción`. |
| `slider.service_data` | – | Datos de esa acción. Se sustituyen `{{ value }}` y `{{ entity_id }}`. Sin destino, se usa la entidad de la tarjeta. |

`hide_state` oculta toda la línea del estado, como en la tarjeta Tile. Las opciones «si está apagado» valen para cualquier estado inactivo (apagado, cerrado, en reposo…), la misma regla que usa Home Assistant para el color gris.

## Ejemplos

Persiana con su posición en la línea de estado, que abre los detalles al mantener pulsado:

```yaml
type: custom:tile-slider-card
entity: cover.persiana_dormitorio
state_content:
  - state
  - current_position
hold_action:
  action: more-info
```

Termostato que muestra la temperatura objetivo sin dejar cambiarla:

```yaml
type: custom:tile-slider-card
entity: climate.salon
state_content:
  - current_temperature
  - temperature
slider:
  controllable: false
```

Sensor de potencia como barra de 0 a 3.000 W:

```yaml
type: custom:tile-slider-card
entity: sensor.potencia_lavadora
slider:
  max: 3000
```

Persiana que se desliza para fijar la posición, con los botones abrir/parar/cerrar en la misma fila:

```yaml
type: custom:tile-slider-card
entity: cover.persiana_salon
features:
  - type: cover-open-close
features_position: inline
```

Termo coloreado según el estado de otro sensor (rojo calentando, cian en el resto), con ese estado como insignia en el icono:

```yaml
type: custom:tile-slider-card
entity: water_heater.termo
color_entity: sensor.termo_estado
badge_entity: sensor.termo_estado
state_colors:
  heating: red
  keeping_warm: cyan
  standby: cyan
```

Válvula de riego con el tiempo que queda mientras está abierta:

```yaml
type: custom:tile-slider-card
entity: valve.patio
countdown_duration: input_number.duracion_riego_patio
```

Enchufe que muestra su potencia encendido (y «Apagado» con el icono gris apagado):

```yaml
type: custom:tile-slider-card
entity: switch.enchufe
slider:
  entity: sensor.potencia_enchufe
  max: 2000
```

Acción personalizada:

```yaml
type: custom:tile-slider-card
entity: input_number.volumen_radio
slider:
  service: script.volumen_radio
  service_data:
    volumen: "{{ value }}"
```

## Temas

| Variable | Por defecto | Qué hace |
| --- | --- | --- |
| `--tile-slider-fill-opacity` | `0.2` | Opacidad del relleno del deslizador. |

## Si vienes de la 0.x

Las tarjetas que ya tienes siguen funcionando. Las opciones antiguas (`state.show`, `display_attribute*`, `attributes`, `icon_action`, `features_position`) se siguen leyendo, y el editor las quita la próxima vez que guardes la tarjeta.

Cambios a tener en cuenta:

- `hide_state` oculta toda la línea del estado, como en la tarjeta Tile (antes se seguían viendo los atributos de `state_content`). Para mostrar solo atributos, deja `hide_state` desactivado y elígelos en `state_content`.
- Como en la tarjeta Tile, el icono solo enciende y apaga lo que se puede encender y apagar. En persianas, climatizadores y similares el icono no hace nada si no pones `icon_tap_action`.
- `climate` y `water_heater` usan ahora `max_temp` como tope del deslizador.
- Las luces que solo encienden y apagan, los ventiladores sin velocidad y los reproductores apagados ya no muestran un deslizador que no hacía nada.

Todos los cambios están en el [registro de cambios](CHANGELOG.md).

## Desarrollo

```bash
npm ci
npm run build   # genera dist/tile-slider-card.js
npm test        # compila y pasa las pruebas (node --test)
```

El CI comprueba los requisitos de HACS, TypeScript en modo estricto, las pruebas y que `dist/` esté al día.

Código en `src/`:

| Archivo | Qué hace |
| --- | --- |
| `tile-slider-card.ts` | Punto de entrada: registra la tarjeta y el editor. |
| `card.ts` | La tarjeta: pintar, gestos y teclado. |
| `model.ts` | Valores, rangos y acciones que los cambian (sin DOM). |
| `actions.ts` | Acciones de tocar, mantener y doble toque (sin DOM). |
| `colors.ts` | Estado activo y colores, como en el frontend de Home Assistant. |
| `covers.ts` | Dibujos de `cover_drawing` por tipo de cubierta, adaptados del frontend de Home Assistant. |
| `badges.ts` | Insignia del icono, con las mismas reglas que la tarjeta Tile de serie. |
| `countdown.ts` | Cuenta atrás: duración, tiempo restante y barra (sin DOM). |
| `editor.ts`, `editor-schema.ts`, `editor-config.ts` | Editor visual, su formulario y la conversión entre el formulario y el YAML. |
| `i18n.ts`, `strings.json` | Traducciones: primero los textos de Home Assistant, después los de la tarjeta. |
| `dom.ts`, `styles.ts`, `const.ts`, `types.ts` | Utilidades, estilos, constantes y tipos. |

`tools/compare-with-tile.py` pinta esta tarjeta junto a la tarjeta Tile de serie en un Home Assistant real y falla si cambian tamaño, colores, posiciones o textos. Necesita Playwright para Python y Chromium, y conviene pasarlo tras cada actualización de Home Assistant:

```bash
HA_URL=http://homeassistant.local:8123 HA_TOKEN=<token de larga duración> python tools/compare-with-tile.py light.cocina cover.persiana
```

Los textos propios de la tarjeta están en `src/strings.json`. Se agradecen traducciones.

## Licencia

MIT, salvo `src/colors.ts` y `src/covers.ts`, adaptados del frontend de Home Assistant y con licencia Apache 2.0 (ver [LICENSE-APACHE](LICENSE-APACHE)).
