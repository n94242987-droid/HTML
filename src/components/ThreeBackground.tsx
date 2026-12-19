import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

export const ThreeBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canvas = canvasRef.current;
    if (prefersReduced || !canvas) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;

    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(window.innerWidth, window.innerHeight);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
      camera.position.z = 8;

      const icosaGeo = new THREE.IcosahedronGeometry(2.15, 2);
      const wireMat = new THREE.MeshBasicMaterial({
        color: 0x4cd7f6,
        wireframe: true,
        transparent: true,
        opacity: 0.2,
      });
      const icosa = new THREE.Mesh(icosaGeo, wireMat);
      icosa.position.set(2.8, 0.25, 0);
      scene.add(icosa);

      const torusGeo = new THREE.TorusGeometry(1.15, 0.35, 16, 40);
      const torusMat = new THREE.MeshBasicMaterial({
        color: 0x2563eb,
        wireframe: true,
        transparent: true,
        opacity: 0.18,
      });
      const torus = new THREE.Mesh(torusGeo, torusMat);
      torus.position.set(-3.2, -1.4, -1.5);
      scene.add(torus);

      let mouseX = 0;
      let mouseY = 0;

      const onMouseMove = (e: MouseEvent) => {
        mouseX = (e.clientX / window.innerWidth - 0.5) * 0.6;
        mouseY = (e.clientY / window.innerHeight - 0.5) * 0.6;
      };

      const onResize = () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer?.setSize(window.innerWidth, window.innerHeight);
      };

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('resize', onResize);

      const animate = () => {
        rafId = requestAnimationFrame(animate);
        icosa.rotation.y += 0.0025;
        icosa.rotation.x += 0.0012;
        torus.rotation.x += 0.003;
        torus.rotation.y -= 0.002;
        camera.position.x += (mouseX - camera.position.x) * 0.04;
        camera.position.y += (-mouseY - camera.position.y) * 0.04;
        camera.lookAt(scene.position);
        renderer?.render(scene, camera);
      };
      animate();

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('resize', onResize);
        icosaGeo.dispose();
        wireMat.dispose();
        torusGeo.dispose();
        torusMat.dispose();
        renderer?.dispose();
      };
    } catch {
      // gracefully degrade if WebGL is unavailable
      return undefined;
    }
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0 opacity-85 dark:opacity-100"
    />
  );
};
