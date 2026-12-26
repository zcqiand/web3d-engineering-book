# Web 3D Asset Engineering: Three.js × Blender Full-Chain-Pipeline – Codelistings

[English](README.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | Deutsch | [Español](README.es.md)

## Über dieses Buch

„Web 3D Asset Engineering“ (Untertitel: Three.js × Blender Full-Chain-Pipeline) widmet sich dem Abschnitt der Web-3D-Produktion, den die meisten Lehrbücher überspringen: den Engineering-Schritten zwischen der Modellierungssoftware und dem Browser. Nacharbeit bei Digital-Twin-Dashboards, E-Commerce-Konfiguratoren und BIM-Webanwendungen entsteht meist nicht im Rendering-Code, sondern in der Asset-Phase – verschobene Koordinatensysteme, fehlende Texturen, überschrittene Polygonbudgets, KI-generierte Modelle, die mit offenen Flächen direkt in die Szene gelangen. Diese Probleme haben eines gemeinsam: Sie lassen sich nicht lösen, indem man ein paar weitere Rendering-APIs lernt. Das Buch nimmt die gesamte Kette von der Modellierungsschicht → KI-Asset-Pipeline → Asset-Austauschschicht → Rendering- und Interaktionsschicht → CI-Qualitätsgate-Auslieferung als roten Faden, durchläuft die Kette in fünf Bänden mit 30 Kapiteln und übersetzt Qualitäts-Redlines, Fehlerbehebungs-SOPs und Aufnahmegates für KI-Assets in wiederverwendbare Checklisten und Skripte.

Abgedeckt werden: Modellierung und prozedurale Generierung (Blender, Geometry Nodes, CadQuery), Ausrichtung von Koordinatensystemen und Einheiten, die glTF/USD-Austauschspezifikation mit Draco/KTX2-Kompressionspipelines, Qualitäts-Redlines und automatisierte Prüfungen, fünf eigene KI-Kapitel (Image-to-3D-Toolchains, KI-Verfeinerung und Baking, Photogrammetrie und 3DGS, generative Texturen und Auto-Rigging, LLM-gestützte Entwicklung), Skelettanimation und Shader, die WebGPU-Rendering-Pipeline, Instancing-Batching und LOD-Speicherbudgets – und schließt mit vier produktionsreifen Praxisbeispielen ab: einem Smart-Cabin-Konfigurator, einem Generator für ökologische Gelände, einer KI-Asset-Qualitätsprüfungspipeline und einer leichtgewichtigen Digital-Twin-Konsole.

Zielgruppe: Ingenieure mit Frontend- oder Programmierkenntnissen, die in die 3D-Visualisierung bzw. Digital Twins einsteigen möchten (überwiegend Einsteiger bis Fortgeschrittene), sowie 3D-Teams, die bereits Image-to-3D- und generative Texturwerkzeuge einsetzen und Aufnahmestandards für KI-generierte Assets brauchen. Leser sollten TypeScript-Code lesen können und grundlegende Erfahrung mit der Kommandozeile haben; 3D-Modellierungskenntnisse sind nicht erforderlich – der Umgang mit Blender und CadQuery wird im Buch bei Bedarf erklärt.

## Merkmale dieses Buchs

- Die ganze Kette in einem Band: Modellierung → KI-Asset-Pipeline → Asset-Austausch → Rendering und Interaktion → CI-Qualitätsgate-Auslieferung; fünf Bände mit 30 Kapiteln greifen ineinander, Terminologie und Konventionen bleiben durchgängig konsistent, sodass kein Quervergleich zwischen drei Materialien nötig ist.
- Fünf eigene KI-Kapitel decken eine vollständige KI-Pipeline ab: Image-to-3D-Toolchains, KI-Verfeinerung und Baking, Photogrammetrie und 3DGS, KI-Texturen und Animation, LLM-gestützte Entwicklung – KI-generierte Assets werden über eine Standardpipeline so lange nachbearbeitet, bis sie das Qualitätsgate bestehen und aufgenommen werden, statt nach der Generierung direkt in die Szene zu gehen.
- Drei Dinge, die API-Tutorials nicht liefern, als Skripte: eine Checkliste der Asset-Qualitäts-Redlines, ein Fehlerbehebungs-SOP und ein CI-Gate für die Aufnahme von KI-Assets; die Skripte werden in einem eigenständigen Repository ausgeliefert, unterstützen den Prüfmodus und Exit-Code-Konventionen und lassen sich direkt in die Team-CI einbinden.
- Jedes Kapitel endet mit einem lauffähigen Projekt: Jedes Kapitel hat ein klares lauffähiges Ergebnis; die vier Praxisbeispiele (Cabin-Konfigurator, Geländegenerator, KI-Qualitätsprüfungspipeline, Digital-Twin-Konsole) sind jeweils eigenständige, produktionsreife Projekte.
- Versionen Punkt für Punkt praktisch fixiert: Die APIs im Buch basieren auf three@0.187.0, Abhängigkeitsversionen richten sich nach der version-lock.json im Begleit-Repository und werden Punkt für Punkt getestet und festgehalten; WebGPU-Inhalte sind als experimentell gekennzeichnet, mit jeweils einem Rückfallpfad auf WebGLRenderer.
- Kapitelgenaue Verifikationsprojekte im Lieferumfang: Das Hauptbeispiel-Repository gliedert die Kapitelprojekte unter lab/chNN/, jedes Projekt ist eigenständig lauffähig.

## Fall-Repositories

| Repository | Beschreibung |
| :--- | :--- |
| w3d-asset-pipeline       | Fall-Repository 1: Asset-Pipeline und Qualitätsprüfung (check_alignment / compress-pipeline / asset-check / quality-gate / build-pipeline, gebunden an die Kapitel 8/9/11/27/29), als eigenständige eingefrorene Version ausgeliefert (https://github.com/zcqiand/w3d-asset-pipeline) |
| w3d-cabin-configurator   | Fall-Repository 2: intelligenter Kabinen-Konfigurator (Kapitel 25), Three.js + Fastify, als eigenständige eingefrorene Version ausgeliefert (https://github.com/zcqiand/w3d-cabin-configurator) |
| w3d-terrain-generator    | Fall-Repository 3: ökologischer Terrain-Generator (Kapitel 26), als eigenständige eingefrorene Version ausgeliefert (https://github.com/zcqiand/w3d-terrain-generator) |
| w3d-digital-twin         | Fall-Repository 4: schlanke Digital-Twin-Konsole (Kapitel 28), als eigenständige eingefrorene Version ausgeliefert (https://github.com/zcqiand/w3d-digital-twin) |
| web3d-engineering-book   | Buchprojekt-Repository: kapitelweite Lab-Lehrprojekte (lab/chNN/), jedes Projekt ist eigenständig lauffähig (https://github.com/zcqiand/web3d-engineering-book) |

> Errata und Feedback: https://github.com/zcqiand/web3d-engineering-book/issues

## Zu den Codelistings

Alle Codelistings des Buchs sind in diesem Verzeichnis gesammelt und entsprechen den "代码清单 N-M" (Listing N-M)-Titelblöcken im Manuskript.

### Laufzeitumgebung

```bash
# Rendering-Basis: three@0.187.0 (npm); Build: vite@8.4.1; Sprache: TypeScript 7.0.2
# Asset-Verarbeitung: @gltf-transform/core@4.5.1 (functions/cli in derselben Versionsfamilie); Draco-Encoder draco3dgltf@1.5.9; meshopt-Encoder meshoptimizer@1.3.0; KTX2-Transcoder KTX-Software 4.4.2
# Modellierung und CAD: Blender 5.2 LTS (integriertes Python 3.13); CadQuery 2.8.0 (pip)
# Die Installationsanforderungen für Node.js und Python richten sich nach package.json und README der einzelnen Projekte im Repository; die vollständige Liste der fixierten Versionen steht in der version-lock.json des Hauptbeispiel-Repositories

# Hauptbeispiel-Repository klonen
git clone https://github.com/zcqiand/web3d-engineering-book.git
cd web3d-engineering-book

# Kapitelprojekte sind unter lab/chNN/ organisiert und laufen jeweils eigenständig; nach dem Wechsel in das jeweilige Projektverzeichnis:
npm install
npm run dev

# Fall-Repositories (bei Bedarf klonen, gilt für jedes Repository; w3d-asset-pipeline: https://github.com/zcqiand/w3d-asset-pipeline)
git clone https://github.com/zcqiand/w3d-terrain-generator.git
cd w3d-terrain-generator
# Installation gemäß README im Repository (npm- und pip-Abhängigkeiten sind voneinander unabhängig)
```

### Verzeichnisstruktur

```
src/
├── 代码清单1-* … 代码清单29-*   # Kapitel 1–29, insgesamt 113 Listing-Dateien (Benennung 「代码清单N-M_ 描述.扩展名」)
└── extracted_code_manifest.json   # Index aller Listings (title/lang/chapter_file/line/extracted_file/source)
```
