# SharkPOS — integración planificada

Documentación de referencia facilitada para el proyecto:
- https://api.sharkpos.cl/
- https://api.sharkpos.cl/docs
- https://api.sharkpos.cl/integradores/
- https://api.sharkpos.cl/sandbox

## Estado

Pendiente de validar documentación vigente, credenciales Sandbox y autorización contractual para operar como plataforma SaaS multiempresa.

## Antes de implementar

Confirmar:
- mecanismo de autenticación y rotación de credenciales;
- endpoints y esquemas oficiales;
- DTE soportados y restricciones;
- modelo Partner/multi-RUT;
- mecanismo de idempotencia del proveedor;
- webhooks: firma, headers, reintentos y política de entrega;
- estados, errores y límites de consumo;
- almacenamiento/descarga de XML y PDF.

No incluir secretos, certificados ni datos reales de contribuyentes en pruebas o repositorio.
