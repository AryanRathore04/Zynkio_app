"use client";

import * as React from "react";
import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area";
import { cn } from "@/lib/utils";

/**
 * AppScrollArea - Custom scroll component with dark-themed, modern scrollbar
 *
 * Features:
 * - Thin, rounded scrollbar with smooth animations
 * - Dark mode optimized (works in light mode too)
 * - Accessible and keyboard-friendly
 * - Performance optimized
 * - Reusable across the entire app
 *
 * Usage:
 * <AppScrollArea className="h-[400px]">
 *   {content}
 * </AppScrollArea>
 */

export interface AppScrollAreaProps
  extends React.ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.Root> {
  /**
   * Content to be scrolled
   */
  children: React.ReactNode;
  /**
   * Additional CSS classes
   */
  className?: string;
  /**
   * Scroll orientation
   * @default "vertical"
   */
  orientation?: "vertical" | "horizontal" | "both";
  /**
   * Maximum height (useful for dynamic content)
   */
  maxHeight?: string | number;
  /**
   * Maximum width (for horizontal scrolling)
   */
  maxWidth?: string | number;
  /**
   * Hide scrollbar when not hovering
   * @default false
   */
  hideScrollbar?: boolean;
  /**
   * Scrollbar size variant
   * @default "default"
   */
  scrollbarSize?: "thin" | "default" | "thick";
}

const AppScrollArea = React.forwardRef<
  React.ElementRef<typeof ScrollAreaPrimitive.Root>,
  AppScrollAreaProps
>(
  (
    {
      className,
      children,
      orientation = "vertical",
      maxHeight,
      maxWidth,
      hideScrollbar = false,
      scrollbarSize = "default",
      ...props
    },
    ref,
  ) => {
    const style: React.CSSProperties = {
      ...(maxHeight && {
        maxHeight: typeof maxHeight === "number" ? `${maxHeight}px` : maxHeight,
      }),
      ...(maxWidth && {
        maxWidth: typeof maxWidth === "number" ? `${maxWidth}px` : maxWidth,
      }),
    };

    const showVertical = orientation === "vertical" || orientation === "both";
    const showHorizontal =
      orientation === "horizontal" || orientation === "both";

    return (
      <ScrollAreaPrimitive.Root
        ref={ref}
        className={cn("relative overflow-hidden", className)}
        style={style}
        {...props}
      >
        <ScrollAreaPrimitive.Viewport className="h-full w-full rounded-[inherit]">
          {children}
        </ScrollAreaPrimitive.Viewport>

        {/* Vertical Scrollbar */}
        {showVertical && (
          <AppScrollBar
            orientation="vertical"
            size={scrollbarSize}
            hideWhenNotHovering={hideScrollbar}
          />
        )}

        {/* Horizontal Scrollbar */}
        {showHorizontal && (
          <AppScrollBar
            orientation="horizontal"
            size={scrollbarSize}
            hideWhenNotHovering={hideScrollbar}
          />
        )}

        <ScrollAreaPrimitive.Corner className="bg-transparent" />
      </ScrollAreaPrimitive.Root>
    );
  },
);

AppScrollArea.displayName = "AppScrollArea";

/**
 * Custom scrollbar with modern dark theme styling
 */
interface AppScrollBarProps
  extends React.ComponentPropsWithoutRef<
    typeof ScrollAreaPrimitive.ScrollAreaScrollbar
  > {
  size?: "thin" | "default" | "thick";
  hideWhenNotHovering?: boolean;
}

const AppScrollBar = React.forwardRef<
  React.ElementRef<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>,
  AppScrollBarProps
>(
  (
    {
      className,
      orientation = "vertical",
      size = "default",
      hideWhenNotHovering = false,
      ...props
    },
    ref,
  ) => {
    // Size variants for scrollbar width
    const sizeClasses = {
      thin: orientation === "vertical" ? "w-1.5" : "h-1.5",
      default: orientation === "vertical" ? "w-2" : "h-2",
      thick: orientation === "vertical" ? "w-2.5" : "h-2.5",
    };

    return (
      <ScrollAreaPrimitive.ScrollAreaScrollbar
        ref={ref}
        orientation={orientation}
        className={cn(
          "flex touch-none select-none transition-all duration-300 ease-out",
          // Orientation-specific positioning
          orientation === "vertical" &&
            "h-full border-l border-l-transparent p-[1px]",
          orientation === "horizontal" &&
            "flex-col border-t border-t-transparent p-[1px]",
          // Size variant
          sizeClasses[size],
          // Hide on not hovering (optional)
          hideWhenNotHovering && "opacity-0 hover:opacity-100",
          // Smooth fade in/out
          "group",
          className,
        )}
        {...props}
      >
        <ScrollAreaPrimitive.ScrollAreaThumb
          className={cn(
            "relative flex-1 rounded-full transition-all duration-200",
            // Dark mode styling (default)
            "bg-neutral-700/60 hover:bg-neutral-600/80",
            // Light mode styling
            "dark:bg-neutral-600/70 dark:hover:bg-neutral-500/90",
            // Active state
            "active:bg-neutral-500 dark:active:bg-neutral-400",
            // Smooth animation on hover
            "hover:scale-105",
          )}
        />
      </ScrollAreaPrimitive.ScrollAreaScrollbar>
    );
  },
);

AppScrollBar.displayName = "AppScrollBar";

export { AppScrollArea, AppScrollBar };
