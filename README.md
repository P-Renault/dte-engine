# NUVORA DTE ENGINE

Motor tributario central, API-first y multiempresa para los productos de Somos Software.

**Estado:** scaffold inicial de arquitectura. No está conectado a Supabase ni a SharkPOS y no emite documentos tributarios reales.

## Objetivo

Centralizar la integración tributaria de NUVORA CRM, BOOM POS y futuros productos mediante una API autenticada y un núcleo independiente del proveedor.

## Arquitectura

```text
NUVORA CRM / BOOM POS / otros productos
                 |
          API autenticada
                 |
        Supabase Edge Functions
                 |
       Núcleo tributario (core)
        |        |        |
     empresas   DTEs   auditoría
                 |
         Provider Gateway
                 |
          SharkPOS Adapter
                 |
             SharkPOS
                 |
               SII
```

En la primera etapa, SharkPOS actúa como proveedor/intermediario tributario. Este proyecto no presupone una integración directa con SII.

## Stack

- TypeScript sobre Deno para Supabase Edge Functions.
- Supabase PostgreSQL.
- Supabase Storage privado para XML/PDF.
- Supabase Auth y autorización por empresa.
- SharkPOS como primer adaptador, inicialmente Sandbox.

## Estructura

```text
docs/                    decisiones y contratos
src/core/                dominio tributario
src/providers/            adaptadores externos
src/shared/               utilidades compartidas
supabase/functions/       Edge Functions
tests/                    pruebas
```

## Variables de entorno

Usar `PROJECT_URL`, `PROJECT_PUBLISHABLE_KEY` y `PROJECT_SERVICE_ROLE_KEY` según el entorno. La clave de servicio solo se permite en ejecución server-side. Nunca subir `.env` ni certificados al repositorio.

## Estado de las fases

- [x] Scaffold y documentación base.
- [ ] Modelo de datos multiempresa y políticas RLS.
- [ ] Contratos API y validadores de dominio.
- [ ] Adaptador SharkPOS Sandbox.
- [ ] Emisión, consulta y descarga.
- [ ] Webhooks, idempotencia, auditoría y reintentos.
- [ ] Pruebas integrales y despliegue controlado.

## Desarrollo local

Instalar Supabase CLI y Docker para ejecutar el stack local. Consultar la guía oficial vigente:
https://supabase.com/docs/guides/functions/development-environment

Crear nuevas funciones con `supabase functions new <nombre>` y ejecutarlas localmente con `supabase functions serve`. No desplegar hasta configurar y verificar el proyecto destino.

## Seguridad no negociable

1. Cada operación debe estar autorizada para una empresa/RUT emisor.
2. No confiar en `company_id` recibido del cliente sin validarlo en servidor.
3. RLS en todas las tablas del esquema expuesto.
4. No exponer service-role, tokens SharkPOS ni certificados en frontend.
5. Certificados y credenciales cifrados y aislados por contribuyente.
6. XML/PDF en Storage privado.
7. Idempotencia para evitar emisión duplicada.
8. Webhooks autenticados/verificados antes de procesar eventos.
9. Sandbox y producción separados.
