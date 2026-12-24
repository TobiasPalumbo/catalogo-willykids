# Catálogo WillyKids

Página web para el equipo de WillyKids. Funciona en celular, tablet y computadora: muestra el catálogo de WhatsApp con
filtros y ordenamientos, calcula Go Cuotas, registra ventas y permite editar productos.

## Probarla ya (modo demo)

```sh
npm.cmd install
npm.cmd start
```

Se abre en el navegador, en http://localhost:8081. Sin configurar nada usa productos de ejemplo, y lo que cargues se
pierde al recargar. (Se escribe `.cmd` porque PowerShell suele bloquear `npm` y `npx` a secas.)

## Conectarla de verdad

### 1. Catálogo de Meta

El catálogo que se arma dentro de la app WhatsApp Business no tiene una API documentada para editarlo. Hace falta un
catálogo de **Commerce Manager** conectado a WhatsApp.

> **Antes de conectar:** según guías de terceros, el catálogo actual del celular queda archivado y a partir de ahí se
> edita desde Commerce Manager (o desde esta app). Guardá una copia de fotos, textos y precios.

1. Creá el catálogo en [Commerce Manager](https://business.facebook.com/commerce) y cargá los productos (se puede con
   una planilla). Cada uno necesita identificador, descripción, precio en ARS y foto.
2. Conectalo desde WhatsApp Business: Herramientas > Catálogo > Más > Configuración del catálogo > Conectar catálogo.
   El menú puede variar según la versión. **Si esa opción no aparece, frená acá:** sin eso los cambios no se ven en WhatsApp.
3. En [Meta for Developers](https://developers.facebook.com) creá una app de tipo negocio, dentro del mismo portfolio.
4. En Configuración del negocio > Usuarios del sistema: creá uno, asignale el catálogo y la app con control total, y
   generá un token con el permiso `catalog_management`.
5. Anotá el **ID del catálogo** y el **token**. El token es secreto: no va en la app ni en GitHub.

### 2. Supabase (base de datos y usuarios)

Creá un proyecto en [supabase.com](https://supabase.com) y ejecutá:

```sh
npx.cmd supabase login
npx.cmd supabase link --project-ref TU_PROYECTO
npx.cmd supabase db push
npx.cmd supabase secrets set META_CATALOG_ID=... META_ACCESS_TOKEN=...
npx.cmd supabase functions deploy catalogo
```

Copiá `.env.example` como `.env.local` y completá la URL y la clave *publishable*.

### 3. Usuarios

En Supabase, Authentication > Users > Add user, creá uno por persona. Después, en Table Editor > `perfiles`,
corregí el `nombre` (es el que figura en las ventas) y poné `activo` en `true`. Sin eso no ve nada.
Conviene además desactivar los registros públicos en Authentication > Sign In / Providers.

### 4. Publicarla

Con [Netlify](https://www.netlify.com) (la configuración ya está en `netlify.toml`):

1. Subí el proyecto a GitHub y en Netlify elegí Add new project > Import an existing project.
2. En las variables de entorno cargá `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
   Sin ellas la página se publica en modo demo.
3. Publicá. Cada vez que se suban cambios a GitHub se actualiza sola.

Para tenerla como una app, abrí la página en el celular y elegí "Agregar a pantalla de inicio".

## Cómo funciona

- **Sincronización:** al abrir la página o tocar "Actualizar" se traen los cambios de Meta. Al editar se envía solo lo
  que cambió. Si falla, el producto queda marcado y aparece "Reenviar a WhatsApp".
- **Fecha de carga:** Meta no la informa, así que es la fecha en que la app vio el producto por primera vez. Los de la
  primera sincronización quedan todos con la misma.
- **Tipo de producto:** se asigna solo según palabras del nombre y se corrige en "Editar". Solo existe en la app.
- **Go Cuotas:** precio de contado × 1,30, redondeado al peso.
- **Ventas:** quién y cuándo los registra el servidor. No se borran: se anulan, y queda quién lo hizo.
- **Productos nuevos y fotos** se cargan en Commerce Manager.

## Desarrollo

`npm.cmd test` y `npm.cmd run typecheck`. Pantallas en `src/app`, función que habla con Meta en `supabase/functions`,
base de datos en `supabase/migrations`.
