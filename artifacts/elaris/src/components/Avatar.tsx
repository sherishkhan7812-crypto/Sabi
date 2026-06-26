interface AvatarProps {
  src?: string;
  name?: string;
  size?: number;
  className?: string;
}

export function Avatar({ src, name, size = 40, className = "" }: AvatarProps) {
  const initial = name ? name.charAt(0).toUpperCase() : "?";
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        className={`avatar ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <div
      className={`avatar-placeholder ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initial}
    </div>
  );
}
