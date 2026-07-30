# Preparación de Supabase para VIG Clínico

1. Abre el proyecto en Supabase.
2. Entra en **SQL Editor** y pulsa **New query**.
3. Copia todo el archivo `migrations/202607290001_initial_clinical_schema.sql`.
4. Pulsa **Run** y confirma que termina con el mensaje `Success`.
5. En **Authentication > Users**, crea el primer usuario profesional de prueba.

La migración activa Row Level Security. Cada profesional autenticado solamente
puede consultar y modificar sus propios pacientes. La clave `service_role` y la
contraseña de la base de datos nunca deben colocarse en el navegador ni
compartirse por chat.
