# Ingeniería de activos Web 3D: Three.js × Blender pipeline de cadena completa - Listados de código

[English](README.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | [Deutsch](README.de.md) | Español

## Sobre este libro

«Ingeniería de activos Web 3D» (subtítulo: Three.js × Blender pipeline de cadena completa) aborda el tramo de la producción Web 3D que la mayoría de los manuales pasa por alto: los pasos de ingeniería entre el software de modelado y el navegador. El retrabajo en paneles de gemelos digitales, configuradores de comercio electrónico y proyectos de BIM en la web rara vez está en el código de renderizado; suele estar en la fase de activos: sistemas de coordenadas desalineados, texturas perdidas, recuentos de caras por encima del límite y modelos generados por IA que entran en la escena con caras rotas. Todos estos problemas comparten un rasgo: no se resuelven aprendiendo unas cuantas API de renderizado más. El libro toma como hilo conductor la cadena completa —capa de modelado → pipeline de activos con IA → capa de intercambio de activos → capa de renderizado e interacción → entrega con controles de calidad en CI—, recorre toda la cadena en cinco volúmenes y 30 capítulos, y convierte las líneas rojas de calidad, los SOP de resolución de problemas y las compuertas de admisión de activos con IA en listas de verificación y scripts reutilizables.

Cobertura: modelado y generación procedural (Blender, Geometry Nodes, CadQuery), alineación de sistemas de coordenadas y unidades, la especificación de intercambio glTF/USD con pipelines de compresión Draco/KTX2, líneas rojas de calidad y comprobaciones automáticas, cinco capítulos dedicados a IA (cadenas de herramientas de imagen a 3D, refinamiento y horneado con IA, fotogrametría y 3DGS, texturas generativas y rigging automático, desarrollo asistido por LLM), animación esquelética y shaders, el pipeline de renderizado WebGPU, batching con instancias y presupuestos de memoria para LOD, y cierra con cuatro casos prácticos listos para producción: un configurador de cabina inteligente, un generador de terrenos ecológicos, un pipeline de control de calidad de activos con IA y una consola ligera de gemelo digital.

Perfil del lector: ingenieros con base en frontend o programación que quieran entrar en visualización 3D / gemelos digitales (sobre todo de nivel inicial a intermedio), y equipos 3D que ya usan herramientas de imagen a 3D y texturas generativas y necesitan establecer estándares de admisión para activos generados por IA. El lector debe poder leer código TypeScript y tener experiencia básica con la línea de comandos; no se requiere experiencia en modelado 3D: el uso de Blender y CadQuery se explica en el libro según haga falta.

## Características del libro

- Toda la cadena en un solo volumen: modelado → pipeline de activos con IA → intercambio de activos → renderizado e interacción → entrega con controles de calidad en CI; cinco volúmenes y 30 capítulos encadenados, con terminología y convenciones coherentes de principio a fin, sin necesidad de contrastar tres materiales distintos.
- Cinco capítulos dedicados a IA cubren un pipeline completo de IA: cadenas de imagen a 3D, refinamiento y horneado con IA, fotogrametría y 3DGS, texturas y animación con IA, desarrollo asistido por LLM; los activos generados por IA se corrigen mediante un pipeline estándar hasta superar el control de calidad y quedar admitidos, en lugar de entrar directamente en la escena recién generados.
- Tres cosas que los tutoriales de API no te dan, resueltas como scripts: una lista de verificación de líneas rojas de calidad de activos, un SOP de resolución de problemas y una compuerta de CI para la admisión de activos con IA; los scripts se entregan en un repositorio independiente, admiten modo de comprobación y convenciones de códigos de salida, y se integran directamente en el CI del equipo.
- Cada capítulo cierra con un proyecto ejecutable: cada capítulo tiene un entregable ejecutable claro; los cuatro casos prácticos (configurador de cabina, generador de terrenos, pipeline de control de calidad con IA y consola de gemelo digital) son proyectos independientes listos para producción.
- Versiones fijadas elemento por elemento con pruebas reales: las API del libro toman three@0.187.0 como base, y las versiones de dependencias siguen el version-lock.json del repositorio de ejemplo y se prueban y registran una por una; el contenido de WebGPU se marca como experimental y en cada punto se da una ruta de retorno a WebGLRenderer.
- Proyectos de verificación por capítulo incluidos con el libro: el repositorio de ejemplo principal organiza los proyectos por capítulo en lab/chNN/, y cada proyecto es ejecutable de forma independiente.

## Repositorios de ejemplo

| Repositorio | Descripción |
| :--- | :--- |
| web3d-engineering-book   | Repositorio de ejemplo principal: proyectos ejecutables por capítulo (lab/chNN/) y cuatro casos prácticos; cada proyecto es ejecutable de forma independiente |
| asset-pipeline-scripts   | Repositorio de scripts del pipeline de activos: comprobaciones de líneas rojas de calidad, pipelines de compresión glTF, procesamiento por lotes y otros scripts; biblioteca independiente, integrable directamente en el CI del equipo |

> Errata y comentarios: https://github.com/zcqiand/web3d-engineering-book/issues

## Sobre los listados de código

Todos los listados de código del libro están recopilados en este directorio y corresponden a los bloques de título "代码清单 N-M" (Listado N-M) del manuscrito.

### Entorno de ejecución

```bash
# Base de renderizado: three@0.187.0 (npm); compilación: vite@8.4.1; lenguaje: TypeScript 7.0.2
# Procesamiento de activos: @gltf-transform/core@4.5.1 (functions/cli en la misma familia de versiones); codificador Draco draco3dgltf@1.5.9; codificador meshopt meshoptimizer@1.3.0; transcodificador KTX2 KTX-Software 4.4.2
# Modelado y CAD: Blender 5.2 LTS (Python 3.13 integrado); CadQuery 2.8.0 (pip)
# Los requisitos de instalación de Node.js y Python se rigen por el package.json y el README de cada proyecto del repositorio; la lista completa de versiones fijadas está en version-lock.json del repositorio de ejemplo principal

# Clonar el repositorio de ejemplo principal
git clone https://github.com/zcqiand/web3d-engineering-book.git
cd web3d-engineering-book

# Los proyectos por capítulo se organizan en lab/chNN/ y se ejecutan cada uno por separado; tras entrar en el directorio del proyecto correspondiente:
npm install
npm run dev

# Repositorio de scripts del pipeline de activos (opcional, instalación independiente)
git clone https://github.com/zcqiand/asset-pipeline-scripts.git
cd asset-pipeline-scripts
# Instalar según el README del repositorio (las dependencias de npm y pip son independientes entre sí)
```

### Estructura de directorios

```
src/
├── 代码清单1-* … 代码清单29-*   # Capítulos 1-29, 110 archivos de listado en total (nombrados 「代码清单N-M_ 描述.扩展名」)
└── extracted_code_manifest.json   # Índice de todos los listados (title/lang/chapter_file/line/extracted_file/source)
```
