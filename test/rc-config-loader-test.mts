import assert from "assert";
import fs from "fs";
import os from "os";
import path from "path";
import { rcFile } from "../lib/rc-config-loader.js";
import type { ExtensionName } from "../lib/types.js";

describe("rc-config-loader", () => {
    it("should read json config in current directory", () => {
        const cwd = path.join(import.meta.dirname, "fixtures");
        const results = rcFile("foo", { cwd });
        if (!results) {
            throw new Error("not found");
        }
        const { config, filePath } = results;
        assert.deepStrictEqual(config, { foo: 1 });
        assert.strictEqual(filePath, path.join(cwd, ".foorc.json"));
    });

    it("should read json config in parent directory", () => {
        const cwd = path.join(import.meta.dirname, "fixtures/some-dir");
        const results = rcFile("foo", { cwd });
        if (!results) {
            throw new Error("not found");
        }
        const { config, filePath } = results;
        assert.deepStrictEqual(config, { foo: 1 });
        assert.strictEqual(filePath, path.join(import.meta.dirname, "fixtures", ".foorc.json"));
    });

    it("should read json config two directories up", () => {
        const results = rcFile("foo", { cwd: path.join(import.meta.dirname, "fixtures/some-dir/some-other-dir") });
        if (!results) {
            throw new Error("not found");
        }
        const { config } = results;
        assert.deepStrictEqual(config, { foo: 1 });
    });

    it("should read js config in current directory", () => {
        const results = rcFile("bar", { cwd: path.join(import.meta.dirname, "fixtures") });
        if (!results) {
            throw new Error("not found");
        }
        const { config } = results;
        assert.deepStrictEqual(config, { bar: "bar" });
    });

    it("should read cjs config in current directory when .cjs is in extensions", () => {
        const results = rcFile("baz", { cwd: path.join(import.meta.dirname, "fixtures"), extensions: [".cjs"] });
        if (!results) {
            throw new Error("not found");
        }
        const { config } = results;
        assert.deepStrictEqual(config, { baz: "baz" });
    });

    it("should read mjs config in current directory when .mjs is in extensions", () => {
        const results = rcFile("mjsrcfile", { cwd: path.join(import.meta.dirname, "fixtures"), extensions: [".mjs"] });
        if (!results) {
            throw new Error("not found");
        }
        assert.deepStrictEqual(results.config, { type: "rc-mjs" });
        assert.strictEqual(results.filePath, path.join(import.meta.dirname, "fixtures", ".mjsrcfilerc.mjs"));
    });

    it("should read ts config in current directory", () => {
        const results = rcFile("tsrcfile", { cwd: path.join(import.meta.dirname, "fixtures") });
        if (!results) {
            throw new Error("not found");
        }
        assert.deepStrictEqual(results.config, { type: "rc-ts" });
        assert.strictEqual(results.filePath, path.join(import.meta.dirname, "fixtures", ".tsrcfilerc.ts"));
    });

    it("should read js config by { configFileName }", () => {
        const results = rcFile("textlint", {
            configFileName: path.join(import.meta.dirname, "fixtures", ".textlintrc")
        });
        if (!results) {
            throw new Error("not found");
        }
        const { config } = results;
        assert.deepStrictEqual(config, {
            rules: {
                a: true,
                b: true,
                c: true
            }
        });
    });

    it("should read yaml config in current directory", () => {
        const results = rcFile("yamlconfig", { cwd: path.join(import.meta.dirname, "fixtures") });
        if (!results) {
            throw new Error("not found");
        }
        const { config } = results;
        assert.deepStrictEqual(config, { foo: "bar" });
    });

    it("should read empty yaml config as empty object", () => {
        const results = rcFile("emptyyaml", { cwd: path.join(import.meta.dirname, "fixtures") });
        if (!results) {
            throw new Error("not found");
        }
        assert.deepStrictEqual(results.config, {});
    });

    it("should read comment-only yaml config as empty object", () => {
        const results = rcFile("commentyaml", { cwd: path.join(import.meta.dirname, "fixtures") });
        if (!results) {
            throw new Error("not found");
        }
        assert.deepStrictEqual(results.config, {});
    });

    it("should support merge keys and timestamps in yaml config", () => {
        const results = rcFile("mergeyaml", { cwd: path.join(import.meta.dirname, "fixtures") });
        if (!results) {
            throw new Error("not found");
        }
        assert.deepStrictEqual(results.config, {
            base: { foo: 1 },
            config: { foo: 1, bar: 2 },
            date: new Date(Date.UTC(2020, 0, 1))
        });
    });

    it("should throw error if yaml config has multiple documents", () => {
        assert.throws(() => {
            rcFile("multiyaml", { cwd: path.join(import.meta.dirname, "fixtures") });
        }, /expected a single document/);
    });

    it("should read from package.json if no separate config file found", () => {
        const results = rcFile("qar", {
            cwd: path.join(import.meta.dirname, "fixtures"),
            packageJSON: true
        });
        if (!results) {
            throw new Error("not found");
        }
        const { config, filePath } = results;
        assert.deepStrictEqual(config, { qar: "qar" });
        assert.strictEqual(filePath, path.join(import.meta.dirname, "fixtures/package.json"));
    });

    it("should read custom filed from package.json", () => {
        const results = rcFile("qar", {
            cwd: path.join(import.meta.dirname, "fixtures"),
            packageJSON: {
                fieldName: "custom"
            }
        });
        if (!results) {
            throw new Error("not found");
        }
        const { config } = results;
        assert.deepStrictEqual(config, { key: "value" });
    });

    it("should not read from package.json by default", () => {
        const results = rcFile("qar", { cwd: path.join(import.meta.dirname, "fixtures") });
        assert.strictEqual(results, undefined);
    });

    it("should search in current directory by default", () => {
        const cwd = path.join(import.meta.dirname, "fixtures");
        const results = rcFile<{ extends: string }>("eslint", { cwd });
        if (!results) {
            throw new Error("not found");
        }
        const { config, filePath } = results;
        assert(config !== null && config !== undefined);
        assert(config.extends === "standard");
        assert(filePath === path.join(cwd, ".eslintrc"));
    });

    it("should try a file without extension as the formats in extensions", () => {
        const results = rcFile<{ unknown: string }>("unknown", {
            cwd: path.join(import.meta.dirname, "fixtures"),
            extensions: [".json", ".yml", ".js"]
        });
        if (!results) {
            throw new Error("not found");
        }
        const { config, filePath } = results;
        assert(config !== null && config !== undefined);
        assert(config.unknown === "unknown");
        assert(filePath === path.join(import.meta.dirname, "fixtures/.unknownrc"));
    });

    it("should throw error if config file has invalid content", () => {
        assert.throws(() => {
            rcFile("invalid-config", {
                extensions: [".js"],
                cwd: path.join(import.meta.dirname, "fixtures")
            });
        }, Error);
    });
    it("should throw error if config file has invalid content", () => {
        assert.throws(() => {
            rcFile("invalid-config", {
                extensions: [".js"],
                cwd: path.join(import.meta.dirname, "fixtures")
            });
        }, Error);
    });
    it("should throw error if config file has invalid json", () => {
        assert.throws(() => {
            rcFile("invalidjson", { cwd: path.join(import.meta.dirname, "fixtures") });
        }, Error);
    });

    describe("when the value of the found config file is falsy", () => {
        let cwd: string;
        beforeEach(() => {
            cwd = fs.mkdtempSync(path.join(os.tmpdir(), "rc-config-loader-"));
        });
        afterEach(() => {
            fs.rmSync(cwd, { recursive: true, force: true });
        });
        const extensions: ExtensionName[] = [".json", ".jsonc", ".js", ".yaml"];
        const assertThrowsFor = (fileName: string, value: string) => {
            const filePath = path.join(cwd, fileName);
            assert.throws(() => rcFile("falsy", { cwd, extensions }), {
                message: `Cannot read config file: ${filePath}\nError: Config should not be ${value}.`,
                path: filePath
            });
        };
        for (const [fileName, content, value] of [
            [".falsyrc.json", "null", "null"],
            [".falsyrc.json", "false", "false"],
            [".falsyrc.json", "0", "0"],
            [".falsyrc.json", '""', "an empty string"],
            [".falsyrc.jsonc", "// comment\nnull", "null"],
            [".falsyrc.jsonc", "false", "false"],
            [".falsyrc.js", "module.exports = null;", "null"],
            [".falsyrc.js", "module.exports = undefined;", "undefined"]
        ]) {
            it(`should throw an error instead of using a lower priority config: ${fileName} is ${content}`, () => {
                fs.writeFileSync(path.join(cwd, fileName), content);
                fs.writeFileSync(path.join(cwd, ".falsyrc.yaml"), "type: yaml");
                assertThrowsFor(fileName, value);
            });
        }
        it("should throw an error instead of using the config of the parent directory", () => {
            const child = path.join(cwd, "child");
            fs.mkdirSync(child);
            fs.writeFileSync(path.join(child, ".falsyrc.json"), "null");
            fs.writeFileSync(path.join(cwd, ".falsyrc.json"), `{ "type": "parent" }`);
            assert.throws(() => rcFile("falsy", { cwd: child }), { path: path.join(child, ".falsyrc.json") });
        });
        it("should throw an error for a file without extension", () => {
            for (const value of ["null", "false"]) {
                fs.writeFileSync(path.join(cwd, ".falsyrc"), value);
                assertThrowsFor(".falsyrc", value);
            }
        });
        it("should read an empty file without extension as empty object", () => {
            fs.writeFileSync(path.join(cwd, ".falsyrc"), "");
            assert.deepStrictEqual(rcFile("falsy", { cwd })?.config, {});
        });
    });

    describe("extensions", () => {
        const cwd = path.join(import.meta.dirname, "fixtures/extensions");
        it("should search only the specified extensions", () => {
            const results = rcFile("limit", { cwd, extensions: [".json"] });
            assert.deepStrictEqual(results, { config: { type: "json" }, filePath: path.join(cwd, ".limitrc.json") });
        });
        it("should search the extensions in the specified order", () => {
            const jsFirst = rcFile("limit", { cwd, extensions: [".js", ".json"] });
            assert.strictEqual(jsFirst?.filePath, path.join(cwd, ".limitrc.js"));
            const jsonFirst = rcFile("limit", { cwd, extensions: [".json", ".js"] });
            assert.strictEqual(jsonFirst?.filePath, path.join(cwd, ".limitrc.json"));
        });
        it("should not find a config file of an extension that is not specified", () => {
            assert.strictEqual(rcFile("onlyjs", { cwd, extensions: [".json", ".yaml", ".yml"] }), undefined);
        });
        it("should not search .cjs, .mjs, .cts, and .mts by default", () => {
            assert.strictEqual(rcFile("optin", { cwd }), undefined);
            assert.strictEqual(rcFile("baz", { cwd: path.join(import.meta.dirname, "fixtures") }), undefined);
            assert.strictEqual(rcFile("mjsrcfile", { cwd: path.join(import.meta.dirname, "fixtures") }), undefined);
        });
        it("should search .cjs when it is in extensions", () => {
            const results = rcFile("optin", { cwd, extensions: [".json", ".cjs"] });
            assert.deepStrictEqual(results, { config: { type: "cjs" }, filePath: path.join(cwd, ".optinrc.cjs") });
        });
        it("should search .jsonc only when it is in extensions", () => {
            assert.strictEqual(rcFile("optinjsonc", { cwd }), undefined);
            const results = rcFile("optinjsonc", { cwd, extensions: [".json", ".jsonc"] });
            assert.deepStrictEqual(results?.config, { type: "jsonc" });
            assert.strictEqual(results?.filePath, path.join(cwd, ".optinjsoncrc.jsonc"));
        });
        it("should try a file without extension as JSON when .jsonc is in extensions", () => {
            const results = rcFile("foo", {
                configFileName: path.join(import.meta.dirname, "fixtures/load-config-file/.jsonrc"),
                extensions: [".jsonc"]
            });
            assert.deepStrictEqual(results?.config, { type: "no-ext-json" });
        });
        it("should prefer JSON to JavaScript by default", () => {
            const results = rcFile("priority", { cwd });
            assert.strictEqual(results?.filePath, path.join(cwd, ".priorityrc.json"));
        });
        it("should try a file without extension only as the formats in extensions", () => {
            // .noextrc is JavaScript. Only JSON is tried, so the error of JSON is thrown and it is not run
            const filePath = path.join(cwd, ".noextrc");
            assert.throws(() => rcFile("noext", { cwd, extensions: [".json"] }), {
                message: new RegExp(`^Cannot read config file: ${filePath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`)
            });
            assert.deepStrictEqual(rcFile("noext", { cwd, extensions: [".json", ".js"] })?.config, {
                type: "no-ext-js"
            });
        });
        it("should not try a file without extension if no format for it is in extensions", () => {
            // .ts does not add a format for a file without extension
            assert.strictEqual(rcFile("noext", { cwd, extensions: [".ts"] }), undefined);
        });
        it("should throw an error if defaultExtension is specified", () => {
            assert.throws(() => rcFile("noext", { cwd, defaultExtension: [".js"] } as any), {
                message: "defaultExtension option is removed. Use extensions option instead."
            });
        });
        it("should throw an error if extensions is empty", () => {
            assert.throws(() => rcFile("limit", { cwd, extensions: [] }), {
                message: "extensions should be a non-empty array."
            });
        });
        it("should throw an error if extensions includes an unsupported extension", () => {
            assert.throws(() => rcFile("limit", { cwd, extensions: [".toml" as any] }), {
                message: ".toml is not supported."
            });
        });
    });

    describe("extensionless", () => {
        const fixtures = path.join(import.meta.dirname, "fixtures/extensionless");
        const cwd = path.join(fixtures, "sub");
        const extensionlessResult = { config: { type: "extensionless" }, filePath: path.join(cwd, ".skiprc") };
        it("should search a file without extension by default", () => {
            assert.deepStrictEqual(rcFile("skip", { cwd }), extensionlessResult);
            assert.deepStrictEqual(rcFile("skip", { cwd, extensionless: true }), extensionlessResult);
            assert.deepStrictEqual(rcFile("skip", { cwd, extensionless: undefined }), extensionlessResult);
        });
        it("should skip a file without extension and search parent directories when it is false", () => {
            const expected = { config: { type: "json" }, filePath: path.join(fixtures, ".skiprc.json") };
            assert.deepStrictEqual(rcFile("skip", { cwd, extensionless: false }), expected);
            assert.deepStrictEqual(rcFile("skip", { cwd, extensions: [".json"], extensionless: false }), expected);
        });
        it("should return undefined when only a file without extension exists", () => {
            const noextCwd = path.join(import.meta.dirname, "fixtures/extensions");
            // With `extensions: [".json"]`, `.noextrc` throws an error if it is read
            assert.strictEqual(
                rcFile("noext", { cwd: noextCwd, extensions: [".json"], extensionless: false }),
                undefined
            );
        });
        it("should not search configFileName as it is when it is false", () => {
            const configFileName = path.join(fixtures, ".skiprc.json");
            assert.strictEqual(rcFile("skip", { configFileName })?.filePath, configFileName);
            assert.strictEqual(rcFile("skip", { configFileName, extensionless: false }), undefined);
        });
        it("should search package.json when it is false", () => {
            const results = rcFile("only-package", { cwd, packageJSON: true, extensionless: false });
            assert.deepStrictEqual(results, { config: { type: "package" }, filePath: path.join(cwd, "package.json") });
        });
    });
});
