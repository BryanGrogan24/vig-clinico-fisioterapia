# VIG Clínico para Fisioterapia

Materia: Proyecto personal | Periodo: No aplica | Estado: En desarrollo

Proyecto personal para organizar historias, valoraciones geriátricas e informes de fisioterapia. Usar exclusivamente datos ficticios en la demostración.

## Equipo de trabajo

- [Bryan Grogan](https://github.com/BryanGrogan24)

## Capturas / Demo

![VIG Clínico para Fisioterapia · vista principal](docs/screenshots/main.png)

**Demostración propuesta.** Iniciar sesión con un usuario de prueba, crear un expediente ficticio y revisar la vista previa del informe.

## Funcionalidad

- [x] Integrar autenticación y persistencia en Supabase. [Commit e9d48e2](https://github.com/BryanGrogan24/vig-clinico-fisioterapia/commit/e9d48e26e8fe40b9713256a7e020daaa3386b4f6)
- [x] Probar cálculos con casos simulados. [Commit d2bf88d](https://github.com/BryanGrogan24/vig-clinico-fisioterapia/commit/d2bf88d622d92ed35ccd988edc2da14109761339)
- [x] Preparar el informe final imprimible. [Commit 131e28d](https://github.com/BryanGrogan24/vig-clinico-fisioterapia/commit/131e28d35fb2ccc4f9696423e86edaab84729a73)

## Tecnologías

`React` | `TypeScript` | `Vinext` | `Supabase` | `PostgreSQL` | `Cloudflare Pages`

## Ejecución

Con Git instalado y acceso al repositorio, partir de un directorio nuevo.

```bash
git clone https://github.com/BryanGrogan24/vig-clinico-fisioterapia.git proyecto
cd proyecto
```

Usar Node.js 22 y una instancia de prueba de Supabase. Aplicar `supabase/migrations/202607290001_initial_clinical_schema.sql`, crear un usuario de prueba en Authentication y configurar localmente SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY según el entorno. No subir datos ni credenciales.
```bash
npm install
npm test
npm run dev
```


## Métricas de Progreso

| Indicador | Valor |
|---|---|
| Commits totales | 23 |
| Issues / PRs fusionados | 0 / 0 |
| Cobertura de pruebas | Sin porcentaje verificado |
| Última actualización | 2026-08-14 |

Corte del 17 de diciembre de 2026 sobre [`main` · 131e28d](https://github.com/BryanGrogan24/vig-clinico-fisioterapia/commit/131e28d35fb2ccc4f9696423e86edaab84729a73). El recuento incluye los commits alcanzables desde esa revisión, incluidos los del equipo. Las incidencias y los PR corresponden al repositorio completo.

## Reflexión y Aprendizajes

**Habilidad y conceptos aplicados.** Compartir un expediente entre módulos evita volver a capturar los datos. La política de acceso por profesional debe mantenerse también en consultas directas a la base, incluso si la interfaz ya filtra los pacientes.

**Qué funcionó bien.** El informe reúne los resultados del expediente y permite revisar el flujo con casos simulados.

**Qué se podría mejorar.** Comprobar con dos cuentas de prueba que ninguna pueda consultar expedientes de la otra.


---

## Documentación original del repositorio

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
