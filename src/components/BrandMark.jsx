import lightMarkUrl from '../assets/navgo-mark-light.png?inline';
import darkMarkUrl from '../assets/navgo-mark-dark.png?inline';

export default function BrandMark({ alt = 'NavGo', size, className = '' }) {
  const style = size ? { width: size, height: size } : undefined;
  return (
    <span className={`brand-mark${className ? ` ${className}` : ''}`} style={style}>
      <img
        src={lightMarkUrl}
        alt={alt}
        decoding="sync"
        className="brand-mark-img brand-mark-light"
      />
      <img
        src={darkMarkUrl}
        alt={alt}
        decoding="sync"
        className="brand-mark-img brand-mark-dark"
      />
    </span>
  );
}
