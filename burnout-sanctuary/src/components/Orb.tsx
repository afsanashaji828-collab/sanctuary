export default function Orb({ size = 140, idle = true }: { size?: number; idle?: boolean }) {
  return <div aria-hidden className={`orb ${idle ? 'orb-idle' : ''}`} style={{ width: size, height: size }} />;
}
