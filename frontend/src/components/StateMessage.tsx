import Spinner from "./Spinner";

type Props = {
  type: "loading" | "empty" | "error";
  message: string;
  onRetry?: () => void;
  children?: React.ReactNode;
};

// One component for the three states every list needs: loading, empty and error.
export default function StateMessage({ type, message, onRetry, children }: Props) {
  if (type === "loading") return <Spinner label={message} />;

  const isError = type === "error";
  return (
    <div
      role={isError ? "alert" : "status"}
      className={`rounded-2xl border px-6 py-12 text-center ${
        isError ? "border-red-500/30 bg-red-500/10 text-red-200" : "border-dashed border-line bg-surface/50 text-muted"
      }`}
    >
      <p>{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-3 text-sm font-medium text-white underline underline-offset-4">
          Try again
        </button>
      )}
      {children}
    </div>
  );
}
