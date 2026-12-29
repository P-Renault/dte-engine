# Decisiones de arquitectura (ADR inicial)

## ADR-001: servicio independiente
NUVORA DTE ENGINE vive en repositorio y proyecto Supabase propios. Los productos consumidores acceden por API; no acceden directamente al proveedor.

## ADR-002: proveedor desacoplado
El núcleo no depende de SharkPOS. Un adaptador implementa el contrato `DteProvider`, permitiendo incorporar otro proveedor más adelante.

## ADR-003: serverless
Supabase Edge Functions + PostgreSQL + Storage. No se requiere VPS persistente para el diseño inicial.

## ADR-004: separación por contribuyente
Datos, credenciales, certificados, folios y documentos se aíslan por empresa/RUT según las capacidades y autorizaciones del proveedor y SII.

## ADR-005: no asumir contrato SharkPOS
Rutas, payloads, autenticación, estados, webhooks, límites y modalidad partner deben confirmarse en documentación/contrato antes de implementar el adaptador real.
