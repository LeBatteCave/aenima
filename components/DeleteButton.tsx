"use client";

export function DeleteButton({
  confirming,
  confirmLabel,
  label,
  onClick,
}: {
  confirming: boolean;
  confirmLabel: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={confirming ? "delete confirming" : "delete"}
      aria-label={confirming ? confirmLabel : label}
      onClick={onClick}
    >
      {confirming ? (
        confirmLabel
      ) : (
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path
            d="M3.2 3.2l9.6 9.6M12.8 3.2L3.2 12.8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      )}
    </button>
  );
}
