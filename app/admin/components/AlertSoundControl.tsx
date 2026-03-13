import React from "react";
import { Button } from "@/app/components/ui/button";
import { Badge } from "@/app/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Volume2, VolumeX, Bell, BellOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface AlertSoundControlProps {
  enabled: boolean;
  isMuted: boolean;
  volume: number;
  onToggleMute: () => void;
  onVolumeChange: (volume: number) => void;
  onToggleEnabled: (enabled: boolean) => void;
  onPlayTest: () => void;
  className?: string;
}

export function AlertSoundControl({
  enabled,
  isMuted,
  volume,
  onToggleMute,
  onVolumeChange,
  onToggleEnabled,
  onPlayTest,
  className,
}: AlertSoundControlProps) {
  const getVolumeIcon = () => {
    if (isMuted || !enabled) return VolumeX;
    return Volume2;
  };

  const VolumeIcon = getVolumeIcon();
  const volumePercent = Math.round(volume * 100);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn("relative gap-2", className)}
          title="Alert sound settings"
        >
          <VolumeIcon
            className={cn(
              "h-4 w-4",
              enabled && !isMuted ? "text-primary" : "text-muted-foreground",
            )}
          />
          {enabled && !isMuted && (
            <Badge
              variant="secondary"
              className="h-5 px-1.5 text-xs font-normal"
            >
              {volumePercent}%
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72" align="end">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-sm">Alert Sounds</h4>
            <Badge
              variant={enabled ? "default" : "secondary"}
              className="text-xs"
            >
              {enabled ? "Enabled" : "Disabled"}
            </Badge>
          </div>

          {/* Enable/Disable Toggle */}
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="flex items-center gap-2">
              {enabled ? (
                <Bell className="h-4 w-4 text-primary" />
              ) : (
                <BellOff className="h-4 w-4 text-muted-foreground" />
              )}
              <span className="text-sm font-medium">
                {enabled ? "Sounds On" : "Sounds Off"}
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onToggleEnabled(!enabled)}
              className="h-8"
            >
              {enabled ? "Disable" : "Enable"}
            </Button>
          </div>

          {/* Mute Toggle (only when enabled) */}
          {enabled && (
            <div className="flex items-center justify-between rounded-lg border p-3">
              <div className="flex items-center gap-2">
                {isMuted ? (
                  <VolumeX className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <Volume2 className="h-4 w-4 text-primary" />
                )}
                <span className="text-sm font-medium">
                  {isMuted ? "Muted" : "Unmuted"}
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={onToggleMute}
                className="h-8"
              >
                {isMuted ? "Unmute" : "Mute"}
              </Button>
            </div>
          )}

          {/* Volume Slider (only when enabled and not muted) */}
          {enabled && !isMuted && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">Volume</label>
                <span className="text-sm text-muted-foreground">
                  {volumePercent}%
                </span>
              </div>
              <Slider
                value={[volume * 100]}
                onValueChange={(values) => onVolumeChange(values[0] / 100)}
                max={100}
                step={5}
                className="w-full"
              />
            </div>
          )}

          {/* Test Button */}
          {enabled && !isMuted && (
            <Button
              variant="secondary"
              size="sm"
              onClick={onPlayTest}
              className="w-full"
            >
              <Volume2 className="h-4 w-4 mr-2" />
              Test Sound
            </Button>
          )}

          {/* Sound Info */}
          <div className="rounded-lg bg-muted p-3 space-y-1">
            <p className="text-xs font-medium">Alert Sounds:</p>
            <ul className="text-xs text-muted-foreground space-y-0.5">
              <li>• Critical: 3 beeps (high pitch)</li>
              <li>• High: 1 beep (medium-high pitch)</li>
              <li>• Medium: 1 beep (medium pitch)</li>
              <li>• Low: 1 beep (low pitch)</li>
            </ul>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// Compact version for header
interface CompactAlertSoundControlProps {
  enabled: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  className?: string;
}

export function CompactAlertSoundControl({
  enabled,
  isMuted,
  onToggleMute,
  className,
}: CompactAlertSoundControlProps) {
  if (!enabled) return null;

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onToggleMute}
      className={cn("gap-2", className)}
      title={isMuted ? "Unmute alert sounds" : "Mute alert sounds"}
    >
      {isMuted ? (
        <VolumeX className="h-4 w-4 text-muted-foreground" />
      ) : (
        <Volume2 className="h-4 w-4 text-primary" />
      )}
    </Button>
  );
}
