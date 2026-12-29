# CLAUDE.md — PLO Pot Trainer

ポーカーディーラー向け「PLO（ポットリミット・オマハ）のポット計算」練習 Web アプリ。
開発は Claude Code で行う。作業前に必ず本ファイルと `docs/pot-limit-rules.md` を読むこと。

**現状**: 初期計画（Phase 1〜4）は完了し、公開して運用中。以後は既存アプリの改善・保守として扱う。

- 公開 URL: https://ryoosxx.github.io/plo-pot-trainer/
- リポジトリ: `ryoosxx/plo-pot-trainer`（`main` に push すると自動で公開される。§9）

---

## 1. プロダクト概要

- **利用者**: ポーカールームの現役ディーラー（本プロジェクトのオーナー）。実戦でのポット計算の速度と正確性を上げたい。
- **利用シーン**: 休憩中・出勤前にスマートフォンで 3〜10 分の反復ドリル。片手・親指操作。ホーム画面に追加してオフラインでも使う。
- **中核価値**: 「ポットは？」と聞かれた瞬間に **最大レイズ額（raise-to）** を即答できるようになること。
- **非目標**: ハンドの強さ判定、エクイティ計算、GTO 戦略、オンライン対戦、課金。

### 出題モード

| モード | 画面での名前 | 内容 |
|---|---|---|
| `max-raise` | ポットクイズ | 1 場面ずつ最大レイズ額を答える。**中核機能**。レベルあり |
| `sim` | 1ハンド通し | 1 ハンドをリバーまで進め、誰かが「ポット」と言うたびに答える。宣言した席は正解の額を出してハンドが続く |
| `triple` | 3倍の暗算 | 14〜99 の 3 倍（近道 `3 × C` の土台） |
| `chips` | チップ計算 | 山の合計額／最小枚数 |
| `review` | 復習 | 間違えた問題の解き直し。正解するとリストから消える |

- 1 問ごとの種類は `DrillMode`（上の 4 つ）、セッションの種類は `QuizMode`（＋ `review`）。
- 回答は **raise-to（合計額）のみ**。`answerType` は旧データとの互換のために残っているだけで、常に `raiseTo`。
- 旧「ポット総額カウント」「サイドポット」モードは廃止済み。`domain/sidePot.ts` とテストは残しているが、画面からは使っていない。

### 出題レベル（`max-raise` のみ）

| Lv | 内容 |
|---|---|
| 1 | プリフロップ、未レイズ。ヒーローは未投入の席 |
| 2 | プリフロップ、ヒーローが SB / BB |
| 3 | ストラドルあり（設定で「なし」にすると出題対象外、「シングル」ならダブルは出ない） |
| 4 | プリフロップでレイズ 2 回以上、ヒーロー投入済み |
| 5 | フロップ・ターン・リバー（リンプ／オープン／3bet ポットから進む） |
| 6 | アンティ、大きいレート、スタック上限による all-in |

レベルは「最小〜最大」の連続範囲で設定する。範囲内では、正答率が低い・解答が遅いレベルほど多く出る（`generator/weight.ts`）。

## 2. 技術スタック（変更禁止・追加は要相談）

| 項目 | 採用 |
|---|---|
| ビルド | Vite 7 |
| 言語 | TypeScript（`strict` + `noUncheckedIndexedAccess`、`any` 禁止） |
| UI | React 18（関数コンポーネント + Hooks のみ） |
| ルーティング | react-router-dom 7 の **HashRouter**（GitHub Pages で直リンクを開くため。BrowserRouter に戻さない） |
| スタイル | Tailwind CSS v3（独自 CSS は `src/index.css` の最小限のみ） |
| 状態管理 | zustand（グローバルは設定・統計・通知のみ。出題状態はローカル state） |
| テスト | Vitest + @testing-library/react |
| 永続化 | localStorage のみ（**バックエンド・DB・外部 API は使わない**） |
| PWA | vite-plugin-pwa（`autoUpdate`、オフライン動作） |
| デプロイ | GitHub Pages（GitHub Actions）。SSR 不使用 |

- 新しいパッケージは、追加前に理由を提示すること。
- UI ライブラリ（MUI, shadcn 等）とチャートライブラリは導入しない。素の Tailwind で作る。

### コマンド

```bash
npm run dev            # 開発サーバー
npm run test           # テスト 1 回実行
npm run typecheck
npm run lint
npm run build          # 型チェック + 本番ビルド
npm run format         # Prettier（docs / CLAUDE.md は対象外）
npm run offline-smoke  # 本番ビルドがオフラインで完走するか（先に build と preview。Chrome が必要）
```

## 3. アーキテクチャの鉄則

```
src/
  App.tsx appRoutes.tsx layout.tsx   # HashRouter、ルート定義、共通の枠と通知
  domain/            # 純粋 TypeScript。React・DOM・localStorage を import しない
    types.ts
    potLimit.ts      # ポットリミット計算の唯一の実装（analyze / diagnose）
    lastRaise.ts     # 直前のレイズ幅の更新（最小レイズ用）
    chips.ts triple.ts
    sidePot.ts       # 現在は画面から未使用
    generator/       # 問題生成（合法アクションのシミュレーションで作る）
      index.ts       # レベル別の生成（generateQuestion）
      hand.ts        # 1 ハンド通しの生成（generateHand）
      table.ts       # 卓の状態と、ポスト・コール・レイズ等の操作
      validate.ts    # 局面の自己チェック
      order.ts       # 行動順、次に行動する席
      replay.ts      # ログの再生、順に見せるコマ（revealFrames）
      hash.ts weight.ts rng.ts
  features/
    quiz/
      generate.ts        # 設定から問題を組み立てる。復習用の作り直しもここ
      useQuizSession.ts  # 進行・計時・記録（画面を持たない）
      QuizPage.tsx ResultPage.tsx
    home/ stats/ settings/ rules/   # rules は「計算のしかた」画面
  components/ui/     # 汎用の見た目部品（計算しない）
  store/             # zustand ストア、スキーマ、localStorage の読み書き
  lib/               # 文言、フォーマッタ、効果音、席名表示、URL 変換
  test/renderApp.tsx # 画面テスト用。実際のルートでアプリを開く
```

**絶対規則**

1. **計算式は `src/domain/potLimit.ts` にのみ書く。** コンポーネントや問題生成側で `pot * 2 + ...` のような
   再実装を書いた時点でバグ。必ず `analyze()` 等の domain の関数を呼ぶ。
   計算過程の表示（`Breakdown`）も、`PotLimitResult` の値を並べるだけにする。
2. `domain/` は副作用ゼロ・同期・決定的。乱数は `domain/generator/rng.ts` のシード付き RNG のみ使用（`Math.random()` 禁止）。
3. **金額はすべて整数（最小チップ単位 = 1）で保持する。** 浮動小数点で金額を扱わない。
4. 問題は「乱数で数字をでっち上げる」のではなく、**合法なアクション列をシミュレートして生成する**。
   生成した局面は必ず `validateScenario()` を通す。検査内容は、金額が整数かつ単位の倍数、各レイズが min〜max の範囲内、
   行動順どおり、フォールド済みの席が再び行動しない、など。
5. 同じ局面を続けて出さない。直近 30 問の `scenarioHash` を生成器に渡して除外する。
6. UI 文言は `src/lib/strings.ts` に集約する（日本語）。domain は文言を返さず、`MistakeKind` などのキーを返す。

## 4. ドメイン用語（コード上の命名を統一する）

| 用語 | 意味 | 変数名 |
|---|---|---|
| potBefore | 当該ストリート開始時点で確定しているポット（前ストリートまで＋アンティ） | `potBefore` |
| contribution | 当該ストリートで各席が出した累計額 | `contributions` |
| currentBet (C) | 当該ストリートの最大 contribution（コールすべき水準） | `currentBet` |
| heroInvested (h) | ヒーローの当該ストリート contribution | `heroInvested` |
| toCall | `C - h` | `toCall` |
| totalPot (P) | `potBefore + Σcontributions`（＝今テーブル上にある全額） | `totalPot` |
| raise-to | レイズ後のヒーローの当該ストリート合計額（announce する数字） | `maxRaiseTo` |
| trail | `P - C - h`（最終ベットと自分の投入を除いた残りのポット） | `trail` |
| 直前のレイズ幅 | 最小レイズ額の計算に使う増分 | `lastRaiseSize` |
| スタック | **当該ストリート開始時点**の残り（今ラウンドの投入額を引く前） | `seat.stack` |

席 ID と画面の席名は別物。ストラドル席の ID は `STR` だが、画面では UTG と表示する。表示には必ず `lib/seats.ts` の `seatDisplayName()` を使う。

## 5. 核心の計算式（詳細と検証データは `docs/pot-limit-rules.md`）

```ts
maxRaiseTo  = h + totalPot + 2 * toCall          //  = 3*C + trail  と恒等
maxAddChips = maxRaiseTo - h                     //  実際にヒーローが今出すチップ量
minRaiseTo  = C + lastRaiseSize
```

- 最初のベット（C = 0, h = 0）のとき `maxRaiseTo = totalPot`。
- スタック上限は `min(maxRaiseTo, seat.stack)`。`seat.stack` は今ラウンドの投入額を含むので、`h` を足さない。
  上限に当たったら `isAllIn = true` とし、説明には適用前（`uncappedRaiseTo`）と適用後の額を両方出す。
- `lastRaiseSize` は `lastRaise.ts` で更新する。投入額の並びから推測しない（レイズ後にコールが入ると誤る）。
  ストラドルがあるときの最小レイズは「ストラドルの 2 倍」。
- `3 × 現在のベット額 + trail` は暗算用ショートカット。**同じ値になることをテストで固定している。外さないこと。**

## 6. コーディング規約

- 命名は英語、コメントは日本語可。ドメイン用語は §4 の表に従う。
- 関数は「1 つのことをする」。domain の公開関数には JSDoc で式と 1 例を書く。
- マジックナンバー禁止。ブラインド・アンティ・チップ額面は設定オブジェクト経由。
- `src/domain/**` の変更時は **必ず対応する Vitest を同時に追加/更新する**。
- `docs/pot-limit-rules.md` の検証ベクタ表は、テストの `it.each` にそのまま写してある。
  **表とテストの期待値を、実装に合わせて変更してはならない**（変更したい場合は人間に確認を取る）。

## 7. UI 原則

- **モバイルファースト**。最大幅 480px の枠に収め、PC でも同じ形で中央に表示する。基準は 375×667、最小は 375×553（Safari のバー表示時）。
- **ライトテーマ固定**の白黒基調。色は `tailwind.config.js` のトークンだけを使う。色が付くのは卓（`felt`）、「ポット」と言った席（`acting`）、正誤と注意、チップの額面。
- 専門記号（C・h・P・trail）は画面に出さない。「場の全額」「すでに出している分」のように書く。「自分」ではなく「その人」（利用者はプレイヤーではなくディーラー）。
- 出題画面は全体をスクロールさせない。キーパッドは常に下部に固定し、卓は残りの高さに合わせて伸び縮みする。
- 回答は自作のキーパッド。左 3 列が 1-2-3 / 4-5-6 / 7-8-9 / 0-00、右端の列が ←・C・決定。PC では数字・Backspace・Enter でも操作できる。
- タップ領域は 44px 以上。
- ホームは上に記録、下に選ぶもの（片手で届く位置）。記録がないうちは、数字の代わりに使い方の案内を出す。
- ホームの記録欄は、ボタンの上に余った高さいっぱいに広がる。グラフの数は container query で高さに応じて増やす（小さい画面は 7 日間の棒だけ）。グラフ部品は高さを親に合わせ、値は `aggregate.ts` / `trend.ts` で作って渡す。
- 選択肢は `Choice` で幅をそろえた格子に置く。設定を変えても行の高さが動かないようにする（レベル一覧は常に 6 行）。
- 端末が対応しない項目は出さない（iPhone のバイブなど）。
- アクションは 1 つずつ自動で見せる（速さは設定。タップで最後まで飛ばせる）。その間キーパッドは表示したまま無効にする。
- **解答時間は、見せ終わってから計る。画面を閉じていた時間も除く。** 目標タイムを過ぎても回答できる。
- フィードバックは即時に、正解の額・計算過程・近道・間違いの原因を出す。次へは手動（設定で「正解なら自動」にできる）。
- 正誤は「色 ＋ 記号 ＋ 文言」で示す。

## 8. 保存データ

端末の localStorage だけに保存する。**アプリを更新しても、利用者の統計を消さないこと。**

| キー | 内容 |
|---|---|
| `plo-trainer:settings:v1` | 設定 |
| `plo-trainer:sessions:v1` | 解答の詳細つきセッション（直近 100 件） |
| `plo-trainer:summaries:v1` | 完了したセッションの要約（直近 500 件。統計画面の履歴と累計に使う） |
| `plo-trainer:review:v1` | 復習リスト（最大 100 件）。問題文ではなく、作り直すための材料（seed・レベル・設定）を持つ |
| `plo-trainer:meta:v1` | 連続正解の記録 |

- **1 問答えるたびに保存する**（同じ id で上書き）。途中でやめても、アプリが閉じられても、更新で再読み込みされても、答えた分は残る。旧版が残した `completed: false` は集計しない。
- レベルを持つのは `max-raise` だけ。ほかの種類は `level: null` で記録し、レベル別成績に混ぜない。
- カスタムレートは入力パネル（`RateSheet`）で打ち、`rateProblem()` を通ったときだけ保存する（BB は SB 以上、上限 `MAX_BB`）。
- レートとアンティは必ず `normalizeStake()` を通す（最小チップの倍数でないと問題を作れず、出題画面が開けない）。
- 型は `store/schema.ts`、読み書きは `store/persist.ts`。
- 項目を増減するときは、古いデータの欠けた値を既定値で補って読み込む。初期化は、JSON が壊れているなど復旧できない場合だけにし、必ず画面で通知する。
- 形式を変えたら、旧形式のデータを読めることを `persist.test.ts` に追加する。

## 9. 品質基準と公開

- `npm run typecheck` / `npm run lint` / `npm run test` がすべてグリーン。
- `potLimit.ts` と `sidePot.ts` は分岐網羅に近いテストを保つ。
- 生成器は Lv1〜6 を各 10,000 問生成し、不正局面 0 件のテストを保つ。
- 375×667 と 1280×800 の両方でレイアウト崩れがない。

**公開の流れ**: `main` への push で `.github/workflows/pages.yml` が lint・テスト・ビルドを行い、通ればそのまま公開される。
push は公開と同じなので、オーナーの了承を得てから行う。
公開先はサブパス（`/plo-pot-trainer/`）なので、アセットや URL を `/` 始まりで直書きしない（`BASE_PATH` / `import.meta.env.BASE_URL` を使う）。

## 10. 参照ドキュメント

- `docs/pot-limit-rules.md` — ルール、公式、**検証ベクタ表（テストの正）**。現在も有効
- `docs/spec.md` — 開発当初の設計書。モード構成・配色・画面などは現状と異なる。**食い違う場合は本ファイルと実装を優先する**
