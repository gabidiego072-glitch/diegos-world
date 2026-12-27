# Zarpaball

Arcade de física para móvil: desliza la bola a rayas y hazla rebotar hasta el recipiente. Inspirado en la jugabilidad de Tigerball, con niveles, gráficos, música y nombre propios.

- Cinco biomas (selva, dulces, hielo, espacio y volcán) con fondos hechos en Blender
- Setas, vasijas que se rompen, corrientes, botones y puertas, gominolas, gelatina, cintas, cañones, agua, portales, planetas con gravedad, láseres, géiseres y lava
- 100 niveles en 20 mundos y una segunda vuelta en espejo (101-200), con puntos de salida cada 25
- Modos Clásico (con opción Barajar), Tiros libres y Supervivencia
- Vidas, bombas, combos, ronda de premio, cara o cruz y tienda con 10 bolas que botan distinto
- Dos controles: deslizar o tirachinas con mira (en Ajustes)
- Se juega en horizontal o en vertical, y sin conexión si se sirve por https

## Jugar en local

```bash
npm start
```

## Pruebas

```bash
npm test
```

`npm test` lanza un bot que comprueba que los 100 niveles se pueden superar y que la bola no se queda encajada (con `--estrellas` recoloca las estrellas en `js/estrellas.js`). `node tools/bolas.mjs` repite lo del encaje con las 10 bolas. `node tools/espejo.mjs` valida la segunda vuelta y `node tools/e2e.cjs` prueba los gestos táctiles (necesita Playwright y el juego servido en el puerto 8123).

## Regenerar los gráficos (Blender como módulo `bpy`)

```bash
python tools/blender_modelos.py
```

`tools/blender_texturas.py luz|bolas|iconos` hornea la iluminación, las bolas y los iconos (usa `TMPDIR` como carpeta intermedia; `bolas` va antes que `iconos`). Después, `tools/texturas_y_musica.py $TMPDIR` crea las telas, maderas y la música.

`tools/blender_escenarios.py <bioma> <dia|noche>` hace los fondos y los reflejos; `tools/texturas_biomas.py bloques|fondos` crea las texturas de los bloques y pasa los fondos a WebP.

Los perfiles de los recipientes están en `js/recipientes.js`: los comparten la física y Blender, así que modelo y colisión siempre coinciden.
