# Fray Hub

Fray Hub es una aplicación de apoyo a la gestión académica de la Universidad Lisboa. Reúne en una sola interfaz herramientas para estudiantes, docentes y tutores, con acceso a información y actividades según el perfil de cada persona.

La aplicación está construida con Angular e Ionic. Puede ejecutarse como aplicación web, empaquetarse para escritorio en Windows con Electron y prepararse para plataformas móviles con Capacitor.

## Funcionalidades

Las opciones disponibles dependen del rol asociado a la cuenta:

- **Estudiantes:** inicio académico, materias, actividades y calificaciones, tareas, clases en vivo, comunicados de la comunidad y materiales de apoyo.
- **Docentes:** gestión de grupos y materias, tareas, actividades, asistencia, clases en vivo, comunicados y materiales de apoyo.
- **Tutores y familiares:** resumen familiar, consulta del progreso y tareas de sus hijos, e información y comunicados escolares.
- **Perfiles y sesiones:** autenticación, navegación protegida por sesión y vistas adaptadas al rol.
- **Archivos y recursos:** carga y consulta de materiales e imágenes mediante Cloudinary; visualización de enlaces y documentos con las herramientas del dispositivo o navegador.
- **Conectividad:** detección del estado de red en las plataformas compatibles.

Los datos académicos, usuarios y sesiones se integran con Supabase. La aplicación usa almacenamiento de preferencias de Capacitor para conservar información de sesión en los dispositivos compatibles.

## Tecnologías

- Angular 16 y TypeScript
- Ionic 8 e Ionicons
- Capacitor 8 para integración con Android, iOS y funciones nativas
- Electron y electron-builder para escritorio e instaladores de Windows
- Supabase para autenticación y datos
- Cloudinary para archivos multimedia
- SCSS para estilos

## Requisitos de desarrollo

- Git
- Node.js y npm en versiones compatibles con las dependencias del proyecto
- Conexión a Internet para instalar dependencias y acceder a los servicios configurados
- Para compilar Android: Android Studio, Android SDK y JDK compatibles con la versión de Capacitor instalada
- Para compilar iOS: macOS y Xcode
- Para crear el instalador de Windows: Windows y las dependencias de Electron disponibles; electron-builder puede descargar herramientas de empaquetado durante la primera compilación

## Instalación

Clona el repositorio y entra a la carpeta del proyecto:

```bash
git clone <URL_DEL_REPOSITORIO>
cd app_fray
npm ci
```

Si el repositorio ya está clonado, basta con ejecutar `npm ci` desde la carpeta raíz para instalar las dependencias según `package-lock.json`.

## Configuración de servicios

La configuración de los servicios de backend está en:

- `src/environments/environment.ts` para desarrollo
- `src/environments/environment.prod.ts` para compilaciones de producción

Configura allí la URL y la clave publicable de Supabase, además del nombre de Cloudinary y su preset de carga. Antes de distribuir la aplicación, confirma que los valores correspondan a los entornos previstos y que el preset de Cloudinary esté habilitado para la carga utilizada por la app.

Las aplicaciones cliente se distribuyen a los usuarios; por eso, las claves incorporadas en una compilación pueden ser visibles. Usa únicamente claves publicables de Supabase y políticas de acceso adecuadas en la base de datos. No incluyas claves `service_role`, secretos de administración ni el `API_SECRET` de Cloudinary en estos archivos.

La aplicación depende de la configuración del proyecto de Supabase, incluidas las tablas, políticas y funciones de base de datos que consumen sus servicios. Ese esquema no se crea automáticamente al instalar las dependencias.

## Ejecutar en desarrollo

Para iniciar la aplicación web con el servidor de desarrollo de Angular:

```bash
npm start
```

Angular mostrará en la terminal la dirección local para abrir la app en el navegador. El comando usa la configuración de desarrollo.

Para generar una compilación web de producción:

```bash
npm run build
```

Los archivos compilados se generan en `www/`, directorio que no se versiona en Git.

## Aplicación de escritorio para Windows

Para compilar la app web y abrirla en Electron durante el desarrollo:

```bash
npm run electron:dev
```

Para generar el instalador de Windows:

```bash
npm run dist:win
```

El instalador NSIS se genera en `release-test/` con el nombre `Fray-Hub-Setup-<versión>.exe`. El paquete permite elegir la carpeta de instalación y crear accesos directos en el escritorio y el menú Inicio. El instalador incluye Electron y la aplicación; el equipo del usuario no necesita Node.js ni herramientas de desarrollo.

El empaquetado puede requerir conexión a Internet para descargar Electron o las herramientas de NSIS. El icono de Windows está en `electron/assets/fray-hub.ico`; la configuración de la ventana y el servidor local se encuentra en `electron/main.cjs`.

## Android e iOS

El proyecto incluye las plataformas nativas de Capacitor. Después de compilar la app web, se pueden sincronizar los recursos con Android:

```bash
npm run build
npx cap sync android
npx cap open android
```

Para iOS, ejecuta los comandos correspondientes en macOS con Xcode instalado:

```bash
npm run build
npx cap sync ios
npx cap open ios
```

La compilación y publicación de aplicaciones móviles requieren completar los ajustes de firma, identificadores y permisos de cada plataforma.

## Pruebas y calidad

Ejecutar las pruebas unitarias configuradas con Karma y Jasmine:

```bash
npm test
```

Ejecutar el análisis estático de Angular ESLint:

```bash
npm run lint
```

## Estructura del proyecto

```text
src/
  app/
    guards/       Protección de rutas y acceso por sesión
    pages/        Vistas y módulos funcionales
    services/     Sesión, archivos, Cloudinary y sincronización
  assets/         Imágenes y recursos de la interfaz
  environments/  Configuración de servicios por entorno
android/          Proyecto nativo de Android
ios/              Proyecto nativo de iOS
electron/         Proceso principal y recursos de escritorio
```

Las páginas se cargan por módulos con rutas independientes. Las rutas académicas están protegidas por el guard de autenticación, y el inicio de sesión tiene una ruta para visitantes.

## Comandos disponibles

| Comando | Descripción |
| --- | --- |
| `npm start` | Inicia Angular en modo desarrollo. |
| `npm run build` | Compila la versión web. |
| `npm run watch` | Recompila la versión de desarrollo al detectar cambios. |
| `npm test` | Ejecuta las pruebas unitarias. |
| `npm run lint` | Ejecuta Angular ESLint. |
| `npm run build:electron` | Compila la app web para cargarla desde Electron. |
| `npm run electron:dev` | Compila la app y abre la ventana de Electron. |
| `npm run dist:win` | Genera el instalador NSIS para Windows. |

## Licencia

El repositorio no especifica una licencia de distribución. Añade un archivo `LICENSE` antes de publicar o reutilizar el código bajo términos concretos.
