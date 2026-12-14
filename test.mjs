import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createHash,
  generateKeyPairSync,
  verify,
  createPublicKey,
} from "node:crypto";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "./build.mjs";
import { pluginSchema } from "./sdk.ts";

test("registry pins each independently signed, versioned plugin", (t) => {
  const out = mkdtempSync(join(tmpdir(), "aster-dist-"));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  build("plugins", out, "plugins-1", privateKey);
  function open(filename, hash) {
    const bytes = readFileSync(join(out, filename));
    if (hash)
      assert.equal(createHash("sha256").update(bytes).digest("hex"), hash);
    const { payload, signature } = JSON.parse(bytes);
    const sig = Buffer.from(signature, "base64");
    assert.ok(
      verify(null, Buffer.from(JSON.stringify(payload)), publicKey, sig),
    );
    assert.ok(
      !verify(
        null,
        Buffer.from(JSON.stringify({ ...payload, sdk: 3 })),
        publicKey,
        sig,
      ),
    );
    return payload;
  }
  const legacy = open("registry.json");
  assert.deepEqual(
    legacy.plugins.map((p) => p.id),
    ["api-key", "chatgpt", "newapi", "sub2api"],
  );
  const registry = open("registry-v2.json");
  assert.equal(registry.sdk, 2);
  for (const id of [
    "typesafe",
    "openrouter",
    "local",
    "openai",
    "google",
    "deepseek",
    "groq",
    "xai",
    "mistral",
    "anthropic",
  ])
    assert.ok(registry.plugins.some((p) => p.id === id));
  assert.equal(registry.tag, "plugins-1");
  for (const id of ["api-key", "chatgpt", "newapi", "sub2api"])
    assert.ok(registry.plugins.some((p) => p.id === id));
  for (const { id, version, sha256 } of registry.plugins) {
    const plugin = open(id + "-" + version + ".json", sha256);
    assert.equal(plugin.id, id);
    assert.equal(plugin.version, version);
    assert.throws(() =>
      pluginSchema.parse({ ...plugin, script: "ignored.js" }),
    );
    assert.throws(() => pluginSchema.parse({ ...plugin, sdk: 3 }));
    if (plugin.kind === "provider") {
      assert.throws(() =>
        pluginSchema.parse({ ...plugin, baseUrl: "https://other.site" }),
      );
      assert.throws(() => pluginSchema.parse({ ...plugin, api: "other" }));
      assert.throws(() =>
        pluginSchema.parse({ ...plugin, apiKeyEnv: "SECRET" }),
      );
      assert.throws(() => pluginSchema.parse({ ...plugin, sdk: 1 }));
      if (["openrouter", "typesafe"].includes(id))
        assert.equal(plugin.decisionModel, "jev-latest");
    }
    if (plugin.kind === "gateway")
      for (const login of [
        "//other.site",
        "/../admin",
        "https://other.site",
        "/api?next=",
      ])
        assert.throws(() => pluginSchema.parse({ ...plugin, login }));
  }
  assert.equal(
    createPublicKey(readFileSync("publisher.pem")).asymmetricKeyType,
    "ed25519",
  );
});
