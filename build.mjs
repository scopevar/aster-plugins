import {
  createHash,
  createPrivateKey,
  createPublicKey,
  sign,
} from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pluginSchema, registrySchema } from "./sdk.ts";

export function build(directory, out, tag, key) {
  if (key.asymmetricKeyType !== "ed25519") throw Error("Expected Ed25519");
  mkdirSync(out, { recursive: true });
  function emit(file, payload) {
    const signature = sign(
      null,
      Buffer.from(JSON.stringify(payload)),
      key,
    ).toString("base64");
    const bytes = JSON.stringify({ payload, signature });
    writeFileSync(join(out, file), bytes);
    return createHash("sha256").update(bytes).digest("hex");
  }
  const legacy = [];
  const plugins = readdirSync(directory)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => {
      const plugin = pluginSchema.parse(
        JSON.parse(readFileSync(join(directory, file), "utf8")),
      );
      const { id, version, name, description } = plugin;
      if (file !== id + ".json") throw Error("Incorrect filename: " + file);
      if (plugin.sdk === 1) legacy.push(id);
      const sha256 = emit(id + "-" + version + ".json", plugin);
      return { id, version, name, description, sha256 };
    });
  emit(
    "registry.json",
    registrySchema.parse({
      sdk: 1,
      tag,
      plugins: plugins.filter((p) => legacy.includes(p.id)),
    }),
  );
  emit("registry-v2.json", registrySchema.parse({ sdk: 2, tag, plugins }));
}

if (import.meta.main) {
  const key = createPrivateKey(process.env.PLUGIN_SIGNING_KEY);
  const expected = readFileSync("publisher.pem", "utf8").trim();
  if (
    createPublicKey(key).export({ type: "spki", format: "pem" }).trim() !==
    expected
  )
    throw Error("Unexpected publisher key");
  build("plugins", "dist", process.env.RELEASE_TAG, key);
}
