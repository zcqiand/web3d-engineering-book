# Web 3D アセットエンジニアリング：Three.js × Blender 全チェーンパイプライン - コードリスト

[English](README.md) | 日本語 | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | [Deutsch](README.de.md) | [Español](README.es.md)

## 本書について

『Web 3D アセットエンジニアリング』（副題：Three.js × Blender 全チェーンパイプライン）は、Web 3D 制作のうち多くの教科書が飛ばしてしまう区間——アセットがモデリングソフトからブラウザに届くまでのエンジニアリング工程——を扱います。デジタルツインの大画面、EC コンフィギュレーター、BIM の Web 化といったプロジェクトの手戻りは、その多くがレンダリングコードではなくアセット工程で起きます。座標系のずれ、テクスチャの欠落、ポリゴン数の超過、AI 生成モデルが破面を抱えたままシーンに入ってくる——といった問題です。これらの問題に共通するのは、レンダリング API をいくつか覚えただけでは解決できないという点です。本書は「モデリング層 → AI アセットパイプライン → アセット交換層 → レンダリング・インタラクション層 → CI 品質ゲート納品」という全チェーンを主軸とし、5 巻 30 章でチェーン全体をたどりながら、品質レッドライン、トラブルシューティング SOP、AI アセット受入ゲートを、再利用可能なチェックリストとスクリプトとして形にします。

網羅範囲：モデリングとプロシージャル生成（Blender、Geometry Nodes、CadQuery）、座標系と単位の整合、glTF/USD アセット交換仕様と Draco/KTX2 圧縮パイプライン、品質レッドラインと自動検査、AI 専用の 5 章（画像から 3D へのツールチェーン、AI リファインとベイク、フォトグラメトリーと 3DGS、生成テクスチャと自動リギング、LLM 支援開発）、スケルタルアニメーションとシェーダー、WebGPU レンダリングパイプライン、インスタンシングによるバッチ統合と LOD メモリ予算。そして最後に、公開可能な 4 つの実践ケース——スマートキャビンコンフィギュレーター、生態地形ジェネレーター、AI アセット品質検査パイプライン、軽量デジタルツインコンソール——で締めくくります。

読者像：フロントエンドまたはプログラミングの基礎があり、3D 可視化／デジタルツインの分野に進みたいエンジニア（初中級が中心）、および画像から 3D へのツールや生成テクスチャなどをすでに使っていて、AI 生成アセットの受入基準を整備したい 3D チームです。読者には TypeScript コードが読めることと、基本的なコマンドライン操作の経験を求めます。3D モデリングの経験は不要で、Blender と CadQuery の使い方は本書の中で必要に応じて解説します。

## 本書の特徴

- 全チェーンを一冊で：モデリング → AI アセットパイプライン → アセット交換 → レンダリング・インタラクション → CI 品質ゲート納品。5 巻 30 章が相互につながり、用語と仕様が前後で一貫しているため、3 つの資料を行き来して照らし合わせる必要はありません。
- AI 専用の 5 章で AI パイプライン全体を網羅：画像から 3D へのツールチェーン、AI リファインとベイク、フォトグラメトリーと 3DGS、AI テクスチャとアニメーション、LLM 支援開発——AI 生成アセットは生成後そのままシーンに入れるのではなく、標準パイプラインで品質ゲートを通過するまで仕上げてから受け入れます。
- API チュートリアルでは教えてくれない 3 点をスクリプト化：アセット品質レッドラインのチェックリスト、トラブルシューティング SOP、AI アセット受入の CI ゲート。スクリプトは独立したリポジトリで納品し、チェックモードと終了コード規約に対応、チームの CI にそのまま組み込めます。
- 各章は実行可能なプロジェクトで締めくくります：各章に明確な実行可能な成果物があり、4 つの実践ケース（キャビンコンフィギュレーター、地形ジェネレーター、AI 品質検査パイプライン、デジタルツインコンソール）はいずれも独立して公開可能なプロジェクトです。
- バージョンは項目ごとに実測して固定：全書の API は three@0.187.0 を基準とし、依存バージョンは同梱リポジトリの version-lock.json に従って項目ごとに実測・記録します。WebGPU 関連は実験的と明記し、各所で WebGLRenderer へのフォールバック経路を示します。
- 章レベルの検証プロジェクトを同梱：主サンプルリポジトリは lab/chNN/ ディレクトリで章レベルのプロジェクトを整理し、各プロジェクトは独立して実行できます。

## ケースリポジトリ

| リポジトリ名 | 説明 |
| :--- | :--- |
| w3d-asset-pipeline       | ケースリポジトリ 1：アセットパイプラインと品質検査のケース（check_alignment / compress-pipeline / asset-check / quality-gate / build-pipeline、第 8/9/11/27/29 章に紐づけ）、独立した凍結版として配布（https://github.com/zcqiand/w3d-asset-pipeline） |
| w3d-cabin-configurator   | ケースリポジトリ 2：スマートキャビンコンフィギュレーター（第 25 章）、Three.js + Fastify、独立した凍結版として配布（https://github.com/zcqiand/w3d-cabin-configurator） |
| w3d-terrain-generator    | ケースリポジトリ 3：生態地形ジェネレーター（第 26 章）、独立した凍結版として配布（https://github.com/zcqiand/w3d-terrain-generator） |
| w3d-digital-twin         | ケースリポジトリ 4：軽量デジタルツインコンソール（第 28 章）、独立した凍結版として配布（https://github.com/zcqiand/w3d-digital-twin） |
| web3d-engineering-book   | 随書プロジェクトリポジトリ：全書の章レベル lab 教学プロジェクト（lab/chNN/）、各プロジェクトは独立して実行可能（https://github.com/zcqiand/web3d-engineering-book） |

> 正誤表とフィードバック：https://github.com/zcqiand/web3d-engineering-book/issues

## コードリストについて

本書のすべてのコードリストは本ディレクトリに収録されており、原稿中の「代码清单 N-M」の見出しブロックに対応しています。

### 実行環境

```bash
# レンダリング基準：three@0.187.0（npm）。ビルド：vite@8.4.1。言語：TypeScript 7.0.2
# アセット処理：@gltf-transform/core@4.5.1（functions/cli も同じバージョン系列）。Draco エンコーダー draco3dgltf@1.5.9。meshopt エンコーダー meshoptimizer@1.3.0。KTX2 トランスコードツール KTX-Software 4.4.2
# モデリングと CAD：Blender 5.2 LTS（同梱 Python 3.13）。CadQuery 2.8.0（pip）
# Node.js と Python のインストール要件は、リポジトリ内各プロジェクトの package.json と README に従ってください。固定バージョンの全一覧は主サンプルリポジトリの version-lock.json を参照

# 主サンプルリポジトリをクローン
git clone https://github.com/zcqiand/web3d-engineering-book.git
cd web3d-engineering-book

# 章レベルのプロジェクトは lab/chNN/ ディレクトリで整理され、それぞれ独立して実行します。該当するプロジェクトのディレクトリに移動してから：
npm install
npm run dev

# ケースリポジトリ（必要に応じてクローン、各リポジトリとも同様。w3d-asset-pipeline：https://github.com/zcqiand/w3d-asset-pipeline）
git clone https://github.com/zcqiand/w3d-terrain-generator.git
cd w3d-terrain-generator
# リポジトリ内の README に従ってインストール（npm 側と pip 側の依存は互いに独立）
```

### ディレクトリ構造

```
src/
├── 代码清单1-* … 代码清单29-*   # 第 1〜29 章、計 113 個のリストファイル（命名は「代码清单N-M_ 描述.扩展名」）
└── extracted_code_manifest.json   # 全リストのインデックス（title/lang/chapter_file/line/extracted_file/source）
```
