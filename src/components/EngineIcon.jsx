export default function EngineIcon({ id, size = 20 }) {
  if (id === 'google') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: 'block' }}>
        <path d="M23 12.245c0-.905-.075-1.565-.236-2.25h-10.54v4.083h6.186c-.124 1.014-.797 2.542-2.294 3.569l-.021.136 3.332 2.53.23.022C21.779 18.417 23 15.593 23 12.245z" fill="#4285F4" />
        <path d="M12.225 23c3.03 0 5.574-.978 7.433-2.665l-3.542-2.688c-.948.648-2.22 1.1-3.891 1.1a6.745 6.745 0 01-6.386-4.572l-.132.011-3.465 2.628-.045.124C4.043 20.531 7.835 23 12.225 23z" fill="#34A853" />
        <path d="M5.84 14.175A6.65 6.65 0 015.463 12c0-.758.138-1.491.361-2.175l-.006-.147-3.508-2.67-.115.054A10.831 10.831 0 001 12c0 1.772.436 3.447 1.197 4.938l3.642-2.763z" fill="#FBBC05" />
        <path d="M12.225 5.253c2.108 0 3.529.892 4.34 1.638l3.167-3.031C17.787 2.088 15.255 1 12.225 1 7.834 1 4.043 3.469 2.197 7.062l3.63 2.763a6.77 6.77 0 016.398-4.572z" fill="#EB4335" />
      </svg>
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
