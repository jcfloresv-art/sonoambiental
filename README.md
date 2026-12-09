# SONOAMBIENTAL

Aplicación web estática para registrar, analizar e informar mediciones de ruido ambiental. Está desarrollada únicamente con **HTML, CSS y JavaScript**. No utiliza Python, Streamlit, Node.js ni un servidor propio.

## Archivos

- `index.html`: estructura de la aplicación.
- `styles.css`: estilos e interfaz adaptable.
- `app.js`: almacenamiento local, cálculos, estadística y generación del informe.
- `plantilla_mediciones.csv`: encabezados para organizar datos fuera de la aplicación.

## Ejecutar localmente

1. Descarga y descomprime la carpeta.
2. Abre `index.html` con Chrome, Edge o Firefox.
3. No requiere instalación ni conexión a un backend.

Para publicar en GitHub Pages:

1. Crea un repositorio público en GitHub.
2. Sube `index.html`, `styles.css`, `app.js` y `plantilla_mediciones.csv` a la raíz del repositorio.
3. Entra a **Settings → Pages**.
4. En **Build and deployment**, selecciona **Deploy from a branch**.
5. Selecciona la rama `main` y la carpeta `/ (root)`, luego guarda.
6. GitHub Pages publicará el sitio en una URL similar a `https://USUARIO.github.io/NOMBRE-REPOSITORIO/`.

## Funciones incluidas

- Datos generales del monitoreo y responsable.
- Datos de sonómetro y calibrador acústico, certificados y fechas de vigencia declaradas.
- Registro por medición: código de estación, zonificación, horario, fecha, hora, duración, coordenadas UTM, datum, LAeqT, Lmax, Lmin, L10, L50, L90 y ruido de fondo.
- Condiciones meteorológicas por registro.
- Almacenamiento local en el navegador (`localStorage`).
- Exportación de mediciones a CSV y copia de seguridad/restauración en JSON.
- Promedio energético de LAeqT ponderado por duración:
  `LAeq,energético = 10 log10(Σ(ti × 10^(Li/10)) / Σti)`
- Estadística descriptiva por estación + zonificación + horario.
- ANOVA de un factor y Kruskal–Wallis sobre observaciones individuales de LAeqT, cuando existen al menos dos grupos con dos o más mediciones cada uno.
- Comparación del promedio energético de LAeqT con los valores ECA del D.S. N.º 085-2003-PCM.
- Generación de informe imprimible y guardado como PDF desde el navegador.

## Criterios y límites técnicos

1. La comparación con el ECA se realiza solo con LAeqT. Lmax, Lmin, L10, L50, L90 y ruido de fondo se presentan como indicadores complementarios.
2. Valores ECA incorporados (dBA):
   - Protección especial: 50 diurno / 40 nocturno.
   - Residencial: 60 diurno / 50 nocturno.
   - Comercial: 70 diurno / 60 nocturno.
   - Industrial: 80 diurno / 70 nocturno.
3. Horario diurno: 07:01 a 22:00. Horario nocturno: 22:01 a 07:00 del día siguiente.
4. El promedio energético se pondera por duración. Si no se dispone de la duración real, se conserva el valor predeterminado de 15 minutos; cámbialo por la duración real de cada medición.
5. ANOVA y Kruskal–Wallis se ejecutan sobre las mediciones individuales de LAeqT en dB. ANOVA requiere independencia, normalidad aproximada y homogeneidad de varianzas. Kruskal–Wallis requiere independencia. Son pruebas globales; esta versión no incluye comparaciones post hoc.
6. El estado de los certificados se determina por la fecha de vigencia que introduce el usuario. La aplicación no verifica la autenticidad, trazabilidad ni el alcance del certificado.
7. La aplicación guarda datos solo en el navegador y dispositivo donde se utiliza. Exporta JSON para respaldo. No uses el mismo navegador en modo privado para datos que deban conservarse.
8. Esta herramienta es de apoyo técnico. El usuario debe validar los datos, el diseño de muestreo, la zonificación oficial, el procedimiento de medición y los requisitos aplicables antes de emitir un informe.

## Marco legal

Decreto Supremo N.º 085-2003-PCM, Reglamento de Estándares Nacionales de Calidad Ambiental para Ruido. Fuente oficial: https://www.gob.pe/institucion/pcm/normas-legales/3115975-085-2003-pcm
