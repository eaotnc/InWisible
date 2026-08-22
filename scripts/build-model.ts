/**
 * Meshy exports one GLB per animation, each carrying a full copy of the same
 * mesh and a 2048px PNG — ten files, 54 MB, for what is really one character
 * and ten short clips. This collapses them into a single GLB.
 *
 *   npm run build:model
 *
 * It also repairs the Meshy material. Meshy leaves `metallicFactor` unset, and
 * the glTF default is 1.0 — a fully metallic surface has no diffuse colour, so
 * the cow renders as dark bronze. Meshy hides that by wiring the colour map
 * into the emissive slot at full strength, which flattens all the shading.
 * Turning metalness off and dropping the emissive copy gives the matte painted
 * look the character was drawn for, and it responds to scene lighting.
 */
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { Document, NodeIO } from "@gltf-transform/core";
import type { Animation, AnimationSampler, Node } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, textureCompress } from "@gltf-transform/functions";
import sharp from "sharp";

const SOURCE_DIR = path.join(process.cwd(), "public", "models", "Meshy_AI_Mellowhorn_biped");
const OUTPUT = path.join(process.cwd(), "public", "models", "thui.glb");
const TEXTURE_SIZE = 512;

/** "Armature|Hip_Hop_Dance_1|baselayer" is not a name anyone wants to type. */
function cleanClipName(raw: string): string {
  return (raw.split("|")[1] ?? raw).trim();
}

async function megabytes(file: string): Promise<number> {
  return (await stat(file)).size / 1048576;
}

/** Re-points one document's animation at the identically named bones of another. */
function copyAnimation(target: Document, source: Animation, bones: Map<string, Node>): void {
  const clip = target.createAnimation(cleanClipName(source.getName()));
  const buffer = target.getRoot().listBuffers()[0];
  const samplers = new Map<AnimationSampler, AnimationSampler>();

  for (const sampler of source.listSamplers()) {
    const input = sampler.getInput()!;
    const output = sampler.getOutput()!;
    const copy = target
      .createAnimationSampler()
      .setInterpolation(sampler.getInterpolation())
      .setInput(
        target.createAccessor().setType(input.getType()).setArray(input.getArray()!).setBuffer(buffer),
      )
      .setOutput(
        target.createAccessor().setType(output.getType()).setArray(output.getArray()!).setBuffer(buffer),
      );
    samplers.set(sampler, copy);
    clip.addSampler(copy);
  }

  let dropped = 0;
  for (const channel of source.listChannels()) {
    const bone = bones.get(channel.getTargetNode()?.getName() ?? "");
    const path = channel.getTargetPath();
    if (!bone || !path) {
      dropped += 1;
      continue;
    }
    clip.addChannel(
      target
        .createAnimationChannel()
        .setTargetNode(bone)
        .setTargetPath(path)
        .setSampler(samplers.get(channel.getSampler()!)!),
    );
  }

  if (dropped) console.warn(`  ! ${clip.getName()}: ${dropped} channels had no matching bone`);
}

async function main() {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const files = (await readdir(SOURCE_DIR)).filter((f) => f.endsWith(".glb")).sort();
  if (files.length === 0) throw new Error(`No .glb files in ${SOURCE_DIR}`);

  let before = 0;
  for (const file of files) before += await megabytes(path.join(SOURCE_DIR, file));
  console.log(`${files.length} source files, ${before.toFixed(1)}MB total`);

  const merged = await io.read(path.join(SOURCE_DIR, files[0]));
  merged.getRoot().listAnimations().forEach((clip) => clip.setName(cleanClipName(clip.getName())));

  const bones = new Map(merged.getRoot().listNodes().map((node) => [node.getName(), node]));

  for (const file of files.slice(1)) {
    const source = await io.read(path.join(SOURCE_DIR, file));
    for (const clip of source.getRoot().listAnimations()) copyAnimation(merged, clip, bones);
  }

  for (const material of merged.getRoot().listMaterials()) {
    material
      .setEmissiveFactor([0, 0, 0])
      .setEmissiveTexture(null)
      .setMetallicFactor(0)
      .setRoughnessFactor(0.75)
      .setExtension("KHR_materials_specular", null)
      .setExtension("KHR_materials_ior", null);
  }

  await merged.transform(
    dedup(),
    prune(),
    textureCompress({
      encoder: sharp,
      targetFormat: "webp",
      resize: [TEXTURE_SIZE, TEXTURE_SIZE],
    }),
  );

  await io.write(OUTPUT, merged);

  const after = await megabytes(OUTPUT);
  console.log(`\nwrote ${path.relative(process.cwd(), OUTPUT)}  ${after.toFixed(2)}MB`);
  console.log(`${before.toFixed(1)}MB -> ${after.toFixed(2)}MB (${(before / after).toFixed(0)}x smaller)`);
  console.log(`clips: ${merged.getRoot().listAnimations().map((a) => a.getName()).join(", ")}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
