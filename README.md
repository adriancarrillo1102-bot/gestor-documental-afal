# Gestor documental AFAL

Aplicación estática para GitHub Pages, conectada a Supabase Database, Auth y Storage. El repositorio contiene únicamente el código; el catálogo y los documentos se consultan después de iniciar sesión con el acceso compartido del equipo.

## Flujo

1. Capturar nombre y revisar coincidencias de palabras clave en todos los macroprocesos.
2. Confirmar documento nuevo y seleccionar macroproceso y tipo.
3. La base de datos asigna primero el menor número libre del mismo macroproceso y tipo; al agotarlos, continúa el consecutivo. La reserva es transaccional y los reintentos de creación usan una identidad de petición para evitar duplicados.
4. El registro queda en **Carga de documento pendiente**.
5. Cargar el original desde la ficha. Se calcula SHA-256 y se bloquean archivos idénticos ya registrados o con carga en curso.
6. Solo después de verificar el objeto cargado y su tamaño se vincula el archivo y se muestra **Registro completo**.

La cancelación conserva el registro, sus archivos y su historial; libera el número para otra alta. Las versiones se conservan separadas. No hay etapas de aprobación.

## Publicación

Publicar la rama `main`, carpeta raíz, en Settings → Pages. No se necesita compilar. Los archivos `index.html`, `app.js`, `core.js`, `config.js`, `styles.css` y `vendor/` deben conservar sus rutas.

En Supabase → Authentication → URL Configuration, configurar la URL del sitio y permitir el mismo destino de retorno del enlace de acceso. El acceso usa correo y contraseña mediante Supabase Auth. No requiere SMTP ni envío de enlaces para iniciar sesión. La contraseña la establece el propietario en Supabase → Authentication → Users → Add user → Create new user; no se incluye en el repositorio. El usuario de la aplicación debe estar confirmado y habilitado en `gd_members`. No cambiar la contraseña del dashboard de Supabase ni de GitHub.

## Acceso y archivos

- `config.js` contiene únicamente la URL del proyecto y una clave **publishable**, diseñada para el navegador. No colocar claves secretas o `service_role` en el código.
- El catálogo y el bucket `gd-documentos` son privados. Las políticas de acceso requieren sesión y un correo habilitado en `gd_members`.
- Se utiliza un único usuario de la aplicación, compartido por las personas que trabajan en el catálogo. El historial identifica esa cuenta común. La sesión del dashboard de Supabase no sustituye el inicio de sesión en esta aplicación.
- Las tablas expuestas permiten lectura a miembros; las operaciones de escritura pasan por funciones con comprobación de acceso. El código se reserva en PostgreSQL con bloqueo por macroproceso y tipo.
- Los originales se guardan por identidad interna del registro y del archivo; nunca por un código que pueda reutilizarse.
- Un fallo o cancelación de carga no marca el registro completo. La ficha permite verificar una carga interrumpida o descartar el intento para volver a cargarla.

## Alcance actual

Buscador de nombres, códigos, responsables y notas, con normalización de acentos y equivalencias comunes. No es búsqueda semántica mediante IA ni indexación del contenido completo de los documentos.

Vista integrada de PDF, imágenes PNG/JPEG/GIF/WebP y archivos de texto. Word, Excel y PowerPoint conservan el original descargable; su visualización integrada requiere un visor o una conversión adicional. La exportación CSV contiene metadatos y nombres de archivos, no es una copia de seguridad de los binarios.

Esta configuración limita cada carga a 50 MiB, según la configuración del bucket. El Excel de aproximadamente 60.7 MiB requiere reducir su tamaño o ampliar el límite con un plan compatible; no dividirlo o renombrarlo simula soporte.

Los pendientes heredados del Excel se conservan en una lista separada para revisión de identidad; no se les asignan códigos automáticamente. Los archivos originales de SharePoint no se han importado masivamente: se cargan desde cada registro.

## Dependencia

SDK oficial `@supabase/supabase-js` 2.118.0, incluido en `vendor/`, con licencia y archivo de integridad npm. No se descargan librerías en ejecución desde un CDN.


## Ola y procedimientos relacionados

Cada alta solicita Ola 1 a Ola 5. Los registros históricos sin ese dato permanecen como Sin registrar. Primero se da de alta el procedimiento como PRO; después, los demás documentos seleccionan uno o varios PRO existentes. El selector de procedimientos permite elegir su macroproceso, incluyendo vínculos a procedimientos de otros macros. Una sola identidad documental conserva su código y archivos aunque tenga varios procedimientos asociados. La ficha muestra los vínculos en ambos sentidos; la matriz se filtra por ola y procedimiento, y el CSV incluye esas relaciones.

La ola y la lista de identidades de procedimientos se guardan en los metadatos del registro (`meta.wave` y `meta.procedureIds`), bajo las reglas de acceso ya existentes. La aplicación valida que los procedimientos seleccionados estén activos y evita cancelar desde la interfaz un PRO con documentos vinculados. Estos vínculos no son claves foráneas independientes; si se modifica el catálogo directamente por SQL, el administrador debe conservar la integridad de las identidades referenciadas.


## Carga por lotes para comprobación

`carga-prueba.html` utiliza la misma sesión del catálogo. Recibe un plan JSON revisado y una carpeta seleccionada por el operador. El plan y los originales no se publican en GitHub. Carga primero los procedimientos PRO y después los documentos relacionados; no crea registros ni modifica nomenclaturas. Cada archivo se comprueba por tamaño y SHA-256 antes de subir, se vincula mediante las funciones existentes y se descarga para verificar de nuevo su integridad. Los intentos fallidos quedan visibles en el resultado y pueden reintentarse. No asigna olas, relaciones o fechas históricas automáticamente.

Las descargas de Avance por persona usan ExcelJS 4.4.0, incluido en `vendor/` con licencia MIT y archivo de integridad. El Excel contiene las tablas Por procedimiento y Por persona, con las columnas Total, Piloto y olas, y conserva los filtros de la vista.

El reporte Horas por procedimiento usa jornadas de seguimiento (mañana 4 h, tarde 3 h, completa 7 h) para Validados, Por validar y En correcciones. Reúne los orígenes unificados sin repetir fecha/jornada, excluye fechas futuras y limita los validados a su cierre. Los promedios excluyen procedimientos sin registro; la estimación utiliza sólo validados con horas y fecha de cierre. Son horas registradas por procedimiento, no cronometraje ni horas-persona.

## Descarga completa por procedimiento

La vista Por procedimiento muestra el porcentaje de registros completos (PRO y relacionados). El PRO conserva el requisito de Excel y PDF final. Al llegar a 100%, las cuentas con permiso de descarga de originales pueden descargar un ZIP con cinco carpetas numeradas: Procedimiento, Formatos controlados, Manuales controlados, Documentos de soporte controlados y Documentos externos. Las fichas de proceso se incluyen como soporte. Se toma el editable más reciente de cada registro; si no existe, el PDF más reciente, y en otros formatos el original disponible. Se conserva el código y nombre original, sin sobreescribir coincidencias. No se incluyen copias PDF adicionales cuando hay editable.

El ZIP se genera en el navegador con JSZip 3.10.1 incluido en vendor, usando la sesión y las políticas actuales de Storage. Antes de exportar se actualiza el catálogo. Cada archivo se verifica por tamaño y SHA-256 cuando está registrado; cualquier fallo impide entregar un ZIP incompleto y permite reintentar. La generación usa memoria del navegador y descarga secuencial para limitar las transferencias simultáneas. El modo de consulta restringida conserva su restricción de descarga de originales.

## Filtros del inventario de procedimientos

Cada encabezado de datos permite buscar en su columna y ordenar ascendente, descendente o quitar el orden con clics sucesivos. Se combinan las búsquedas de Código, Procedimiento, Responsable, Documentos relacionados y Estado con los filtros generales. La búsqueda ignora acentos y mayúsculas; cantidades y porcentajes se ordenan numéricamente. Limpiar filtros restablece también las búsquedas y el orden de las columnas.

El ZIP y su carpeta principal se nombran CODIGO_Nombre del procedimiento_AAAA-MM-DD, con la fecha de descarga de America/Tijuana. Las cinco carpetas documentales quedan dentro de esa carpeta principal. Se reemplazan caracteres inválidos para nombres de archivo y se limita la longitud del nombre.
