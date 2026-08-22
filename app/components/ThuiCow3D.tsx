"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import {
  AnimationMixer,
  Box3,
  Euler,
  LoopOnce,
  LoopRepeat,
  MathUtils,
  Object3D,
  Quaternion,
  Vector3,
} from "three";
import type { AnimationAction, Group } from "three";
import styles from "./ThuiCow3D.module.css";

export type Emotion = "idle" | "listening" | "thinking" | "happy" | "confused";

const MODEL_URL = "/models/thui.glb";

/**
 * Meshy only ships locomotion and dance clips — there is no idle, no listening
 * and no thinking pose — so the conversational states are driven procedurally
 * off the rest pose and the dances are saved for celebrating. `Dead` is never
 * played; this is an app for six-year-olds.
 */
const DANCES = [
  "Hip_Hop_Dance_1",
  "FunnyDancing_01",
  "Hip_Hop_Dance_2",
  "Cardio_Dance",
  "FunnyDancing_02",
];

const TARGET_HEIGHT = 2.1;
/** How much of the frame height the cow should occupy. */
const FRAME_FILL = 0.86;

type RestPose = { node: Object3D; quaternion: Quaternion; position: Vector3 };

type ModelProps = {
  emotion: Emotion;
  getMouthLevel: (() => number) | null;
  /** Bumped to trigger a celebration; the value also picks which dance. */
  celebrateToken: number;
  /** Keeps the dance going, for the end of a round rather than a single word. */
  keepDancing?: boolean;
  onReady: () => void;
};

function Thui({ emotion, getMouthLevel, celebrateToken, keepDancing, onReady }: ModelProps) {
  const { scene, animations } = useGLTF(MODEL_URL);
  const camera = useThree((state) => state.camera);
  const group = useRef<Group>(null);

  const mixer = useMemo(() => new AnimationMixer(scene), [scene]);

  const bones = useMemo(() => {
    const find = (name: string) => scene.getObjectByName(name) ?? null;
    return { head: find("Head"), spine: find("Spine01") };
  }, [scene]);

  /**
   * The bind pose of the whole skeleton. A dance clip leaves every limb where
   * its last keyframe put it, so returning to the conversation has to restore
   * all of the bones, not just the ones the idle motion touches.
   */
  const restPose = useMemo<RestPose[]>(() => {
    const pose: RestPose[] = [];
    scene.traverse((node) => {
      if (node.type === "Bone") {
        pose.push({ node, quaternion: node.quaternion.clone(), position: node.position.clone() });
      }
    });
    return pose;
  }, [scene]);

  const dance = useRef<AnimationAction | null>(null);

  useEffect(() => {
    // useGLTF caches the scene, so undo any framing a previous mount applied
    // before measuring, otherwise the scale compounds.
    scene.scale.setScalar(1);
    scene.position.set(0, 0, 0);

    const box = new Box3().setFromObject(scene);
    const size = box.getSize(new Vector3());
    const scale = TARGET_HEIGHT / (size.y || 1);
    scene.scale.setScalar(scale);
    scene.position.set(
      -(box.min.x + size.x / 2) * scale,
      -box.min.y * scale - TARGET_HEIGHT / 2,
      -(box.min.z + size.z / 2) * scale,
    );

    if ("fov" in camera) {
      const halfFov = MathUtils.degToRad(camera.fov / 2);
      camera.position.set(0, 0, TARGET_HEIGHT / 2 / (Math.tan(halfFov) * FRAME_FILL));
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
    }

    onReady();
  }, [camera, onReady, scene]);

  useEffect(() => {
    if (celebrateToken === 0) return;
    const clip = animations.find((c) => c.name === DANCES[celebrateToken % DANCES.length]);
    if (!clip) return;

    const action = mixer.clipAction(clip);
    action.reset();
    action.setLoop(keepDancing ? LoopRepeat : LoopOnce, keepDancing ? Infinity : 1);
    action.fadeIn(0.2).play();
    dance.current = action;

    return () => {
      action.stop();
      dance.current = null;
    };
  }, [animations, celebrateToken, keepDancing, mixer]);

  const sway = useRef(0);

  useFrame((_, delta) => {
    mixer.update(delta);

    // While a dance runs the mixer owns every bone; leave it alone.
    if (dance.current?.isRunning()) return;

    sway.current += delta;
    const breath = Math.sin(sway.current * 1.6) * 0.02;
    const drift = Math.sin(sway.current * 0.7) * 0.05;
    const speech = getMouthLevel ? getMouthLevel() : 0;

    // Easing back rather than snapping keeps the return from a dance smooth.
    for (const rest of restPose) {
      rest.node.quaternion.slerp(rest.quaternion, 0.25);
      rest.node.position.lerp(rest.position, 0.25);
    }

    if (group.current) {
      group.current.position.y = MathUtils.lerp(group.current.position.y, breath * 1.4, 0.2);
      group.current.rotation.y = MathUtils.lerp(group.current.rotation.y, drift * 0.6, 0.1);
    }

    bones.spine?.quaternion.multiply(
      new Quaternion().setFromEuler(new Euler(breath + (emotion === "listening" ? 0.09 : 0), 0, 0)),
    );

    if (bones.head) {
      // No jaw and no blendshapes exist on this rig, so speech is carried by
      // the head nodding in time with the audio instead of a moving mouth.
      const nod = speech * 0.3;
      const tilt =
        emotion === "listening" ? 0.16 : emotion === "thinking" ? -0.2 : emotion === "confused" ? 0.1 : 0;
      const turn =
        emotion === "thinking" ? 0.28 : emotion === "confused" ? Math.sin(sway.current * 6) * 0.16 : drift;
      bones.head.quaternion.multiply(
        new Quaternion().setFromEuler(new Euler(nod + tilt + breath, turn, emotion === "confused" ? 0.12 : 0)),
      );
    }
  });

  return (
    <group ref={group}>
      <primitive object={scene} />
    </group>
  );
}

export default function ThuiCow3D(props: ModelProps) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    <div className={styles.stage}>
      <Canvas
        className={styles.canvas}
        dpr={[1, 1.75]}
        camera={{ fov: 32, position: [0, 0, 6] }}
        gl={{ alpha: true, antialias: true }}
        onCreated={({ gl }) => gl.setClearAlpha(0)}
        onError={() => setFailed(true)}
      >
        <hemisphereLight args={["#fffaf0", "#d8b48c", 2.4]} />
        <directionalLight position={[3, 6, 5]} intensity={1.9} />
        <directionalLight position={[-4, 2, -3]} intensity={0.5} color="#ffd9a8" />
        <Suspense fallback={null}>
          <Thui {...props} />
        </Suspense>
      </Canvas>
    </div>
  );
}

useGLTF.preload(MODEL_URL);
