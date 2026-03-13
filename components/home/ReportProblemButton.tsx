"use client";

export function ReportProblemButton() {
  const handleClick = () => {
    const event = new CustomEvent("openFeedbackDialog");
    window.dispatchEvent(event);
  };

  return (
    <button
      onClick={handleClick}
      className="text-muted-foreground hover:text-coral-600 transition-colors cursor-pointer text-left"
    >
      Report a Problem
    </button>
  );
}
