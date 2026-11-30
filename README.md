# App FCT

Seguimiento de la formación en empresa (FE/FCT) del centro: qué empresas hay y con cuáles hay que hablar, la tramitación de cada alumno en SAO, el reparto de tutorías por horas y el histórico de otros cursos.

La **base de datos es el Excel compartido** del departamento (OneDrive / SharePoint) **o una base de datos SQLite** creada a partir de él. La app no tiene servidor ni guarda datos en ningún otro sitio: lee y escribe ese fichero en el equipo de cada profesor. Con el Excel conserva sus fórmulas, casillas, comentarios y validaciones.

### Excel o SQLite

| | Excel (.xlsx) | SQLite (.sqlite) |
|---|---|---|
| Se edita también fuera de la app | Sí, con Excel | Con un visor de SQLite (DB Browser, DBeaver) |
| Tamaño y velocidad al guardar | Mayor | Menor |
| Compartido en OneDrive | Sí | Sí, con el mismo mecanismo |

Para pasar a SQLite: Ajustes → «Crear base de datos SQLite con estos datos». El Excel no se toca; a partir de ahí todo el departamento debe abrir la base de datos. SQLite funciona con [sql.js](https://sql.js.org) (WebAssembly): el fichero se lee entero, se trabaja en memoria y se guarda entero comprobando antes que nadie lo haya cambiado, así que nunca queda abierto a la vez desde dos equipos.

## Cómo se usa

- **Escritorio (Windows)**: instala `App FCT_x.y.z_x64-setup.exe` de la [última versión](https://github.com/gineslopeza/App-FCT/releases/latest) y elige el Excel en tu carpeta de OneDrive sincronizada (en SharePoint: «Sincronizar» o «Agregar acceso directo a Mis archivos»). Se actualiza sola al abrirla.
- **Web**: en Edge o Chrome, en https://gineslopeza.github.io/App-FCT/. El Excel se elige del propio equipo y no sale del navegador.
- **Demostración**: «Probar con datos inventados», en Excel o en SQLite, en la pantalla inicial.

## Trabajo compartido

- Cada cambio se ve al momento y se guarda en el Excel en menos de un segundo.
- Antes de guardar se comprueba si otro profesor (u OneDrive) ha cambiado el fichero. Si es así, se vuelve a leer y los cambios se aplican encima, buscando a cada alumno por su NIA (o nombre) y a cada empresa por su nombre: no se pisa el trabajo de nadie.
- Cada 10 segundos se mira si hay una versión nueva del Excel.
- Avisa si alguien tiene el Excel abierto en Excel de escritorio y si OneDrive ha creado copias en conflicto (`FCT-PC.xlsx`, `FCT (1).xlsx`).

## Lo que espera del Excel

Las hojas se localizan por el **texto de las cabeceras**, no por la posición:

- Hojas de alumnado con nombre `CURSO AA_BB` (por ejemplo, `2TSMR 26_27`) y el formato de la hoja de 2TSMR. Las del último curso escolar son las de este año; las anteriores forman el histórico.
- `EMPRESAS`, con las columnas de seguimiento (ÚLTIMO CONTACTO, RESPONSABLE, PRÓXIMA ACCIÓN, FECHA PRÓXIMA ACCIÓN).
- `ALUMNOS POR PERSONA`, con las tablas CURSOS y REPARTO (horas, peso y ajuste de cada profesor por curso).

## Desarrollo

```bash
pnpm install
pnpm dev            # web en http://localhost:5174
pnpm tauri dev      # escritorio
pnpm comprobar      # tipos, tests y compilación
pnpm demo           # regenera public/demo/FCT_demo.xlsx (datos inventados)
FCT_REAL=/ruta/al/excel.xlsx pnpm test   # prueba de lectura con un Excel real (no se sube nunca)
```

## Publicar una versión

1. **Una sola vez**: genera las claves del actualizador con `pnpm tauri signer generate -w ~/.tauri/app-fct.key` y crea en GitHub (Settings → Secrets and variables → Actions) los secretos `TAURI_SIGNING_PRIVATE_KEY` (contenido del `.key`), `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (la contraseña elegida) y `TAURI_UPDATER_PUBKEY` (contenido del `.key.pub`). En Settings → Pages, elige «GitHub Actions» como origen. Guarda la clave privada: sin ella las apps instaladas no aceptan versiones nuevas.
2. Apunta los cambios en `CHANGELOG.md`, en «Sin publicar».
3. Publica de una de estas dos formas:
   - **Run workflow** (recomendado): Actions → **Release** → *Run workflow*, con la versión `patch`, `minor`, `major` o una exacta (`0.2.0`). Si ya existe la etiqueta de esa versión (`0.1.0` o `v0.1.0`), compila esa etiqueta y añade el instalador a su release.
   - **Crear la release a mano** en GitHub (Releases → *Draft a new release*): al pulsar *Publish release* se lanza el mismo workflow y sube el instalador a esa release. Si la versión de la app no se había preparado, el workflow la prepara en `main` (package.json, Cargo.toml y CHANGELOG) y mueve la etiqueta a ese commit. La etiqueta debe ser `X.Y.Z` o `vX.Y.Z` y estar sobre `main`.
   - **Desde el equipo**: `pnpm release` (o `pnpm release minor`, o `pnpm release 0.2.0`), `git push --follow-tags` y después crear la release de esa etiqueta en GitHub.

   GitHub Actions comprueba, compila el instalador de Windows firmado y lo sube a la release con `latest.json`. Las apps instaladas se actualizan al abrirse.

La **web** (GitHub Pages) se publica sola cada vez que se fusiona en `main` (workflow «Web»).

## Autoría

© 2026 Ginés López Arribas. Licencia propietaria: ver [LICENSE](LICENSE).
