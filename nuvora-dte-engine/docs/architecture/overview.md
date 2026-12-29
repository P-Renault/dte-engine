# Arquitectura general

## Límites de responsabilidad

- **API Gateway:** autentica al consumidor y aplica límites de uso.
- **Core:** reglas tributarias internas, validación, ciclo de vida y estados normalizados.
- **Provider Gateway:** contrato común para proveedores externos.
- **SharkPOS Adapter:** traduce el contrato interno al formato real de SharkPOS.
- **Persistence:** PostgreSQL para estados y auditoría; Storage privado para artefactos.
- **Webhook Manager:** verifica origen, deduplica eventos y registra entregas.

## Multiempresa

Toda entidad tributaria debe tener `company_id` y estar asociada a un perfil tributario/RUT emisor. La autorización se resuelve en servidor mediante membresías y permisos; nunca basta con aceptar un identificador enviado por el frontend.

## Flujo de emisión previsto

1. Consumidor envía solicitud con clave de idempotencia.
2. API autentica al consumidor y autoriza la empresa.
3. Core valida estructura, empresa, emisor e ítems.
4. Se registra una operación persistente `received`/`pending`.
5. Adaptador envía la solicitud al proveedor.
6. Respuesta y referencias externas quedan auditadas.
7. Webhook o consulta posterior actualiza el estado normalizado.
8. XML/PDF se almacenan en bucket privado y se exponen con autorización.

## Resiliencia

- Idempotencia por consumidor + empresa + clave.
- Registro de cada intento de despacho.
- Reintentos solo para errores transitorios y con backoff.
- No repetir una emisión si el proveedor ya la aceptó.
- Patrón outbox/eventos para coordinar cambios persistentes y despacho externo.

## Seguridad

Los secretos del proveedor y certificados nunca se devuelven en respuestas API ni se registran en logs. La verificación de webhooks se implementará según el mecanismo documentado por SharkPOS; no se asumirá un algoritmo o header sin documentación confirmada.
