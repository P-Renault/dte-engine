# Contrato API inicial (propuesto, no desplegado)

Prefijo propuesto: `/v1`

| Método | Ruta | Propósito |
|---|---|---|
| GET | `/health` | Estado técnico del servicio |
| POST | `/companies` | Registrar empresa/tenant |
| GET | `/companies/{company_id}` | Consultar empresa autorizada |
| POST | `/dte` | Solicitar emisión con `Idempotency-Key` |
| GET | `/dte/{document_id}` | Consultar estado normalizado |
| GET | `/dte/{document_id}/artifacts` | Obtener referencias de XML/PDF autorizadas |
| POST | `/webhooks/sharkpos` | Recibir eventos del proveedor |

Las rutas son un diseño inicial y no constituyen endpoints operativos. Los esquemas de request/response se definirán junto al modelo de datos y las capacidades reales de SharkPOS.
