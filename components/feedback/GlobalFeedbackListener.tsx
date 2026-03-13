"use client";

import { useEffect, useState } from "react";
import { FeedbackReportDialog } from "./FeedbackReportDialog";

/**
 * Global Feedback Dialog Listener
 * Listens for window events to open the feedback dialog from anywhere in the app
 */
export function GlobalFeedbackListener() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handleOpenFeedback = () => {
      setIsOpen(true);
    };

    window.addEventListener("openFeedbackDialog", handleOpenFeedback);

    return () => {
      window.removeEventListener("openFeedbackDialog", handleOpenFeedback);
    };
  }, []);

  return <FeedbackReportDialog defaultOpen={isOpen} onOpenChange={setIsOpen} />;
}
