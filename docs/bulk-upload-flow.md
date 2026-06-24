# Bulk Upload Flow — Arquitectura Serverless

## Decisión arquitectónica

Lambda tiene un límite de **6 MB de payload directo** en API Gateway. Para CSVs grandes (Ej. Escenario 4: 500 productos), se requiere un flujo alternativo.

## Flujo

```
Cliente → (1) POST /products/bulk-presign → Lambda genera presigned URL S3
       → (2) Sube CSV a S3 usando la presigned URL
       → (3) POST /products/bulk con { s3Key } → Lambda descarga de S3, procesa con stream, inserta en lotes de 100
```

## Diferencias con monolito y microservicios

| Arquitectura | Método | Límite |
|-------------|--------|--------|
| Monolito | Multipart directo a Express | Sin límite práctico (streaming) |
| Microservicios | Multipart directo a Express | Sin límite práctico (streaming) |
| Serverless | Presigned URL S3 → Lambda | 6 MB payload API Gateway |

## Justificación experimental

Esta diferencia es **esperada y legítima**: es inherente al paradigma serverless, no una decisión arbitraria. AWS Lambda con API Gateway no puede recibir multipart/form-data directamente. Esta diferencia se documenta en el análisis de equivalencia (Fase 13).

**No afecta la equivalencia funcional:** el resultado final es el mismo (productos insertados en la BD).

## Implementación

- `catalog-bulk-presign`: Lambda adicional (no contada en las 14 originales)
- `catalog-bulk`: Lambda que recibe `s3Key`, descarga de S3 con stream, procesa con csv-parser, inserta en lotes de 100 con `Product.bulkCreate`
- Bucket S3: `shopbench-csv-uploads-${stage}` con lifecycle 24h

> **Nota local-first:** Esta funcionalidad requiere S3 real. Se prueba end-to-end en la Fase 8 (despliegue completo a AWS).
