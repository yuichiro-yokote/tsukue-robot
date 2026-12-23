# 使った素材とライセンス

## 客車の3Dモデル

- 作品：[1930s Train Cabin](https://sketchfab.com/3d-models/1930s-train-cabin-2f109ba713fe455b959e4d79676b5c2d)
- 作者：[thomas.rynne](https://sketchfab.com/thomas.rynne)
- ライセンス：[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- 変更した点：個室を横に連ねて廊下にした。画像を縮小し、形を軽くした。カメラ、地図、時計、窓の外の写真を外し、壁の絵と世界地図を板目で塗りつぶした。床、屋根、車輪、窓の外の景色を足した
- 場所：`assets/train/`

This work is based on "1930s Train Cabin" (https://sketchfab.com/3d-models/1930s-train-cabin-2f109ba713fe455b959e4d79676b5c2d) by thomas.rynne (https://sketchfab.com/thomas.rynne) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)

## 無人島の3Dモデル

- 作品：[Tropical Island](https://sketchfab.com/3d-models/tropical-island-f91862f8c38b481aa19edccac851eefb)
- 作者：[Elin](https://sketchfab.com/ElinHohler)
- ライセンス：[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- 変更した点：空と海を外し、画像を縮小した。歩けるように砂浜の傾きを約4分の1にし、岩や木もその分だけ上下へずらした。葉の揺れは付け直した。空、海、足あと、瓶はこの作品で作ったもの
- 場所：`assets/island/`

This work is based on "Tropical Island" (https://sketchfab.com/3d-models/tropical-island-f91862f8c38b481aa19edccac851eefb) by Elin (https://sketchfab.com/ElinHohler) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)

## ロボットの形

- 作品：[MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie) の `unitree_g1`（版 `98a70c569c4c1b6da467a20012f766ee1f8dc521`）
- 作者：Unitree Robotics
- ライセンス：BSD 3-Clause（[全文](licenses/unitree_g1-LICENSE.txt)）
- 変更した点：見た目用の形を軽くして1つにまとめ、関節の駆動を足した。帽子、制服、ぜんまい、頭の光はこの作品で作ったもの
- 場所：`assets/robot/g1.json`、`assets/robot/g1-mesh.bin`、`assets/robot/g1-lite.bin`（乗客用に、さらに軽くしたもの）

## 四足ロボットの形

- 作品：[MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie) の `unitree_go2`
- 作者：Unitree Robotics
- ライセンス：BSD 3-Clause（[全文](licenses/unitree_go2-LICENSE.txt)）
- 変更した点：見た目用の形を軽くして1つにまとめ、製品名の文字の部品を外した。紺の胴着と首輪はこの作品で作ったもの。歩き方もこの作品で書いた演出で、学習済みポリシーは使っていない
- 場所：`assets/robot/go2.json`、`assets/robot/go2-mesh.bin`

## 踊り

- 作品：[G1 Moves: Motion Capture Dataset for the Unitree G1 Humanoid Robot](https://huggingface.co/datasets/exptech/g1-moves)（版 `9ed267dcd6d1938e31eb4068dfead483b76f817c`）
- 作者：Mitch Chaiet（Experiential Technologies）、踊り Jasmine Coro
- ライセンス：[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- 使ったもの：`J_Dance2_Salsa`、`J_Dance4_Broadway`、`J_Dance5_Hype`、`J_Dance7_Party`、`J_Dance17_Shuffle`、`J_ShortDance14_Disco`、`J_ShortDance15_Nineties`、`J_ShortDance16_JazzWalk` の、動きの記録と学習済みポリシー
- 変更した点：動きと重みを16ビットの整数に縮め、独自の並びのファイルに書き直した。学習し直していない。曲名と日本語の名前は、この作品で付けた
- 場所：`assets/dance/`

曲は、この作品のために書いた音の並びをブラウザで鳴らしています。録音や既存の曲は使っていません。

## 歩行ポリシー

- 作品：[unitree_rl_lab](https://github.com/unitreerobotics/unitree_rl_lab) の G1 29自由度 velocity/v0（版 `4960b84732b0c2ec593dccbfe963fda1bcd7b1e3`）
- 作者：Unitree Robotics
- ライセンス：Apache License 2.0（[全文](licenses/unitree_rl_lab-LICENSE.txt)）
- 変更した点：ONNX形式から重みを取り出し、独自の並びのファイルに書き直した。重みの値は学習し直していない
- 場所：`assets/robot/walk.bin`

## 今は使っていない素材

以前に試した机の舞台のものです。ファイルは残しています。

- 小物と模様：[Poly Haven](https://polyhaven.com/) の Alarm Clock 01（James Ray Cock、Yann Kervran）、Baseball 01（Rico Cilliers）、Desk Lamp Arm 01（Kuutti Siitonen、Yann Kervran）、Oak Veneer 01（Jenelle van Heerden）、Tatami Mat（Charlotte Baglioni）。[CC0](https://creativecommons.org/publicdomain/zero/1.0/)。場所：`assets/models/`、`assets/tex/`
- 書体：[Klee One](https://github.com/fontworks-fonts/Klee) SemiBold 1.100（The Klee Project Authors）。SIL Open Font License 1.1（[全文](licenses/KleeOne-OFL.txt)）。使う文字だけを取り出した。場所：`assets/klee-subset.woff2`

## ライブラリ

- [MuJoCo](https://github.com/google-deepmind/mujoco) 4.2.0（DeepMind、Apache License 2.0。[本文](LICENSE)と同じ条件）：`vendor/mujoco/`
- [three.js](https://github.com/mrdoob/three.js) 0.188.0（three.js authors、MIT。[全文](vendor/three/LICENSE)）：`vendor/three/`

形を軽くする作業には [meshoptimizer](https://github.com/zeux/meshoptimizer)（Arseny Kapoulkine、MIT）を使いました。公開しているファイルには含まれていません。

## 参考にしたもの

[pushbot](https://github.com/xSurus/pushbot)（xSurus、MIT）を、ブラウザで G1 を動かす例として読みました。コードは写していません。

## 商標について

Unitree、G1、Go2 は Unitree Robotics の商標または製品名です。この作品は同社とは関係がなく、承認や後援を受けたものでもありません。
