# VIG Clínico para Fisioterapia

Aplicación web para registrar y consolidar la Valoración Integral Geriátrica
orientada al trabajo fisioterapéutico.

## Funcionalidad

- historia clínica integral con validación;
- expediente individual por paciente;
- escalas geriátricas y cálculos clínicos;
- nutrición, metabolismo, hidratación y balance energético;
- ejercicios y capacidad funcional mediante METs;
- dinamometría, dinapenia y fragilidad;
- guardado independiente de cada módulo;
- informe final imprimible o exportable a PDF;
- borrado seguro de registros de prueba;
- acceso profesional protegido con Supabase Auth.

## Arquitectura

- **Interfaz y API:** Vinext, React y TypeScript.
- **Alojamiento:** Cloudflare Pages con Functions en modo avanzado.
- **Base de datos y autenticación:** Supabase/PostgreSQL.
- **Seguridad:** cookies HttpOnly y Row Level Security por profesional.

## Configuración de Supabase

Ejecuta una vez:

`supabase/migrations/202607290001_initial_clinical_schema.sql`

Después crea el primer usuario desde **Authentication > Users** en Supabase.
El registro público de cuentas permanece deshabilitado desde la interfaz.

## Variables de Cloudflare

Configura estas variables tanto para producción como para vista previa:

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `NODE_VERSION=22`

Nunca agregues la contraseña de PostgreSQL ni una clave `service_role` al
repositorio o al navegador.

## Desarrollo

Requiere Node.js 22 o superior.

```bash
npm install
npm run dev
npm test
npm run build:pages
```

## Configuración de Cloudflare Pages

- nombre del proyecto: `vig-clinico-fisio`;
- comando de compilación: `npm run build:pages`;
- directorio de salida: `dist/client`;
- rama de producción: `main`.

La dirección esperada, si el nombre continúa disponible, es
`https://vig-clinico-fisio.pages.dev`.

## Advertencia clínica

La aplicación funciona como apoyo para la valoración y documentación. Los
resultados automatizados no sustituyen el juicio clínico, la evaluación médica
ni los protocolos institucionales de protección de datos.

