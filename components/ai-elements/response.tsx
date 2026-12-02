"use client";

import { cn } from "@/lib/utils";
import { type ComponentProps, memo } from "react";
import { Streamdown } from "streamdown";

type ResponseProps = ComponentProps<typeof Streamdown> & {
  variant?: "default" | "report";
};

export const Response = memo(
  ({ className, variant = "default", ...props }: ResponseProps) => (
    <Streamdown
      className={cn(
        "size-full [&>*:first-child]:mt-0 [&>*:last-child]:mb-0",
        variant === "report" ? "report-markdown" : "chat-markdown",
        className
      )}
      // Link and figure styling lives in globals.css. The copy and download
      // buttons are for code; these blocks are cause-and-effect diagrams.
      controls={false}
      {...props}
    />
  ),
  (prevProps, nextProps) => prevProps.children === nextProps.children && prevProps.variant === nextProps.variant
);

Response.displayName = "Response";
