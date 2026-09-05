type MascotProps = {
  state?: "idle" | "thinking" | "working" | "error";
  size?: "sm" | "md";
};

export function Mascot({ state = "idle", size = "md" }: MascotProps) {
  const sizeClass = size === "sm" ? "h-6 w-6 text-base" : "h-10 w-10 text-xl";

  const animation = {
    idle: "",
    thinking: "animate-pulse",
    working: "animate-spin",
    error: "animate-pulse text-red-400"
  }[state];

  return (
    <div className={`grid place-items-center rounded-full bg-aether-panel ${sizeClass} ${animation}`}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-aether-purple">
        <polygon points="12 3 14.8 9.2 21.5 10 16.6 14.5 18.1 21 12 17.3 5.9 21 7.4 14.5 2.5 10 9.2 9.2 12 3" />
      </svg>
    </div>
  );
}