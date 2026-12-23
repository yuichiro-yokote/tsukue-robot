// 選べる踊り。動きは Jasmine Coro が踊ったもの（G1 Moves、CC BY 4.0）。全身の動かし方は dancer.js、曲は music.js
// bpm と off（最初の拍までの秒）は、関節の速さの山から割り出した。box は踊る範囲の中心 [前, 左]、loops は繰り返す回数
export const DANCES = [
  { id: 'shuffle', file: 'J_Dance17_Shuffle', name: 'シャッフル', bpm: 110, off: .36, loops: 1, box: [-.2, -.1], mood: [0x35e0ff, 0xff4fd8, 0x9b7bff] },
  { id: 'hiphop', file: 'J_Dance5_Hype', name: 'ヒップホップ', bpm: 96, off: .28, loops: 1, box: [.2, .8], mood: [0xff5a3c, 0xffc53d, 0x6a5cff] },
  { id: 'salsa', file: 'J_Dance2_Salsa', name: 'サルサ', bpm: 177, off: .04, loops: 1, box: [-.15, .3], mood: [0xff3f5f, 0xffa52e, 0xffe27a] },
  { id: 'disco', file: 'J_ShortDance14_Disco', name: 'ディスコ', bpm: 132, off: .01, loops: 2, box: [.05, -.05], mood: [0xff6ad5, 0x7de2ff, 0xfff07a] },
  { id: 'broadway', file: 'J_Dance4_Broadway', name: 'ブロードウェイ', bpm: 147, off: .06, loops: 1, box: [-.1, 0], mood: [0xffd36a, 0xff7a4a, 0xfff0d0] },
  { id: 'nineties', file: 'J_ShortDance15_Nineties', name: '90年代', bpm: 92, off: .04, loops: 2, box: [-.05, .1], mood: [0x54ffb0, 0xb48cff, 0xffe14a] },
  { id: 'party', file: 'J_Dance7_Party', name: 'パーティー', bpm: 112, off: .24, loops: 1, box: [.05, .55], mood: [0xff7bb0, 0x58c8ff, 0x9dff7a] },
  { id: 'jazz', file: 'J_ShortDance16_JazzWalk', name: 'ジャズウォーク', bpm: 120, off: .37, loops: 2, box: [.15, .75], mood: [0x7fb4ff, 0xffb86a, 0xc9a0ff] },
];
