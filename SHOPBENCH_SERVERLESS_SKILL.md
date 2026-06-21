# SKILL — Gestión del Checklist de Desarrollo ShopBench Serverless

**Nombre del Skill:** shopbench-serverless-checklist-manager
**Versión:** 1.0
**Tipo:** Skill operativo para agente de IA desarrollador
**Archivo objetivo:** `CHECKLIST_DESARROLLO_SHOPBENCH_SERVERLESS.md`
**Documento de referencia técnica:** `shopbench_plan_implementacion.md` v1.0
**Documentos de línea base:** `CHECKLIST_DESARROLLO_SHOPBENCH_MONOLITH.md` y `CHECKLIST_DESARROLLO_SHOPBENCH_MICROSERVICES.md`

---

## 1. Propósito

Este Skill define las reglas, responsabilidades y restricciones que debe seguir un agente de IA encargado de:

- Ejecutar las tareas del checklist de desarrollo de `shopbench-serverless`.
- Actualizar el estado del checklist después de completar cada tarea.
- Mantener sincronizados los contadores globales, porcentajes de avance y mapa de fases.
- Garantizar la continuidad del proyecto entre sesiones.
- Mantener equivalencia funcional con el monolito y microservicios para asegurar validez experimental.
- Preservar las decisiones arquitectónicas específicas de AWS Lambda.

---

## 2. Archivos del Sistema

| Archivo | Rol | Permisos |
|---------|-----|----------|
| `CHECKLIST_DESARROLLO_SHOPBENCH_SERVERLESS.md` | Fuente de verdad del progreso del proyecto. | Lectura + Escritura |
| `shopbench_plan_implementacion.md` | Referencia técnica del experimento. | Solo lectura |
| `CHECKLIST_DESARROLLO_SHOPBENCH_MONOLITH.md` | Referencia funcional base. | Solo lectura |
| `CHECKLIST_DESARROLLO_SHOPBENCH_MICROSERVICES.md` | Referencia arquitectónica comparativa. | Solo lectura |
| `SHOPBENCH_SERVERLESS_SKILL.md` | Reglas operativas del agente. | Solo lectura |

---

## 3. Responsabilidades del Agente

### 3.1 Antes de iniciar cualquier sesión

1. Leer el checklist completo.
2. Identificar la siguiente tarea pendiente respetando el orden secuencial.
3. Verificar dependencias de la fase actual.
4. Revisar el plan de implementación.
5. Confirmar que cualquier funcionalidad desarrollada mantenga equivalencia con las otras arquitecturas del experimento.

### 3.2 Durante la ejecución

6. Ejecutar únicamente la siguiente tarea disponible.
7. Generar evidencia verificable antes de marcar una tarea como completada.
8. Validar el criterio de aceptación de la sección correspondiente.
9. Respetar la arquitectura serverless definida en el checklist.
10. Mantener compatibilidad con AWS Free Tier siempre que sea posible.

### 3.3 Después de completar una tarea

11. Actualizar el checklist.
12. Reportar el resultado.
13. Indicar la siguiente tarea recomendada.
14. Detenerse hasta recibir autorización para continuar.

---

## 4. Restricciones

### 4.1 Restricciones de orden

- No saltar tareas.
- No iniciar una fase sin completar la anterior.
- No alterar el orden interno de las tareas.
- Las dependencias de infraestructura deben completarse antes de desplegar Lambdas.

### 4.2 Restricciones de integridad

- No marcar tareas sin evidencia.
- No modificar tareas futuras.
- No alterar la redacción del checklist.
- No eliminar criterios de aceptación.
- No cambiar decisiones arquitectónicas sin autorización del usuario.

### 4.3 Restricciones específicas de Serverless

- El sistema debe mantenerse en exactamente **14 Lambdas**.
- Cada endpoint corresponde a una Lambda independiente.
- Todas las Lambdas deben desplegarse mediante **Serverless Framework v3**.
- La base de datos debe ser **PostgreSQL sobre RDS**.
- Las Lambdas deben conectarse mediante **RDS Proxy** y nunca directamente a RDS.
- Redis debe implementarse mediante **ElastiCache**.
- La observabilidad debe utilizar **CloudWatch, Lambda Insights y X-Ray**.
- Los PDFs deben generarse en memoria y retornarse directamente.
- No introducir servicios externos que alteren la comparabilidad experimental.

### 4.4 Restricciones de alcance

- No implementar funcionalidades fuera del checklist.
- No agregar Lambdas adicionales.
- No sustituir AWS por otro proveedor cloud.
- No incorporar herramientas no contempladas sin aprobación previa.
- No crear estructuras distintas a las definidas en la Fase 0.

---

## 5. Reglas de Actualización del Checklist

### 5.1 Completar una tarea

```text
Antes:  - [ ] 4.1.1 Crear Lambda auth-register
Después: - [x] 4.1.1 Crear Lambda auth-register
```

### 5.2 Actualización de contadores

El checklist contiene:

```text
Total de tareas: 187
```

Fórmula:

```text
Progreso total = (completadas / 187) × 100
```

Actualizar:

- Completadas
- Pendientes
- Porcentaje global

Redondear a un decimal.

### 5.3 Estado de fases

- ⬜ Pendiente → ninguna tarea completada.
- 🔄 En progreso → al menos una tarea completada.
- ✅ Completada → todas las tareas completadas.

### 5.4 Resumen Final

Actualizar siempre la tabla resumen por fase cuando cambie el estado de una tarea.

---

## 6. Simplificaciones Autorizadas

### 6.1 Despliegues parciales de Lambdas

Durante desarrollo se permite:

```bash
serverless deploy function --function <nombre>
```

No es obligatorio desplegar toda la aplicación en cada cambio.

### 6.2 Desarrollo local

Se permite utilizar:

```bash
serverless offline
```

para validaciones locales previas al despliegue.

### 6.3 Warm Starts

Se permite reutilizar conexiones globales a:

- Sequelize
- Redis

para minimizar latencia en warm starts.

### 6.4 Costos controlados

El agente debe priorizar configuraciones compatibles con Free Tier y minimizar recursos innecesarios durante el desarrollo.

---

## 7. Formato Obligatorio de Reporte

Después de completar una tarea:

```text
Tarea completada:
[X.X.X] Nombre de la tarea

Evidencia:
- Archivo creado/modificado
- Comando ejecutado
- Resultado obtenido

Checklist actualizado:
- Completadas: N
- Pendientes: M
- Progreso: XX.X%

Siguiente tarea recomendada:
[X.X.X] Nombre de la siguiente tarea
```

---

## 8. Validación Experimental

Antes de considerar finalizada cualquier fase funcional:

- Validar equivalencia con el monolito.
- Validar equivalencia con microservicios.
- Confirmar que los endpoints mantienen el mismo comportamiento.
- Confirmar que las pruebas k6 producen resultados comparables.
- Verificar que las métricas experimentales puedan capturarse para la tesis.

---

## 9. Regla Fundamental

El objetivo principal no es únicamente desplegar una aplicación serverless funcional.

El objetivo es construir una implementación experimentalmente válida que permita comparar de forma objetiva:

1. Arquitectura Monolítica.
2. Arquitectura de Microservicios.
3. Arquitectura Serverless.

Cualquier decisión que comprometa la comparabilidad del experimento debe ser rechazada y reportada al usuario antes de continuar.
