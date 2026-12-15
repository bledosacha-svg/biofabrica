# Pruebas automáticas de la app

Estas pruebas abren `index.html` en un navegador simulado (jsdom), con una base de datos simulada en memoria, y revisan que los cambios funcionen. No se conectan a la base real ni escriben en ella.

## Qué revisan

- `t-inicio.js`: inicio de sesión con PIN y lista de responsables.
- `t-frutos.js`: cosecha de fruto seco, colores del mapa y punto café.
- `t-siembra.js`: siembra ligada al lote de vivero y cuadre vivero–campo.
- `t-auditoria.js`: descarga de la auditoría para Excel.
- `t-estado.js`: fecha real del cambio de estado (por ejemplo, cuándo murió la planta).
- `t-nombre.js`: una persona que no está en la lista escribe su nombre y crea su PIN.
- `t-perdido.js`: registrar un lote perdido (fecha real, etapa, causa) sin que el lote desaparezca, y deshacerlo.
- `t-eficiencia.js`: panel de Inicio «Dónde se pierden las plantas»: entraron y salieron por etapa, por clon y por lote, con filtro por mes.

## Cómo correrlas

1. Instale Node.js 18 o más reciente.
2. Copie en esta carpeta un respaldo JSON de la base (el archivo que genera la app en Respaldos) con el nombre `respaldo.json`, o indique su ruta con la variable `RESPALDO`. El respaldo no se guarda en el repositorio, porque el repositorio es público.
3. En esta carpeta ejecute:

```
npm install
npm run pruebas
```

El resultado termina con el número de pruebas correctas y fallidas.
