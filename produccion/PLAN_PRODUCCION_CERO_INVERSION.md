# Plan Maestro de Producción (Cero Inversión / Máxima Calidad)

> **Nota sobre tu carpeta `estudio de edición pro`:** Este entorno corre en una máquina virtual remota, así que tu carpeta local del Escritorio no está montada aquí (y no puedo leerla ni modificarla). Puedes copiar el script `hacer_pelicula.py` de esta misma carpeta y pegarlo en tu flujo local junto con tus herramientas de FFmpeg/edición.

---

## 1. Tu pregunta sobre créditos en Antigravity (sin perder tu plan de $20.000 COP)

Según la documentación oficial de Google Antigravity ([planes](https://antigravity.google/docs/plans/?hl=es) y `plans-and-billing.md`):

* **Sí puedes usar créditos extra sin cambiar ni cancelar tu plan base** *si tu cuenta es un Google AI Pro pago personal*.
  * En la app: **Configuración > Modelos > Habilitar excedentes de créditos de IA** (o `/credits` / `/config` en CLI).
  * Siempre consume primero tu cuota base incluida (reinicios cada 5 horas / semanal) y solo usa créditos adicionales cuando llegas al tope. Cuando tu cuota se renueva, vuelve automáticamente a ella.
* **Cuidado crítico con tu beneficio universitario de $20.000 COP/mes:**
  * **NO canceles ni cambies ese plan.** Es un precio excelente.
  * Las pruebas promocionales o gratuitas pueden tener límites/reglas distintas a las suscripciones Pro pagas estándar. Revisa en **Configuración > Modelos** si te aparece el interruptor **Habilitar excedentes de créditos de IA**.
* **Alternativa más barata si NO quieres tocar créditos ni cambiar de plan:**
  * **BYOK (Bring Your Own Gemini API Key):** En **Configuración > Modelos > Claves de API** (app local) puedes conectar tu propia clave de Google AI Studio y pagar solo centavos por token cuando necesites más guiones/edición.
  * **Ahorra cuota de Antigravity para lo rentable:** El ensamblaje de video (`hacer_pelicula.py` + FFmpeg) y la voz local **gastan 0 tokens**.

---

## 2. Pipeline para producir 1 película de 1:30–3:00 min en ~35 minutos (Costo ≈ $0)

**La regla de oro:** NO hagas 100% video generado por IA (deforma caras, gasta demasiados créditos y falla 6 de cada 10 clips). Haz el **estilo Cuento de Cine 2.5D**:
- **80% escenas ilustradas HD** con movimiento de cámara suave (zoom/paneo Ken Burns + crossfades en FFmpeg).
- **20% clips animados** (solo 2 o 3 momentos clave: el arranque mágico, el abrazo/clímax y el final).

### Stack Cero Inversión (usando lo que ya tienes)
| Paso | Herramienta ($0 / ya incluida) | Tiempo | Resultado |
|---|---|---|---|
| **1. Guion (6–14 escenas)** | Antigravity / Gemini (prompt maestro abajo) | 3 min | Guion emocional + prompts de imagen |
| **2. Hoja de personaje + Escenas** | Tu plan **Google AI Pro** (Gemini / Imagen / Nano Banana) usando la foto real como referencia | 15 min | 8–14 imágenes 16:9 consistentes estilo Pixar |
| **3. Narración cálida** | Gemini TTS (lo que ya usas) o ElevenLabs plan gratis / Edge-TTS (`es-CO-SalomeNeural` gratis e ilimitado) | 3 min | `narracion.mp3` cálida en español |
| **4. Música emotiva** | YouTube Audio Library (gratis, sin copyright) o Suno plan gratis (para el extra de canción) | 2 min | `musica.mp3` cinematográfica navideña |
| **5. Montaje 2.5D** | **`hacer_pelicula.py` (FFmpeg)** o CapCut / DaVinci Resolve | 5 min | `pelicula_final.mp4` Full HD 16:9 |
| **6. Póster + Dedicatoria** | La mejor escena + texto en Canva gratis | 5 min | `poster.png` listo para imprimir |

---

## 3. Prompt Maestro de Consistencia (para no deformar caras)

Usa **la misma foto real como referencia** en cada escena y pega este bloque base al final de cada prompt:

```text
3D animated fairy-tale movie still in classic Pixar/Disney storybook style, keeping the exact facial features, hair color, skin tone, glasses, and age of the people in the reference photo. Warm golden cinematic lighting, rich fabric textures, magical cozy holiday atmosphere, 16:9 horizontal framing, no text, no logos, no watermarks.
```

---

## 4. ¿Cuándo SÍ invertir plata (y en qué)?

| Nivel de ventas | Inversión permitida | En qué invertir | Por qué |
|---|---|---|---|
| **0 ventas (HOY)** | **`$0 COP`** | Nada | Valida primero con tráfico orgánico, Estados de WhatsApp y muestras hechas con tu plan actual. |
| **1ra–2da venta (`$180K–$260K COP`)** | **`$30.000–$50.000 COP`** | Micro-pauta en Meta/IG solo al mejor anuncio/video orgánico | Amplifica el ganador que ya demostró comentarios de precio. |
| **5+ ventas (`$650K+ COP`)** | **`$40.000–$80.000 COP/mes`** | Dominio `.co` o `.com` + plan pago de Suno/ElevenLabs o créditos extra API | Sube confianza percibida y acelera el upsell de **Canción original (`+$49K`)**. |
| **15+ ventas (`$1.9M+ COP`)** | Reinvestir **20%** | Pauta Meta Colombia + EE. UU./España para **Año Nuevo 2026** y **San Valentín** | Escala lo que ya es rentable. |
