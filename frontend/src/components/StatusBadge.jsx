export default function StatusBadge({ value }) {
  const label = typeof value === 'string' ? value : '';
  return (
    <span
      className={`pill ${label.toLowerCase().replaceAll(' ', '-')}`}
    >
      {label}
    </span>
  );
}
