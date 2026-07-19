# Plan Fit 🏋️🔥

PWA de seguimiento fitness gamificado. Objetivo: **108 → 80 kg** (06/07/2026 → 02/08/2027).
Métrica reina: **media móvil de 7 días**, no el peso del día. Sin frameworks, sin build: HTML/CSS/JS vanilla.

## Probar en local

```bash
npx serve .
# abre http://localhost:3000
```

(Cualquier servidor estático vale; `file://` no, porque la app usa módulos ES y service worker.)

## Instalar en el móvil (Android)

1. Publica la app (GitHub Pages, abajo) o sirve en local en la misma red.
2. Abre la URL en **Chrome** en el móvil.
3. Menú ⋮ → **Instalar aplicación** (o "Añadir a pantalla de inicio").
4. La app queda instalada con icono propio y funciona **100% offline** — todos los datos viven en tu dispositivo (localStorage), no salen de ahí.

## Publicar en GitHub Pages

El repo incluye un workflow (`.github/workflows/deploy.yml`) que despliega en cada push a `main`:

```bash
gh repo create plan-fit --public --source . --push
gh api repos/{owner}/plan-fit/pages -X POST -f build_type=workflow
gh run watch
```

URL final: `https://<tu-usuario>.github.io/plan-fit/`

> ⚠️ Al publicar cambios de código, sube la constante `VERSION` de `sw.js` (p. ej. `planfit-v1.0.1`). El service worker es cache-first: sin cambio de versión, los móviles seguirán viendo la versión antigua.

## Importar datos de la v1

En la pestaña **Más → Datos → Importar**, selecciona el CSV exportado de la v1. Formato aceptado:

```
fecha;peso;media7;misiones
2026-07-06;108.0;108.00;10000
```

- `fecha`: `YYYY-MM-DD` o `DD/MM/YYYY`
- `peso`: decimales con punto o coma
- `media7`: se ignora (se recalcula sola)
- `misiones`: 5 bits en orden Pesaje·Entreno·Proteína·Alcohol·Fotos (opcional)

También acepta el JSON completo del export. El XP y los logros se recalculan tras importar.

## Gamificación

- **Misiones diarias**: Pesarme +10 · Entreno ≥20 min +20 · Proteína ~160 g +15 · Alcohol controlado +15 · Fotos de comidas +5
- **Racha 🔥**: se mantiene con ≥1 misión al día (regla anti-todo-o-nada, deliberada)
- **Niveles**: 100, 250, 450, 700, 1000… XP
- **Día perfecto** 💎 = 5/5 misiones
- **Hitos con premio**: 104 (crucero) · 99 (escapada) · 94 (trekking) · 89 (Nueva York) · 84 (club/formación) · 80 (META)
