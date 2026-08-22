"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import {
  AnimationMixer,
  Box3,
  Euler,
  LoopOnce,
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
 * off the rest pose and the dances are saved for celebrating.
 */
const DANCES = [
  "Hip_Hop_Dance_1",
  "Hip_Hop_Dance_2",
  "FunnyDancing_01",
  "FunnyDancing_02",
  "Cardio_Dance",
];

const TARGET_HEIGHT = 2.1;

type ModelProps = {
  emotion: Emotion;
  getMouthLevel: (() => number) | null;
  celebrateToken: number;
  onReady: () => void;
};

function Thui({ emotion, getMouthLevel, celebrateToken, onReady }: ModelProps) {
  const { scene, animations } = useGLTF(MODEL_URL);
  const group = useRef<Group>(null);

  const mixer = useMemo(() => new AnimationMixer(scene), [scene]);

  const bones = useMemo(() => {
    const find = (name: string) => scene.getObjectByName(name) ?? null;
    return { head: find("Head"), neck: find("neck"), spine: find("Spine01"), hips: find("Hips") };
  }, [scene]);

  /** The bind pose to add procedural motion on top of. */
  const restPose = useMemo(() => {
    const pose = new Map<Object3D, Quaternion>();
    for (const bone of Object.values(bones)) {
      if (bone) pose.set(bone, bone.quaternion.clone());
    }
    return pose;
  }, [bones]);

  const dance = useRef<AnimationAction | null>(null);

  useEffect(() => {
    const box = new Box3().setFromObject(scene);
    const size = box.getSize(new Vector3());
    const scale = TARGET_HEIGHT / (size.y || 1);
    scene.scale.setScalar(scale);
    scene.position.set(
      -(box.min.x + size.x / 2) * scale,
      -box.min.y * scale - TARGET_HEIGHT / 2,
      -(box.min.z + size.z / 2) * scale,
    );
    onReady();
  }, [onReady, scene]);

  useEffect(() => {
    if (celebrateToken === 0) return;
    const name = DANCES[celebrateToken % DANCES.length];
    const clip = animations.find((candidate) => candidate.name === name);
    if (!clip) return;

    const action = mixer.clipAction(clip);
    action.reset();
    action.setLoop(LoopOnce, 1);
    action.clampWhenFinished = false;
    action.fadeIn(0.2).play();
    dance.current = action;

    return () => {
      action.fadeOut(0.3);
      dance.current = null;
    };
  }, [animations, celebrateToken, mixer]);

  const sway = useRef(0);

  useFrame((_, delta) => {
    mixer.update(delta);

    // While a dance is running the mixer owns every bone; leave it alone.
    if (dance.current?.isRunning()) return;

    sway.current += delta;
    const breath = Math.sin(sway.current * 1.6) * 0.02;
    const drift = Math.sin(sway.current * 0.7) * 0.05;
    const speech = getMouthLevel ? getMouthLevel() : 0;

    for (const [bone, rest] of restPose) bone.quaternion.copy(rest);

    if (group.current) {
      group.current.position.y = MathUtils.lerp(group.current.position.y, breath * 1.4, 0.2);
      group.current.rotation.y = MathUtils.lerp(group.current.rotation.y, drift * 0.5, 0.1);
    }

    if (bones.spine) {
      bones.spine.quaternion.multiply(
        new Quaternion().setFromEuler(
          new Euler(breath + (emotion === "listening" ? 0.09 : 0), 0, 0),
        ),
      );
    }

    if (bones.head) {
      // No jaw and no blendshapes exist on this rig, so speech is carried by
      // the head nodding in time with the audio instead of a moving mouth.
      const nod = speech * 0.28;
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

type Props = {
  emotion: Emotion;
  getMouthLevel: (() => number) | null;
  celebrateToken: number;
  onReady: () => void;
};

export default function ThuiCow3D(props: Props) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    <div className={styles.stage}>
      <Canvas
        className={styles.canvas}
        dpr={[1, 1.75]}
        camera={{ fov: 32, position: [0, 0.15, 6.4] }}
        onCreated={({ gl }) => gl.setClearAlpha(0)}
        gl={{ alpha: true, antialias: true }}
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
