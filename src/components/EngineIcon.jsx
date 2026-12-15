export default function EngineIcon({ id, size = 20 }) {
  if (id === 'google') {
    return (
      <img
        src="/google-color.svg"
        alt="Google"
        style={{ width: size, height: size, display: 'block' }}
      />
    );
  }
  if (id === 'bing') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path d="M5 3v15.2l4.2 2.4 9.8-5.6V10l-6.6-2.4 1.8 4.4-4.2 1.8V5.4L5 3Z" fill="#008373" />
      </svg>
    );
  }
  if (id === 'baidu') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="#2932e1">
        <ellipse cx="7.5" cy="7.5" rx="2" ry="2.7" />
        <ellipse cx="16.5" cy="7.5" rx="2" ry="2.7" />
        <ellipse cx="4.5" cy="12" rx="1.8" ry="2.4" />
        <ellipse cx="19.5" cy="12" rx="1.8" ry="2.4" />
        <path d="M12 11.5c-3 0-5.5 2.4-5.5 5.2 0 1.8 1.4 3.3 3.3 3.3.9 0 1.5-.3 2.2-.3.7 0 1.3.3 2.2.3 1.9 0 3.3-1.5 3.3-3.3 0-2.8-2.5-5.2-5.5-5.2Z" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" fill="#DE5833" />
      <path d="M9 14c1.5 1.2 4.5 1.2 6 0" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="9.5" cy="10" r="1.2" fill="#fff" />
      <circle cx="14.5" cy="10" r="1.2" fill="#fff" />
    </svg>
  );
}
