# Solitaire 0.5.7 試験導入

公開候補。mainへの反映は承認後。GitHub Actions は検査のみを行う。

## 再現

Node 24、v0.5.6 のソース fb31a62d7d2f4e22dffcd412c2d14f7435f9b075 を ../baseline、DiveIIGame-Core 13c1be07fd594662f71015a47c8b404e573035d5 を ../core に用意。実セーブは使わず隔離したブラウザに合成データを投入する。

```sh
node tests/legacy.cjs ../baseline
node tests/check.mjs
node tools/build.mjs ../core ../candidate
node ../core/tools/check.mjs .
cmp release-manifest.json ../candidate/release-manifest.json
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
node tests/browser.cjs ../baseline ../candidate
```

旧版テストでは不具合の再現を期待する。新版の同条件では山札の最後のKをめくった直後の追加操作を遮断し、Kの回収で完了する。回収後も全履歴を戻せる。乱数テストは種20261221、各めくり枚数で最大40局、解を3件発見するまで実行。探索上限に達しても解なしとは判定しない。

## 配布

src/index.html、src/release.json とルートのゲームJS・既存PNGが入力。候補は毎回新しいディレクトリに生成する。公開時は候補の全ファイルをルートに反映し、手編集で common、sw.js、バージョン類を変更しない。既存のルートPNGもストア互換用に保持する。旧版のソースには release-manifest.json がないため、今回の旧版比較は旧版実行テストを使う。

## 保存と復旧

移行前に旧画面をすべて閉じる。solitaire-v05 は削除せず、検証・同意後に diveiigame:solitaire:legacy-original と main に保存する。盤面は52枚と12区切りの64文字で、伏せ札を別文字で表す。セーブの長さにはブラウザと共通基盤の上限がある。手数で履歴を切り捨てない。保存失敗時は入力を止める。保存されなかった操作は再起動すると失われる可能性がある。確認付き復元は有効な世代があり、元記録の保全が可能な時のみ行う。

旧版を再配布しても新版で追加した進捗は旧形式には戻らない。切り戻し判断時は両版の記録を保持し、旧版で再保存しない。競合・復旧不能時にサイトデータを削除しない。別タブからの完全に同時の書き込みには排他保証がない。

## 実機検収

専用のテスト環境で iPhone Safari とホーム画面起動を別々に検査。旧版で数手進めて全画面を閉じ、更新後の移行承諾、履歴、設定、機内モード再起動、長い列の視認性と回転操作を確認。Firefoxでも同じ手順を実施。公開前に実機未確認項目と残るリスクを明示する。

### Chromium での旧版準備に関する制約

旧版をそのまま初回導入すると Actions の Chromium で5件中3件の取得後、installing のまま20秒を超えた。再現用コマンドは EXACT_OLD=1 node tests/browser.cjs ../baseline ../candidate。通常試験では旧版のインストール処理に限り各レスポンスの複製を先に読み、既存ユーザー相当のキャッシュを準備する。旧 HTML・保存処理、更新先の全配布物は無加工。旧版新規インストールの成功は合格条件に含めない。
