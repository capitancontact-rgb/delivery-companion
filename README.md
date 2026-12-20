# Delivery Companion

Aplicación web instalable (PWA) que ayuda a un repartidor en Japón a pronunciar códigos de pedido, usar frases básicas, hablar con expresiones cortas («Japonés rápido»), entenderse por el interfono y practicar japonés oral. Es personal y gratuita, y no tiene relación con Uber Eats.

- Sin servidor propio, cuentas, API, anuncios ni seguimiento. Coste de funcionamiento: 0 ¥.
- En el teléfono solo se guardan las preferencias, las frases favoritas, los totales de los ejercicios y el resultado de la última prueba del reconocimiento (fecha, modo, éxito o error y cortes del navegador; nunca audio ni texto).
- Los códigos de pedido nunca se guardan: desaparecen al cerrar o recargar.

**Úsala solo con la bicicleta detenida.**

## Uso en el ordenador

Requiere Node.js 22 o posterior.

```powershell
npm install
```

```powershell
npm run dev
```

Abre la dirección que aparece en la terminal, normalmente `http://localhost:5173`. En este modo no hay funcionamiento offline. Para probarlo, usa el build de producción:

```powershell
npm run build
```

```powershell
npm run preview
```

| Comando | Qué hace |
|---|---|
| `npm run check` | Lint, pruebas, TypeScript y build |
| `npm test` | Solo las pruebas |
| `npm run icons` | Vuelve a generar los iconos |

## Publicar en GitHub Pages

> Con una cuenta gratuita, GitHub Pages exige que el repositorio sea **público**: cualquiera podrá ver el código y la dirección de correo de los commits. Para ocultar tu correo, activa «Keep my email addresses private» en GitHub (Settings → Emails) y configura en Git la dirección `noreply` que te muestra **antes** de subir nada. Los commits ya creados conservan el correo antiguo: habría que rehacerlos.

1. Crea en GitHub un repositorio nuevo, público y vacío, llamado `delivery-companion`.
2. En **Settings → Pages → Source**, elige **GitHub Actions**.
3. Conecta esta carpeta y sube el código (cambia `USUARIO`):

   ```powershell
   git remote add origin https://github.com/USUARIO/delivery-companion.git
   ```

   ```powershell
   git push -u origin main
   ```

4. En la pestaña **Actions**, espera a que termine «Publicar en GitHub Pages». El proceso ejecuta las pruebas y compila la aplicación.
5. La dirección será `https://USUARIO.github.io/delivery-companion/`.

El build usa rutas relativas, así que funciona con cualquier nombre de repositorio sin cambiar la configuración. También sirve cualquier otro alojamiento estático con HTTPS: basta con subir la carpeta `dist`.

### Por qué no basta con la red local

Abrir `http://192.168.x.x:5173` desde el teléfono permite ver la aplicación, pero no instalarla ni usarla offline con garantías. Chrome solo activa el service worker con HTTPS, o en `localhost` dentro del propio dispositivo.

## Instalar en el Samsung

1. Abre la dirección HTTPS en **Chrome**.
2. Pulsa el menú **⋮** y elige **Instalar aplicación** o **Añadir a pantalla de inicio**.
3. Abre Delivery Companion desde su icono y espera a ver «Offline: lista».

### Voz japonesa

1. En los Ajustes de Android, busca **Texto a voz**.
2. Elige el motor de Google o el de Samsung.
3. En la rueda dentada del motor, entra en **Instalar datos de voz** y descarga **Japonés (Japón)** con wifi.
4. Cierra Chrome y Delivery Companion por completo y vuelve a abrir la aplicación.
5. En **Ajustes → Diagnóstico de voz y offline**, pulsa «Oír».

Los nombres de los menús cambian según el modelo y la versión de Android.

La aplicación nunca usa una voz de otro idioma. Tampoco usa voces que el navegador marque como remotas, salvo que lo autorices en Ajustes. En Android esa marca no siempre es fiable: compruébalo en modo avión.

### Google Translate

Los dos accesos de la pantalla principal abren Google Translate sin enviarle ningún texto. Instala también la aplicación oficial y descarga en ella los paquetes de **español** y **japonés** para la traducción de texto offline. El modo conversación y el reconocimiento de voz pueden necesitar conexión.

## Comprobación en el teléfono

Con conexión:

- [ ] Se instala y abre desde su icono, sin la barra del navegador.
- [ ] Se oye la voz japonesa, normal y lenta.
- [ ] «Pegar», copiar japonés y los accesos a Google Translate funcionan.
- [ ] El botón Atrás cierra la pantalla completa y vuelve a la pantalla anterior.

En **modo avión**, con el wifi apagado y la aplicación cerrada del todo antes de empezar:

- [ ] Se abre desde su icono.
- [ ] Convierte `A7B29` y **se oye**.
- [ ] Se oyen las frases de Restaurante, Cliente e Incidencias.
- [ ] Japonés rápido se abre y se oye en sus siete categorías.
- [ ] Interfono: «Qué decir» y «Qué oír» suenan; el modo manual de «Escuchar» interpreta `今開けます。二階です。`.
- [ ] Escucha real funciona en los niveles 1, 2 y 3.
- [ ] Las favoritas siguen guardadas.
- [ ] Funcionan los ejercicios y las simulaciones.

## Actualizar

Cada `git push` a `main` publica una versión nueva. Cuando la aplicación la detecta, muestra «Hay una versión nueva». Nunca se recarga sola: pulsa **Actualizar** cuando te venga bien. Si no aparece el aviso, ciérrala y ábrela con conexión.

## Estructura

```text
src/data/        Alfabeto, frases, japonés rápido, corpus auditivo y simulaciones
src/lib/         Conversor, voz, almacenamiento, ejercicios, interpretación, reconocimiento y PWA
src/components/  Piezas comunes de la interfaz
src/screens/     Pantallas
tests/           Pruebas
```

Para cambiar una frase, edita `src/data/phrases.ts`, o `src/data/quick.ts` en Japonés rápido. Cada expresión tiene un identificador fijo (`QE01`, `L05`…): nunca lo cambies ni lo reutilices, porque así se guardan las favoritas. El campo opcional `tts` corrige la lectura cuando la voz pronuncia mal un kanji.

## Interfono: escuchar e interpretar (beta)

- **Modo manual** (estable, sin conexión): escribe o pega japonés y el motor de `src/lib/interpret.ts` lo interpreta con reglas fijas, sin red ni IA.
- **Micrófono** (experimental): usa el reconocimiento del navegador solo cuando pulsas «Escuchar japonés» y termina con «Detener e interpretar» o al llegar a la duración máxima (15, 30 o 60 segundos, o manual con límite de 120).
  - **Silencios**: Chrome Android puede cortar la escucha si nadie habla. Dentro de la misma sesión se reanuda sola, como máximo una vez por cada 2 segundos de duración elegida. Entre un corte y la reanudación no se oye nada durante un instante, y el teléfono puede emitir un pitido.
  - **Nunca se reanuda** tras detenerla, al salir de la pantalla o la aplicación, al bloquear el teléfono, al reproducir una respuesta o tras un error de permisos o de red repetido.
  - **Local**: se usa si el navegador permite exigirlo (`processLocally`) y el paquete japonés está instalado. El paquete solo se descarga si lo pides.
  - **Remoto**: desactivado por defecto. Hay que autorizarlo cada vez que se abre la aplicación, porque el audio puede salir del teléfono.
- **Diagnóstico**: Interfono → Escuchar (beta) → Diagnóstico del reconocimiento.

## Pendiente

- Nivel 4 de Escucha real (sonido de interfono): el navegador no permite pasar su voz sintética por un filtro de audio, y no hay grabaciones japonesas libres de derechos en el proyecto.

Quedan fuera de la V0.3: lectura de pedidos por cámara, traducción con IA, GPS, rutas, ingresos, historial de entregas y aplicación Android nativa.
