# 指定した設定ファイルの読み込みの設計

[English](design.md)

## このドキュメントについて

[指定した設定ファイルの読み込みのRequirements](requirements.ja.md)を、`loadConfigFile`でどう実現しているかを説明します。
親Productは[rc-config-loader](../../product.ja.md)です。

### 対象読者

`loadConfigFile`を変更する人とエージェント。

### 前提知識

[設定ファイルの形式](../config-formats/requirements.ja.md)。形式ごとのローダーは、`suppress`が`false`なら読めないときにエラーを投げ、`true`なら`undefined`を返します。

### このドキュメントで扱わないこと

形式ごとのローダーの実装は、設定ファイルの形式の機能の設計で扱います。

## 実装方針

`loadConfigFile`は`src/rc-config-loader.ts`にあり、探索の`findConfig`を使わずに1つのファイルを読みます。
形式ごとのローダーと、拡張子からローダーを引く表`defaultLoaderByExt`は`rcFile`と共有します。

1. `resolveAllowedExtensions`で、読んでよい拡張子（`allowedExtensions`）を決めます。省略時は、`rcFile`の既定値と違い、表にあるすべての拡張子（`supportedExtensions`）です。誤りの扱いは`rcFile`と同じです。
2. `path.resolve(cwd, filePath)`で絶対パスにします。`cwd`の既定値は`process.cwd()`です。
3. `fs.existsSync`でファイルがなければ、`code = "ENOENT"`と`path`を付けたエラーを投げます。呼び出し側がファイルの有無を`code`で判定できるように、Node.jsのファイル操作のエラーと同じ`code`にしています。
4. `path.extname`の拡張子が`defaultLoaderByExt`にあれば、`allowedExtensions`に含まれるかを確かめます。含まれなければ、`.jsonc`を除き、`createNotAllowedError`で`code = "ERR_RC_CONFIG_EXTENSION_NOT_ALLOWED"`と`path`を付けたエラーを投げます。含まれれば、そのローダーを`suppress = false`で呼び、結果を返します。
5. 拡張子が表にないか、`.jsonc`で`allowedExtensions`に含まれないか、拡張子がない場合は、試すローダーの配列を作ります。`rcFile`と同じ`selectLoadersForNoExtension`で、`allowedExtensions`の順に、`.json`か`.jsonc`ならJSON、`.yaml`か`.yml`ならYAML、`.js`ならJavaScriptのローダーを入れます。配列が空なら、4と同じエラーを投げます。
6. 配列の最後以外のローダーを`suppress = true`で順に呼び、`undefined`以外を返した最初の結果を返します。どれも読めなければ、最後のローダーを`suppress = false`で呼び、その結果を返すか、そのエラーを投げます。

最後のローダーだけを`suppress = false`で呼ぶため、どの形式でも読めないときは最後に試した形式のエラーが利用者に届きます。`extensions`を省略したときはJavaScriptのエラーです。

`rcFile`の`configFileName`を使わずに別の関数にしたのは、`rcFile`の探索と拡張子の補完を変えずに、探索しない読み方を足すためです。`rcFile`の振る舞いを変えないので、マイナーリリースとして公開しました（[#33](https://github.com/azu/rc-config-loader/pull/33)）。

## アーキテクチャ・シーケンス図

```mermaid
sequenceDiagram
    participant Tool as 呼び出し元
    participant L as loadConfigFile
    participant Loader as ローダー
    Tool->>L: loadConfigFile(filePath, { cwd })
    L->>L: path.resolve(cwd, filePath)
    alt ファイルがない
        L-->>Tool: ENOENTのエラー
    else 拡張子が表にある
        L->>Loader: 拡張子のローダー（suppress=false）
        Loader-->>L: 設定 / 例外
    else それ以外
        L->>Loader: JSON、YAML（suppress=true）
        Loader-->>L: 設定 / undefined
        L->>Loader: JavaScript（suppress=false）
        Loader-->>L: 設定 / 例外
    end
    L-->>Tool: { config, filePath }
```

## データモデル・ER 図

`loadConfigFileOption`（`cwd`、`extensions`）を`src/types.ts`で定義しています。戻り値は`rcFile`と同じ`rcConfigResult`です。

## API・インターフェース

```ts
export function loadConfigFile<R extends {}>(
    filePath: string,
    opts?: loadConfigFileOption
): rcConfigResult<R>;
```

READMEの「Load exactly one config file」の節が利用者向けの説明です。

## 外部サービスとの連携方式

なし。

## データの取り扱い設計

読んだ設定は戻り値として返すだけで、キャッシュしません。

## 認証認可に関する特記事項

なし。ファイルの読み取り権限はNode.jsのプロセスに従います。

## セキュリティ上の留意事項

なし。JavaScriptを実行することの注意は[設定ファイルの形式](../config-formats/requirements.ja.md#セキュリティ上の留意事項)にあります。

## デプロイに関する特記事項

なし。

## 検討した代替手段

### `rcFile`にオプションを足す

`rcFile`に探索しないオプションを足す方法は、[#33](https://github.com/azu/rc-config-loader/pull/33)の提案では採らず、別の関数にしました。オプションを足す方法を比べた記録はありません。

### `rcFile`と同じ既定の拡張子を使う

`rcFile`は、存在確認の回数を抑えるため、既定では`.json`、`.yaml`、`.yml`、`.js`、`.ts`だけを探します。
`loadConfigFile`は指定された1ファイルを読むだけで探索しないので、既定値を絞っても速くなりません。`.secretlintrc.cjs`のように利用者が名指ししたファイルを拒むだけになります。そのため、既定ではすべての拡張子を受け付けます。

### 許していない拡張子のファイルを`ENOENT`と同じに扱う

許していない拡張子を「見つからない」として扱う案もありました。利用者が指定したファイルはあるので、ツールが「その形式は受け付けない」と伝えられるように、別の`code`のエラーにしました。

### `extensions`にない`.jsonc`を拒む

ほかの拡張子と同じように拒むほうが単純です。しかし、`.jsonc`は表に加える前は未知の拡張子で、`extensions: [".json"]`なら`.jsonc`のファイルをJSONとして読めていました。拒むとマイナーリリースでそうしたツールが動かなくなるので、引き続き未知の拡張子として扱います。

## 未決事項

なし。
