import { useGLTF } from '@react-three/drei';
import { Component, type ReactNode, Suspense, useEffect, useState } from 'react';

interface ErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

class AssetErrorBoundary extends Component<ErrorBoundaryProps, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function GlbPrimitive({ url, scale = 1 }: { url: string; scale?: number }) {
  const gltf = useGLTF(url);
  return <primitive object={gltf.scene.clone()} scale={scale} />;
}

/**
 * Hybrid asset loader: renders an optional `.glb` placed in `web/public/assets/`
 * if available (checked via lightweight HEAD fetch), otherwise renders the
 * 60 FPS procedural fallback immediately with zero network errors.
 */
export function AssetModel({
  assetPath,
  scale = 1,
  fallback,
}: {
  assetPath: string;
  scale?: number;
  fallback: ReactNode;
}) {
  const [exists, setExists] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(assetPath, { method: 'HEAD' })
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        if (active && res.ok && !ct.includes('text/html')) setExists(true);
      })
      .catch(() => {
        // Not provided; use procedural fallback
      });
    return () => {
      active = false;
    };
  }, [assetPath]);

  if (!exists) return <>{fallback}</>;

  return (
    <AssetErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <GlbPrimitive url={assetPath} scale={scale} />
      </Suspense>
    </AssetErrorBoundary>
  );
}
