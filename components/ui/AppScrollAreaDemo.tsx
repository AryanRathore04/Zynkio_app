"use client";

/**
 * AppScrollArea Demo & Testing Component
 *
 * This component showcases all variants and use cases of AppScrollArea.
 * Use this for visual testing and as a reference for implementation.
 *
 * To use: Import this component in any page to see live examples.
 */

import { AppScrollArea } from "@/components/ui/AppScrollArea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function AppScrollAreaDemo() {
  return (
    <div className="space-y-8 p-8 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold mb-2">AppScrollArea Demo</h1>
        <p className="text-muted-foreground">
          Visual examples of all AppScrollArea variants and use cases
        </p>
      </div>

      {/* Vertical Scroll - Default */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Vertical Scroll (Default)
            <Badge>8px width</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <AppScrollArea className="h-[300px] border rounded-lg p-4">
            <div className="space-y-4">
              {Array.from({ length: 20 }).map((_, i) => (
                <div key={i} className="p-4 bg-muted rounded-lg">
                  <h3 className="font-semibold">Item {i + 1}</h3>
                  <p className="text-sm text-muted-foreground">
                    This is a scrollable item with default scrollbar styling.
                  </p>
                </div>
              ))}
            </div>
          </AppScrollArea>
        </CardContent>
      </Card>

      {/* Vertical Scroll - Thin */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Vertical Scroll (Thin)
            <Badge variant="secondary">6px width</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <AppScrollArea
            className="h-[300px] border rounded-lg p-4"
            scrollbarSize="thin"
          >
            <div className="space-y-4">
              {Array.from({ length: 20 }).map((_, i) => (
                <div key={i} className="p-4 bg-muted rounded-lg">
                  <h3 className="font-semibold">Item {i + 1}</h3>
                  <p className="text-sm text-muted-foreground">
                    Thin scrollbar - perfect for subtle UI elements.
                  </p>
                </div>
              ))}
            </div>
          </AppScrollArea>
        </CardContent>
      </Card>

      {/* Vertical Scroll - Thick */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Vertical Scroll (Thick)
            <Badge variant="outline">10px width</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <AppScrollArea
            className="h-[300px] border rounded-lg p-4"
            scrollbarSize="thick"
          >
            <div className="space-y-4">
              {Array.from({ length: 20 }).map((_, i) => (
                <div key={i} className="p-4 bg-muted rounded-lg">
                  <h3 className="font-semibold">Item {i + 1}</h3>
                  <p className="text-sm text-muted-foreground">
                    Thick scrollbar - more prominent and easier to grab.
                  </p>
                </div>
              ))}
            </div>
          </AppScrollArea>
        </CardContent>
      </Card>

      {/* Horizontal Scroll */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Horizontal Scroll
            <Badge>Default</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <AppScrollArea orientation="horizontal" className="w-full">
            <div className="flex gap-4 p-4">
              {Array.from({ length: 15 }).map((_, i) => (
                <div
                  key={i}
                  className="flex-shrink-0 w-48 h-32 bg-muted rounded-lg p-4"
                >
                  <h3 className="font-semibold">Card {i + 1}</h3>
                  <p className="text-sm text-muted-foreground">
                    Scroll horizontally →
                  </p>
                </div>
              ))}
            </div>
          </AppScrollArea>
        </CardContent>
      </Card>

      {/* Horizontal Scroll - Thin */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Horizontal Scroll (Thin)
            <Badge variant="secondary">Carousel Style</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <AppScrollArea
            orientation="horizontal"
            scrollbarSize="thin"
            className="w-full"
          >
            <div className="flex gap-4 p-4">
              {Array.from({ length: 15 }).map((_, i) => (
                <div
                  key={i}
                  className="flex-shrink-0 w-48 h-32 bg-gradient-to-br from-primary/20 to-primary/5 rounded-lg p-4 border border-primary/20"
                >
                  <h3 className="font-semibold">Card {i + 1}</h3>
                  <p className="text-sm text-muted-foreground">
                    Thin scrollbar ↔
                  </p>
                </div>
              ))}
            </div>
          </AppScrollArea>
        </CardContent>
      </Card>

      {/* Hide Scrollbar Option */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Auto-hide Scrollbar
            <Badge variant="destructive">Hover to see</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <AppScrollArea
            className="h-[300px] border rounded-lg p-4"
            hideScrollbar={true}
          >
            <div className="space-y-4">
              {Array.from({ length: 20 }).map((_, i) => (
                <div key={i} className="p-4 bg-muted rounded-lg">
                  <h3 className="font-semibold">Item {i + 1}</h3>
                  <p className="text-sm text-muted-foreground">
                    Scrollbar appears only when hovering over this area.
                  </p>
                </div>
              ))}
            </div>
          </AppScrollArea>
        </CardContent>
      </Card>

      {/* Both Directions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Both Directions
            <Badge>Vertical + Horizontal</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <AppScrollArea orientation="both" className="h-[400px] w-full">
            <div className="min-w-[1200px] space-y-4 p-4">
              {Array.from({ length: 15 }).map((_, i) => (
                <div key={i} className="flex gap-4">
                  {Array.from({ length: 8 }).map((_, j) => (
                    <div
                      key={j}
                      className="flex-shrink-0 w-32 h-24 bg-muted rounded-lg p-3"
                    >
                      <p className="text-xs font-medium">
                        Cell {i + 1},{j + 1}
                      </p>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </AppScrollArea>
        </CardContent>
      </Card>

      {/* Chat-like Messages */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Chat Messages Style
            <Badge>Real-world Example</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <AppScrollArea className="h-[400px] border rounded-lg p-4">
            <div className="space-y-4">
              {Array.from({ length: 15 }).map((_, i) => (
                <div
                  key={i}
                  className={`flex ${
                    i % 2 === 0 ? "justify-start" : "justify-end"
                  }`}
                >
                  <div
                    className={`max-w-[70%] rounded-lg p-3 ${
                      i % 2 === 0
                        ? "bg-muted text-foreground"
                        : "bg-primary text-primary-foreground"
                    }`}
                  >
                    <p className="text-sm">
                      {i % 2 === 0
                        ? `This is message ${i + 1} from another user`
                        : `This is your message ${i + 1}`}
                    </p>
                    <p className="text-xs opacity-70 mt-1">
                      {new Date().toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </AppScrollArea>
        </CardContent>
      </Card>

      {/* Comparison */}
      <Card>
        <CardHeader>
          <CardTitle>Size Comparison</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <p className="text-sm font-medium mb-2">Thin (6px)</p>
              <AppScrollArea
                scrollbarSize="thin"
                className="h-[200px] border rounded-lg p-4"
              >
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="p-2 bg-muted rounded mb-2">
                    Item {i + 1}
                  </div>
                ))}
              </AppScrollArea>
            </div>
            <div>
              <p className="text-sm font-medium mb-2">Default (8px)</p>
              <AppScrollArea
                scrollbarSize="default"
                className="h-[200px] border rounded-lg p-4"
              >
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="p-2 bg-muted rounded mb-2">
                    Item {i + 1}
                  </div>
                ))}
              </AppScrollArea>
            </div>
            <div>
              <p className="text-sm font-medium mb-2">Thick (10px)</p>
              <AppScrollArea
                scrollbarSize="thick"
                className="h-[200px] border rounded-lg p-4"
              >
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="p-2 bg-muted rounded mb-2">
                    Item {i + 1}
                  </div>
                ))}
              </AppScrollArea>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Usage Tips */}
      <Card>
        <CardHeader>
          <CardTitle>Usage Tips</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4 text-sm">
            <div>
              <h3 className="font-semibold mb-1">✅ Do:</h3>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                <li>Set explicit height with className or maxHeight</li>
                <li>Use thin scrollbar for carousels and subtle UI</li>
                <li>Use default scrollbar for general content</li>
                <li>Use thick scrollbar for large data tables</li>
                <li>Add padding-right (pr-2) to inner content</li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold mb-1">❌ Don't:</h3>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                <li>Forget to set height (scroll won't work)</li>
                <li>Nest AppScrollArea components unnecessarily</li>
                <li>Mix with overflow-* classes</li>
                <li>Use for very short content</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default AppScrollAreaDemo;
