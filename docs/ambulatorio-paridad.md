# Servicios ambulatorios: criterio de paridad

Hospitalización es la referencia de interfaz y flujo. El prototipo ambulatorio actual no es la interfaz definitiva. No modificar Hospitalización ni habilitar el acceso público sin autorización.

## Requisitos de aceptación

- Misma identidad visual, navegación, ayudas, edición y experiencia de guardado y recuperación.
- Reutilizar componentes compatibles de selección de estudio, datos organizativos, resultados, simulación, planificación y generación Word.
- Mantener motor ambulatorio independiente y adaptar exclusivamente las diferencias metodológicas documentadas (Word prevalece sobre PDF cuando discrepan).
- Planificación documental: medidas editables, importación de mejoras simuladas, medidas estandarizadas pertinentes, editor enriquecido y persistencia.
- No trasladar fórmulas, ratios ni umbrales de Hospitalización sin respaldo metodológico ambulatorio.
- Verificar equivalencia visual y funcional y ausencia de regresiones antes de publicar; Playwright aplazado por instrucción del usuario.

## Brechas actuales

Pantalla única simplificada, formularios incompletos, simulación parcial, planificación sin conexión a simulación ni persistencia, Word pendiente, validación metodológica y funcional pendiente.

## Independencia operativa

Cada modalidad permite crear, recuperar, cumplimentar, calcular, simular, planificar y generar su informe sin iniciar la otra. Datos, estados, motores y archivos aislados por modalidad. Compartir componentes visuales no implica compartir estados ni cálculos.
