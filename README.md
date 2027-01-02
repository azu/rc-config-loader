# rc-config-loader [![Actions Status: test](https://github.com/azu/rc-config-loader/workflows/test/badge.svg)](https://github.com/azu/rc-config-loader/actions?query=workflow%3A"test")

Find and load a config file like `.textlintrc`, `.textlintrc.json`, or `.textlintrc.ts` for your CLI tool.

- Synchronous API
- Supports JSON, YAML, JavaScript, TypeScript, and a field of `package.json`
- Searches parent directories
- Includes TypeScript type definitions

## Install

    npm install rc-config-loader

Node.js 22.18.0 or later is required.

## Basic usage

Pass the name of your tool to `rcFile`:

```js
import { rcFile } from "rc-config-loader";

const result = rcFile("your-tool");
if (result) {
    console.log(result.config); // the content of the config file
    console.log(result.filePath); // the absolute path to the config file
} else {
    console.log("No config file");
}
```

By default, `rcFile` checks these files in the current directory, in this order:

1. `.your-toolrc.json`
2. `.your-toolrc.yaml`
3. `.your-toolrc.yml`
4. `.your-toolrc.js`
5. `.your-toolrc.ts`
6. `.your-toolrc` (tried as JSON, YAML, then JavaScript)

If none of them exists, it moves to the parent directory, up to the root.
It returns the first file found, and does not merge config files. If no file is found, it returns `undefined`.

If the config file is broken, `rcFile` throws an error that includes the path of the file.

## Change the files to search

### Change the extensions

Set `extensions` to choose the extensions to search. The order is the priority.

For example, leave out JavaScript and TypeScript if your tool should not run code in a config file:

```js
rcFile("your-tool", {
    extensions: [".json", ".yaml", ".yml"]
});
```

Some extensions are searched only when you add them:

```js
rcFile("your-tool", {
    extensions: [".json", ".jsonc", ".yaml", ".yml", ".js", ".cjs", ".mjs", ".ts"]
});
```

| Extension | Format | Searched by default |
| --- | --- | --- |
| `.json` | JSON ([JSON5](https://json5.org/)) | Yes |
| `.jsonc` | JSON ([JSON5](https://json5.org/)) | No |
| `.yaml`, `.yml` | YAML | Yes |
| `.js` | JavaScript | Yes |
| `.cjs`, `.mjs` | JavaScript | No |
| `.ts` | TypeScript | Yes |
| `.cts`, `.mts` | TypeScript | No |

### Change the file name

Set `configFileName` if the file name is not `.your-toolrc`:

```js
// Search your-tool.config.json, your-tool.config.yaml, and others
rcFile("your-tool", {
    configFileName: "your-tool.config"
});
```

### Read `package.json`

Set `packageJSON` to also read a field of `package.json`.
In each directory, `package.json` is checked after the config files.

```js
// Read the "your-tool" field
rcFile("your-tool", {
    packageJSON: true
});

// Read the "config-of-your-tool" field
rcFile("your-tool", {
    packageJSON: {
        fieldName: "config-of-your-tool"
    }
});
```

### Change the directory to start

Set `cwd` to start the search from another directory:

```js
rcFile("your-tool", {
    cwd: "/path/to/project"
});
```

## Files without an extension

By default, `rcFile` also searches `.your-toolrc`, a file without an extension.
Its format is not clear from the name, so it is tried as the formats in `extensions`: JSON for `.json` or `.jsonc`, YAML for `.yaml` or `.yml`, and JavaScript for `.js`.

If you are making a new tool, set `extensionless: false` to accept only files with an extension from the start:

```js
// Search .your-toolrc.json, .your-toolrc.yaml, and others, but not .your-toolrc
rcFile("your-tool", {
    extensionless: false
});
```

If your tool already has users, be careful: with `extensionless: false`, an existing `.your-toolrc` is ignored without an error.
To tell users to rename it, keep the default and check `filePath`:

```js
import path from "node:path";
import { rcFile } from "rc-config-loader";

const result = rcFile("your-tool");
if (result && path.extname(result.filePath) === "") {
    throw new Error(`Add an extension like .json to the config file: ${result.filePath}`);
}
```

Notes:

- With `extensionless: false`, a complete file name like `configFileName: "config.json"` is not found, because `rcFile` searches only the names with an extension added. Use [`loadConfigFile`](#load-a-specified-file) for it
- If a file without an extension is tried as two or more formats and can not be read as any of them, it is skipped without an error

## Load a specified file

Use `loadConfigFile` when a user specifies the file, for example by `--config <path>`.
It loads only that file. It does not search parent directories, add an extension, or read `package.json`.

```js
import { loadConfigFile } from "rc-config-loader";

const { config, filePath } = loadConfigFile("config/your-tool.json");
```

It allows every extension in [the table above](#change-the-extensions) by default. Set `extensions` to limit them:

```js
function loadConfig(configPath) {
    try {
        return loadConfigFile(configPath, { extensions: [".json", ".yaml", ".yml"] }).config;
    } catch (error) {
        if (error.code === "ENOENT") {
            throw new Error(`Config file not found: ${configPath}`);
        }
        throw error;
    }
}
```

A file with no extension or an unknown extension is tried as the formats in `extensions`.
If `.jsonc` is not in `extensions`, a `.jsonc` file is handled in the same way, so `extensions: [".json"]` loads it as JSON.

## JavaScript and TypeScript config files

They are loaded by Node.js's `require()`.
The config is `module.exports` in CommonJS, and `export default` in ES Modules.

```ts
// .your-toolrc.ts
type Config = {
    rules: Record<string, boolean>;
};
const config: Config = {
    rules: {
        a: true
    }
};
export default config;
```

There are some limitations:

- Top-level `await` is not supported, because [`require(esm)`](https://nodejs.org/api/modules.html#loading-ecmascript-modules-using-require) loads only synchronous modules
- TypeScript is loaded by Node.js's [type stripping](https://nodejs.org/api/typescript.html#type-stripping). Syntax that needs transformation, like `enum`, is not supported, and `tsconfig.json` is not read
- Node.js caches ES Modules. Changes to an ES Modules config file are not loaded again in the same process

## API

### `rcFile(name, options?)`

Returns `{ config, filePath }`, or `undefined` if no config file is found.

| Option | Type | Default |
| --- | --- | --- |
| [`extensions`](#change-the-extensions) | `string[]` | `[".json", ".yaml", ".yml", ".js", ".ts"]` |
| [`configFileName`](#change-the-file-name) | `string` | `.${name}rc` |
| [`packageJSON`](#read-packagejson) | `boolean \| { fieldName: string }` | `false` |
| [`cwd`](#change-the-directory-to-start) | `string` | `process.cwd()` |
| [`extensionless`](#files-without-an-extension) | `boolean` | `true` |

It throws an error if:

- the config file can not be parsed
- the value of the config file is falsy, like `null` or `false`. An empty YAML file is loaded as `{}`
- `extensions` is empty or has an unsupported extension

### `loadConfigFile(filePath, options?)`

Returns `{ config, filePath }`. The returned `filePath` is an absolute path.

| Option | Type | Default |
| --- | --- | --- |
| `cwd`: the directory that a relative `filePath` is resolved from | `string` | `process.cwd()` |
| `extensions`: the extensions allowed to load | `string[]` | all supported extensions |

It throws an error if:

- the file is not found (`code: "ENOENT"`)
- the extension is not in `extensions` (`code: "ERR_RC_CONFIG_EXTENSION_NOT_ALLOWED"`)
- the file can not be parsed
- `extensions` is empty or has an unsupported extension

## Users

- [textlint](https://github.com/textlint/textlint)
- [secretlint](https://github.com/secretlint/secretlint)

## Changelog

See [Releases page](https://github.com/azu/rc-config-loader/releases).

## Running tests

    yarn install
    yarn test

## Contributing

Pull requests and stars are always welcome.

For bugs and feature requests, [please create an issue](https://github.com/azu/rc-config-loader/issues).

1. Fork it!
2. Create your feature branch: `git checkout -b my-new-feature`
3. Commit your changes: `git commit -am 'Add some feature'`
4. Push to the branch: `git push origin my-new-feature`
5. Submit a pull request :D

## Author

- [github/azu](https://github.com/azu)
- [twitter/azu_re](https://twitter.com/azu_re)

## License

MIT © azu

## Acknowledgement

This library is based on [zkochan/rcfile](https://github.com/zkochan/rcfile).
